import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CompareView } from "./components/CompareView";
import { DetailDialog } from "./components/DetailDialog";
import { ProfileWizard } from "./components/ProfileWizard";
import { ResultsView } from "./components/ResultsView";
import { ThemeToggle } from "./components/ThemeToggle";
import { loadInitialAppData, type LoadedAppData } from "./data/loader";
import { INDONESIA_PROVINCES } from "./data/provinces";
import { parseFormasiCsv } from "./engine/csvImport";
import type {
  EvaluatedFormasi,
  PreferenceWeights,
  ProbabilityResult,
  UserProfile,
} from "./engine/types";
import type { WorkerRequest, WorkerResponse } from "./engine/worker";

type RouteView = "profil" | "hasil" | "bandingkan";

const STORAGE_KEY = "cpns-matcher-profile-v1";

const DEFAULT_PROFILE: UserProfile = {
  jenjang: "S1",
  prodi: "",
  akreditasi: "B",
  tahunLulus: 2024,
  ipk: 3.25,
  ipkSkala: 4,
  tanggalLahir: "2001-01-15",
  jenisKelamin: "",
  disabilitas: false,
  cumlaude: false,
  domisiliProvinsi: "",
  preferensiLokasi: [],
  bersediaDiManaSaja: true,
  preferensiInstansi: [],
  sertifikasi: [],
  skdMode: "kosong",
  skdTwk: 95,
  skdTiu: 120,
  skdTkp: 185,
  skdTotal: 400,
  kekuatanSkb: "rata_rata",
};

const DEMO_PROFILE: UserProfile = {
  jenjang: "S1",
  prodi: "Akuntansi",
  akreditasi: "A",
  tahunLulus: 2024,
  ipk: 3.48,
  ipkSkala: 4,
  tanggalLahir: "2001-06-20",
  jenisKelamin: "L",
  disabilitas: false,
  cumlaude: false,
  domisiliProvinsi: "DKI Jakarta",
  preferensiLokasi: ["DKI Jakarta", "Jawa Barat"],
  bersediaDiManaSaja: true,
  preferensiInstansi: ["Kementerian Keuangan", "Pemerintah Provinsi DKI Jakarta"],
  sertifikasi: [],
  skdMode: "komponen",
  skdTwk: 105,
  skdTiu: 135,
  skdTkp: 192,
  skdTotal: 432,
  kekuatanSkb: "rata_rata",
};

