import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CompareView } from "./components/CompareView";
import { DetailDialog } from "./components/DetailDialog";
import { ResultsView } from "./components/ResultsView";
import { ThemeToggle } from "./components/ThemeToggle";
import {
  loadHistoryMap,
  loadInitialAppData,
  loadShardDetail,
  type HistoryPoint,
  type LoadedAppData,
} from "./data/loader";
import { parseFormasiCsv } from "./engine/csvImport";
import type {
  EvaluatedFormasi,
  PreferenceWeights,
  ProbabilityResult,
  UserProfile,
} from "./engine/types";
import type { WorkerRequest, WorkerResponse } from "./engine/worker";

type RouteView = "jelajah" | "bandingkan";
type SectionId = "beranda" | "jelajah" | "cara-kerja" | "tanya-jawab";

const STORAGE_KEY = "cpns-matcher-filters-v2";

const DEFAULT_FILTER_PROFILE: UserProfile = {
  jenjang: "",
  prodi: "",
  akreditasi: "",
  tahunLulus: null,
  ipk: null,
  ipkSkala: 4,
  tanggalLahir: "",
  jenisKelamin: "",
  disabilitas: false,
  cumlaude: false,
  domisiliProvinsi: "",
  preferensiLokasi: [],
  bersediaDiManaSaja: true,
  preferensiInstansi: [],
  sertifikasi: [],
  skdMode: "kosong",
  skdTwk: null,
  skdTiu: null,
  skdTkp: null,
  skdTotal: null,
  kekuatanSkb: "rata_rata",
};

function readRouteFromHash(): RouteView {
  const hash = window.location.hash.replace(/^#\/?/, "");
  if (hash === "bandingkan") return "bandingkan";
  return "jelajah";
}

export function App() {
  const [route, setRoute] = useState<RouteView>(() => readRouteFromHash());
  const [activeSection, setActiveSection] = useState<SectionId>("beranda");
  const [appData, setAppData] = useState<LoadedAppData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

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
      if (raw) return { ...DEFAULT_FILTER_PROFILE, ...JSON.parse(raw) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_FILTER_PROFILE;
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
  const [historyMap, setHistoryMap] = useState<Record<string, HistoryPoint[]>>({});
  const [importMessage, setImportMessage] = useState<string | null>(null);

  const appDataRef = useRef<LoadedAppData | null>(null);
  const hasEvaluatedOnceRef = useRef(false);
  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const pendingWhatIfRef = useRef<Map<number, (res: ProbabilityResult) => void>>(new Map());

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  const navigate = useCallback((next: RouteView, sectionId?: SectionId) => {
    setMobileMenuOpen(false);
    window.location.hash = next === "jelajah" ? "#/" : `#/${next}`;
    setRoute(next);
    if (sectionId) {
      setActiveSection(sectionId);
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 40);
    } else {
      if (next === "jelajah") setActiveSection("beranda");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  // Scrollspy to sync active navbar pill while scrolling on the landing/explorer page.
  useEffect(() => {
    if (route !== "jelajah" || !appData) return;
    const ids: SectionId[] = ["beranda", "jelajah", "cara-kerja", "tanya-jawab"];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id as SectionId);
        }
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0, 0.2, 0.5] }
    );
    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [route, appData]);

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
      setLoadError(
        err instanceof Error
          ? err.message
          : "Data formasi belum bisa dimuat. Periksa koneksi, lalu coba lagi."
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const worker = new Worker(new URL("./engine/worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.type === "evaluate_all_result") {
        if (msg.requestId === reqIdRef.current) {
          const currentFormasi = appDataRef.current?.formasi;
          if (currentFormasi && currentFormasi.length === msg.summaries.length) {
            const combined: EvaluatedFormasi[] = msg.summaries.map((s, idx) => ({
              formasi: currentFormasi[idx],
              filter: s.filter,
              preferensiScore: s.preferensiScore,
              probability: s.probability,
              strategisScore: s.strategisScore,
            }));
            setResults(combined);
          }
          setIsComputing(false);
        }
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
    appDataRef.current = appData;
    hasEvaluatedOnceRef.current = false;
    if (!appData || !workerRef.current) return;
    const initMsg: WorkerRequest = {
      type: "init_dataset",
      formasiList: appData.formasi,
      passingGrade: appData.passingGrade,
      modelParams: appData.modelParams,
      prodiMap: appData.prodiMap,
    };
    workerRef.current.postMessage(initMsg);
  }, [appData]);

  useEffect(() => {
    if (!appData || !workerRef.current) return;
    setIsComputing(true);
    const delayMs = hasEvaluatedOnceRef.current ? 80 : 0;
    const run = () => {
      const worker = workerRef.current;
      if (!worker) return;
      hasEvaluatedOnceRef.current = true;
      const requestId = ++reqIdRef.current;
      const payload: WorkerRequest = {
        type: "evaluate_all",
        requestId,
        profile,
        weights,
      };
      worker.postMessage(payload);
    };
    if (delayMs === 0) {
      run();
      return;
    }
    const timer = window.setTimeout(run, delayMs);
    return () => window.clearTimeout(timer);
  }, [appData, profile, weights]);

  useEffect(() => {
    if (!rememberLocal) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore storage errors
    }
  }, [profile, rememberLocal]);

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
      const msg = `Berhasil memuat ${parsed.items.length} formasi dari ${file.name}.`;
      setImportMessage(msg);
      notify(msg);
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
        };
        worker.postMessage(payload);
      });
    },
    [appData, profile]
  );

  const handleOpenDetail = useCallback((it: EvaluatedFormasi) => {
    setActiveDetail(it);
    const targetId = it.formasi.index.id;
    const slug = it.formasi.index.instansi_slug;
    if (slug && appDataRef.current?.meta.dataset_kind !== "imported_csv") {
      void loadShardDetail(slug, targetId).then((det) => {
        if (!det) return;
        setActiveDetail((prev) => {
          if (!prev || prev.formasi.index.id !== targetId) return prev;
          return { ...prev, formasi: { ...prev.formasi, detail: det } };
        });
      });
    }
    void loadHistoryMap().then((map) => {
      setHistoryMap((prev) => (Object.keys(prev).length > 0 ? prev : map));
    });
  }, []);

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

      {/* Fixed floating pill navbar over sky hero (DESIGN.md Section 4.1 & 5) */}
      <header className="no-print fixed inset-x-0 top-3 z-40 px-4">
        <div className="mx-auto max-w-[1120px]">
          <div className="floating-nav flex items-center justify-between gap-2 px-2.5 py-1.5 sm:px-3.5 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center">
            <a
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                navigate("jelajah", "beranda");
              }}
              className="flex shrink-0 items-center gap-2.5 justify-self-start text-inherit no-underline"
            >
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-bold text-white"
                aria-hidden="true"
              >
                CM
              </span>
              <span className="text-sm font-bold tracking-tight whitespace-nowrap sm:text-base">
                CPNS Matcher
              </span>
            </a>

            {/* Desktop mathematically-centered pill nav */}
            <nav
              aria-label="Navigasi utama"
              className="hidden items-center justify-self-center gap-1 rounded-full bg-[var(--surface)] p-1 md:flex"
            >
              {(
                [
                  ["beranda", "Beranda", "#/"],
                  ["jelajah", "Formasi", "#jelajah"],
                  ["cara-kerja", "Cara kerja", "#cara-kerja"],
                  ["tanya-jawab", "Tanya jawab", "#tanya-jawab"],
                ] as const
              ).map(([secId, label, href]) => {
                const isActive = route === "jelajah" && activeSection === secId;
                return (
                  <a
                    key={secId}
                    href={href}
                    data-active={isActive ? "true" : "false"}
                    aria-current={isActive ? "page" : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate("jelajah", secId);
                    }}
                    className="nav-pill-item"
                  >
                    {label}
                  </a>
                );
              })}
            </nav>

            <div className="flex shrink-0 items-center justify-self-end gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => navigate("bandingkan")}
                className={
                  route === "bandingkan"
                    ? "btn-primary hidden min-h-[40px] px-3.5 text-sm sm:inline-flex"
                    : "btn-tertiary hidden min-h-[40px] px-3.5 text-sm sm:inline-flex"
                }
              >
                Bandingkan ({compareIds.length})
              </button>
              <ThemeToggle />
              <button
                type="button"
                aria-expanded={mobileMenuOpen}
                aria-label="Buka menu navigasi"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="btn-tertiary min-h-[40px] px-3 text-xs md:hidden"
              >
                {mobileMenuOpen ? "Tutup" : "Menu"}
              </button>
            </div>
          </div>

          {/* Mobile dropdown menu */}
          {mobileMenuOpen && (
            <nav
              aria-label="Navigasi seluler"
              className="card-elevated mt-2 flex flex-col gap-1 p-3 md:hidden"
            >
              <a
                href="#/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("jelajah", "beranda");
                }}
                className="flex min-h-[44px] items-center rounded-[12px] px-3 text-sm font-semibold text-[var(--ink)] no-underline hover:bg-[var(--surface)]"
              >
                Beranda
              </a>
              <a
                href="#jelajah"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("jelajah", "jelajah");
                }}
                className="flex min-h-[44px] items-center rounded-[12px] px-3 text-sm font-semibold text-[var(--ink)] no-underline hover:bg-[var(--surface)]"
              >
                Jelajah formasi (38 provinsi)
              </a>
              <a
                href="#cara-kerja"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("jelajah", "cara-kerja");
                }}
                className="flex min-h-[44px] items-center rounded-[12px] px-3 text-sm font-semibold text-[var(--ink)] no-underline hover:bg-[var(--surface)]"
              >
                Cara kerjanya
              </a>
              <a
                href="#tanya-jawab"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("jelajah", "tanya-jawab");
                }}
                className="flex min-h-[44px] items-center rounded-[12px] px-3 text-sm font-semibold text-[var(--ink)] no-underline hover:bg-[var(--surface)]"
              >
                Tanya jawab
              </a>
              <button
                type="button"
                onClick={() => navigate("bandingkan")}
                className="mt-1 flex min-h-[44px] items-center justify-between rounded-[12px] bg-[var(--sky-100)] px-3 text-sm font-semibold text-[var(--primary-deep)]"
              >
                <span>Bandingkan formasi</span>
                <span className="tabular-num rounded-full bg-[var(--white)] px-2.5 py-0.5 text-xs">
                  {compareIds.length}/5
                </span>
              </button>
            </nav>
          )}
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {loadingData && (
          <div className="container-max pt-28 pb-16">
            <div role="status" className="card-elevated mx-auto max-w-2xl p-8 space-y-4">
              <p className="text-sm font-semibold text-[var(--ink-2)]">
                Memuat data formasi CPNS 2026...
              </p>
              <div className="skeleton-block h-6 w-2/3" />
              <div className="skeleton-block h-4 w-full" />
              <div className="skeleton-block h-4 w-4/5" />
            </div>
          </div>
        )}

        {!loadingData && loadError && (
          <div className="container-max pt-28 pb-16">
            <div role="alert" className="card-elevated mx-auto max-w-xl p-8 text-center">
              <h1 className="text-xl font-semibold text-[var(--st-err-ink)]">
                Data formasi belum bisa dimuat
              </h1>
              <p className="mt-2 text-sm text-[var(--ink-2)]">{loadError}</p>
              <button type="button" onClick={loadData} className="btn-primary mt-5">
                Coba lagi
              </button>
            </div>
          </div>
        )}

        {!loadingData && !loadError && appData && (
          <>
            {route === "jelajah" && (
              <ResultsView
                profile={profile}
                prodiMap={appData.prodiMap}
                formasiList={appData.formasi}
                results={results}
                meta={appData.meta}
                isComputing={isComputing}
                compareIds={compareIds}
                rememberLocal={rememberLocal}
                onChangeProfile={setProfile}
                onResetProfile={() => {
                  setProfile(DEFAULT_FILTER_PROFILE);
                  try {
                    localStorage.removeItem(STORAGE_KEY);
                  } catch {
                    // ignore
                  }
                  setRememberLocal(false);
                }}
                onToggleRememberLocal={(checked) => {
                  setRememberLocal(checked);
                  if (!checked) {
                    try {
                      localStorage.removeItem(STORAGE_KEY);
                    } catch {
                      // ignore
                    }
                    notify("Data lokal dihapus");
                  } else {
                    notify("Filter disimpan di browser");
                  }
                }}
                onToggleCompare={(id) =>
                  setCompareIds((prev) => {
                    if (prev.includes(id)) {
                      notify("Dihapus dari perbandingan");
                      return prev.filter((x) => x !== id);
                    }
                    if (prev.length >= 5) {
                      notify("Maksimal 5 formasi untuk dibandingkan");
                      return prev;
                    }
                    notify("Ditambahkan ke perbandingan");
                    return [...prev, id];
                  })
                }
                onOpenDetail={handleOpenDetail}
                onGoCompare={() => navigate("bandingkan")}
                onImportCsvFile={handleImportCsvFile}
                onNotify={notify}
                importMessage={importMessage}
              />
            )}

            {route === "bandingkan" && (
              <CompareView
                items={compareItems}
                onRemove={(id) => {
                  setCompareIds((prev) => prev.filter((x) => x !== id));
                  notify("Dihapus dari perbandingan");
                }}
                onBackToResults={() => navigate("jelajah", "jelajah")}
                onNotify={notify}
              />
            )}
          </>
        )}
      </main>

      <DetailDialog
        item={activeDetail}
        history={activeDetail ? (historyMap[activeDetail.formasi.index.id] ?? []) : []}
        initialSkdTotal={currentSkdTotal}
        onRequestWhatIf={handleRequestWhatIf}
        onClose={() => setActiveDetail(null)}
        onNotify={notify}
      />

      {toast && (
        <div role="status" aria-live="polite" className="toast-pill no-print">
          {toast}
        </div>
      )}

      {/* Mandatory Product Disclaimer & Anti-Phishing Footer (PRD Section 16 & DESIGN.md Section 6) */}
      <footer className="border-t border-[var(--line)] bg-[var(--surface)] py-10 text-xs text-[var(--ink-2)]">
        <div className="container-max space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--ink)]">
              Catatan penting & keamanan
            </span>
            <a
              href="https://sscasn.bkn.go.id"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--primary-deep)] underline"
            >
              Portal resmi sscasn.bkn.go.id
            </a>
          </div>
          <p className="max-w-4xl leading-relaxed">
            Aplikasi ini tidak resmi dan tidak berafiliasi dengan BKN, Kementerian PANRB, atau
            instansi mana pun. Data diambil dari dokumen pengumuman publik atau impor CSV pengguna
            dan dapat tertinggal atau keliru. Peluang lolos adalah perkiraan statistik berdasarkan
            asumsi yang ditampilkan, bukan jaminan. Selalu verifikasi persyaratan di pengumuman
            resmi instansi dan portal SSCASN (sscasn.bkn.go.id). Kami tidak pernah meminta NIK,
            nomor KK, kata sandi, atau kode OTP.
          </p>
          {appData && (
            <p className="text-[var(--muted)]">
              Referensi regulasi aktif: {appData.passingGrade.sumber_regulasi}.
            </p>
          )}
        </div>
      </footer>
    </div>
  );
}