function readRouteFromHash(): RouteView {
  const hash = window.location.hash.replace(/^#\/?/, "");
  if (hash === "hasil") return "hasil";
  if (hash === "bandingkan") return "bandingkan";
  return "profil";
}

export function App() {
  const [route, setRoute] = useState<RouteView>(() => readRouteFromHash());
  const [appData, setAppData] = useState<LoadedAppData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(true);

  const [rememberLocal, setRememberLocal] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  });

  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PROFILE;
  });

  const [weights, setWeights] = useState<PreferenceWeights>({
    lokasi: 0.35,
    instansi: 0.25,
    prodi: 0.3,
    gaji: 0.1,
  });

  const [results, setResults] = useState<EvaluatedFormasi[]>([]);
  const [isComputing, setIsComputing] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [activeDetail, setActiveDetail] = useState<EvaluatedFormasi | null>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);
  const pendingWhatIfRef = useRef<Map<number, (res: ProbabilityResult) => void>>(new Map());

  const navigate = useCallback((next: RouteView) => {
    window.location.hash = `#/${next}`;
    setRoute(next);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(readRouteFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const loadData = useCallback(async () => {
    setLoadingData(true);
    setLoadError(null);
    try {
      const data = await loadInitialAppData();
      setAppData(data);
      setWeights(data.modelParams.bobot_preferensi_default);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Gagal memuat data formasi.");
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Spawn dedicated Web Worker for Monte Carlo simulation.
  useEffect(() => {
    const worker = new Worker(new URL("./engine/worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.type === "evaluate_all_result") {
        setResults(msg.results);
        setIsComputing(false);
      } else if (msg.type === "what_if_result") {
        const resolver = pendingWhatIfRef.current.get(msg.requestId);
        if (resolver) {
          pendingWhatIfRef.current.delete(msg.requestId);
          resolver(msg.probability);
        }
      }
    };
    workerRef.current = worker;
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!rememberLocal) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore storage quota errors
    }
  }, [profile, rememberLocal]);

  const runEvaluation = useCallback(
    (targetProfile: UserProfile, data: LoadedAppData, targetWeights: PreferenceWeights) => {
      const worker = workerRef.current;
      if (!worker) return;
      setIsComputing(true);
      const requestId = ++reqIdRef.current;
      const payload: WorkerRequest = {
        type: "evaluate_all",
        requestId,
        profile: targetProfile,
        formasiList: data.formasi,
        weights: targetWeights,
        passingGrade: data.passingGrade,
        modelParams: data.modelParams,
        prodiMap: data.prodiMap,
      };
      worker.postMessage(payload);
    },
    []
  );

  const handleSubmitProfile = () => {
    if (!appData) return;
    runEvaluation(profile, appData, weights);
    navigate("hasil");
  };

  const handleImportCsvFile = async (file: File) => {
    if (!appData) return;
    try {
      const text = await file.text();
      const parsed = parseFormasiCsv(text);
      if (parsed.items.length === 0) {
        setImportMessage(
          `Impor dibatalkan: ${parsed.warnings[0] ?? "Tidak ada baris formasi valid."}`
        );
        return;
      }
      const nextData: LoadedAppData = {
        ...appData,
        formasi: parsed.items,
        meta: {
          dataset_kind: "imported_csv",
          sumber_catatan: `Diimpor dari file lokal "${file.name}" (${parsed.items.length} formasi).`,
          updated_at: new Date().toISOString(),
          total_formasi: parsed.items.length,
          parse_warnings: parsed.warnings,
        },
      };
      setAppData(nextData);
      setCompareIds([]);
      setImportMessage(
        `Berhasil memuat ${parsed.items.length} formasi dari ${file.name}.${
          parsed.warnings.length > 0 ? ` (${parsed.warnings.length} baris dilewati.)` : ""
        }`
      );
      runEvaluation(profile, nextData, weights);
    } catch {
      setImportMessage("Gagal membaca file CSV. Pastikan format UTF-8 valid.");
    }
  };

  const handleRequestWhatIf = useCallback(
    (item: EvaluatedFormasi, nextSkdTotal: number): Promise<ProbabilityResult> => {
      return new Promise((resolve) => {
        const worker = workerRef.current;
        if (!worker || !appData) {
          resolve(item.probability);
          return;
        }
        const requestId = ++reqIdRef.current;
        pendingWhatIfRef.current.set(requestId, resolve);
        const payload: WorkerRequest = {
          type: "what_if",
          requestId,
          profile,
          formasi: item.formasi,
          overrideSkdTotal: nextSkdTotal,
          passingGrade: appData.passingGrade,
          modelParams: appData.modelParams,
          prodiMap: appData.prodiMap,
        };
        worker.postMessage(payload);
      });
    },
    [appData, profile]
  );

  const provinces = useMemo(() => {
    const merged = new Set<string>(INDONESIA_PROVINCES);
    if (appData) {
      for (const f of appData.formasi) {
        if (f.index.lokasi_provinsi && f.index.lokasi_provinsi !== "Nasional") {
          merged.add(f.index.lokasi_provinsi);
        }
      }
    }
    return Array.from(merged).sort((a, b) => a.localeCompare(b, "id"));
  }, [appData]);

  const institutions = useMemo(() => {
    if (!appData) return [];
    return Array.from(new Set(appData.formasi.map((f) => f.index.instansi))).sort();
  }, [appData]);

  const compareItems = useMemo(
    () => results.filter((r) => compareIds.includes(r.formasi.index.id)),
    [results, compareIds]
  );

  const currentSkdTotal = useMemo(() => {
    if (
      profile.skdMode === "komponen" &&
      profile.skdTwk !== null &&
      profile.skdTiu !== null &&
      profile.skdTkp !== null
    ) {
      return profile.skdTwk + profile.skdTiu + profile.skdTkp;
    }
    if (profile.skdMode === "total" && profile.skdTotal !== null) {
      return profile.skdTotal;
    }
    return 365;
  }, [profile]);

  return (
    <div className="min-h-dvh flex flex-col">
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      {/* Anti-phishing bar (PRD Risk R8 & Skill S5) */}
      <div className="no-print border-b border-[var(--border)] bg-[var(--surface-alt)] px-4 py-2 text-xs text-[var(--ink-muted)]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          <span>
            Alat bantu tidak resmi (bukan situs BKN/SSCASN). Jangan pernah memasukkan NIK, nomor KK,
            password SSCASN, atau OTP di sini.
          </span>
          <a
            href="https://sscasn.bkn.go.id"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[var(--accent)] underline"
          >
            Portal resmi sscasn.bkn.go.id
          </a>
        </div>
      </div>

      <header className="no-print border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span
              className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] font-bold text-sm"
              style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
              aria-hidden="true"
            >
              CM
            </span>
            <div>
              <span className="block text-base font-bold leading-tight">CPNS Matcher</span>
              <span className="block text-xs text-[var(--ink-muted)]">
                Pencocokan Formasi & Estimasi Peluang 2026
              </span>
            </div>
          </div>

          <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-2">
            {(
              [
                ["profil", "1. Data Diri"],
                ["hasil", `2. Hasil${results.length > 0 ? ` (${results.length})` : ""}`],
                ["bandingkan", `3. Bandingkan (${compareIds.length})`],
              ] as const
            ).map(([key, label]) => {
              const active = route === key;
              return (
                <a
                  key={key}
                  href={`#/${key}`}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    if (key === "hasil" && results.length === 0 && appData && profile.prodi.trim()) {
                      runEvaluation(profile, appData, weights);
                    }
                    navigate(key);
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border px-3 text-sm font-semibold no-underline"
                  style={{
                    borderColor: active ? "var(--accent)" : "var(--border)",
                    background: active ? "var(--ok-bg)" : "transparent",
                    color: active ? "var(--ok-ink)" : "var(--ink)",
                  }}
                >
                  {label}
                </a>
              );
            })}
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-8">
        {loadingData && (
          <div role="status" className="surface-card p-8 text-center text-sm text-[var(--ink-muted)]">
            Memuat konfigurasi regulasi dan data formasi CPNS...
          </div>
        )}

        {!loadingData && loadError && (
          <div
            role="alert"
            className="surface-card p-6 text-center"
            style={{ borderColor: "var(--danger-border)" }}
          >
            <h1 className="text-lg font-bold text-[var(--danger-ink)]">Gagal memuat data formasi</h1>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">{loadError}</p>
            <button type="button" onClick={loadData} className="btn-primary mt-4">
              Coba muat ulang
            </button>
          </div>
        )}

        {!loadingData && !loadError && appData && (
          <>
            {route === "profil" && (
              <ProfileWizard
                profile={profile}
                weights={weights}
                prodiMap={appData.prodiMap}
                provinces={provinces}
                institutions={institutions}
                rememberLocal={rememberLocal}
                onChangeProfile={setProfile}
                onChangeWeights={setWeights}
                onToggleRememberLocal={(checked) => {
                  setRememberLocal(checked);
                  if (!checked) {
                    try {
                      localStorage.removeItem(STORAGE_KEY);
                    } catch {
                      // ignore
                    }
                  }
                }}
                onClearLocal={() => {
                  try {
                    localStorage.removeItem(STORAGE_KEY);
                  } catch {
                    // ignore
                  }
                  setRememberLocal(false);
                  setProfile(DEFAULT_PROFILE);
                  setResults([]);
                  setCompareIds([]);
                }}
                onLoadDemoProfile={() => setProfile(DEMO_PROFILE)}
                onSubmit={handleSubmitProfile}
              />
            )}

            {route === "hasil" && (
              <ResultsView
                results={results}
                meta={appData.meta}
                isComputing={isComputing}
                compareIds={compareIds}
                onToggleCompare={(id) =>
                  setCompareIds((prev) =>
                    prev.includes(id)
                      ? prev.filter((x) => x !== id)
                      : prev.length < 5
                        ? [...prev, id]
                        : prev
                  )
                }
                onOpenDetail={(it) => setActiveDetail(it)}
                onGoCompare={() => navigate("bandingkan")}
                onEditProfile={() => navigate("profil")}
                onImportCsvFile={handleImportCsvFile}
                importMessage={importMessage}
              />
            )}

            {route === "bandingkan" && (
              <CompareView
                items={compareItems}
                onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
                onBackToResults={() => navigate("hasil")}
              />
            )}
          </>
        )}
      </main>

      <DetailDialog
        item={activeDetail}
        history={activeDetail ? (appData?.historyByFormasi[activeDetail.formasi.index.id] ?? []) : []}
        initialSkdTotal={currentSkdTotal}
        onRequestWhatIf={handleRequestWhatIf}
        onClose={() => setActiveDetail(null)}
      />

      {/* Mandatory Product Disclaimer (PRD Section 16) */}
      <footer className="mt-10 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-6 text-xs text-[var(--ink-muted)]">
        <div className="mx-auto max-w-5xl space-y-2">
          <p className="font-semibold text-[var(--ink)]">Disclaimer Produk</p>
          <p>
            Aplikasi ini tidak resmi dan tidak berafiliasi dengan BKN, Kementerian PANRB, atau
            instansi mana pun. Data diambil dari sumber publik atau impor CSV pengguna dan dapat
            tertinggal atau keliru. Peluang lolos adalah estimasi statistik berdasarkan asumsi yang
            ditampilkan, bukan jaminan. Selalu verifikasi persyaratan di pengumuman resmi instansi
            dan portal SSCASN (sscasn.bkn.go.id). Jangan pernah membagikan NIK, nomor KK, password,
            atau kode OTP kepada pihak mana pun, termasuk aplikasi ini.
          </p>
          {appData && (
            <p>
              Referensi regulasi aktif: {appData.passingGrade.sumber_regulasi} (status:{" "}
              {appData.passingGrade.status_verifikasi}).
            </p>
          )}
        </div>
      </footer>
    </div>
  );
}
