import { useMemo, useRef, useState } from "react";
import { INDONESIA_PROVINCES } from "../data/provinces";
import {
  downloadCsvTemplate,
  exportDeadlinesIcs,
  exportShortlistCsv,
  formatPct,
} from "../engine/export";
import { buildProdiCatalog } from "../engine/match";
import type {
  DatasetMeta,
  EvaluatedFormasi,
  Jenjang,
  JenisFormasi,
  KekuatanSkb,
  ProdiMapConfig,
  UserProfile,
} from "../engine/types";

interface ResultsViewProps {
  profile: UserProfile;
  prodiMap: ProdiMapConfig;
  results: EvaluatedFormasi[];
  meta: DatasetMeta;
  isComputing: boolean;
  compareIds: string[];
  rememberLocal: boolean;
  onChangeProfile: (next: UserProfile) => void;
  onResetProfile: () => void;
  onToggleRememberLocal: (checked: boolean) => void;
  onToggleCompare: (id: string) => void;
  onOpenDetail: (item: EvaluatedFormasi) => void;
  onGoCompare: () => void;
  onImportCsvFile: (file: File) => void;
  importMessage: string | null;
}

type SortTab = "strategis" | "peluang" | "rasio" | "kuota";

const JENJANG_OPTIONS: Jenjang[] = ["SMA/SMK", "D1", "D2", "D3", "D4", "S1", "Profesi", "S2"];
const AKREDITASI_OPTIONS = ["Unggul", "A", "Baik Sekali", "B", "Baik", "C", "Tidak Terakreditasi"];

function ConfidenceBar({ p10, p50, p90 }: { p10: number; p50: number; p90: number }) {
  const left = Math.min(100, Math.max(0, p10 * 100));
  const width = Math.max(2, Math.min(100 - left, (p90 - p10) * 100));
  const mid = Math.min(100, Math.max(0, p50 * 100));

  return (
    <div
      className="relative mt-2 h-2.5 w-full rounded-[3px] bg-[var(--surface-alt)]"
      aria-hidden="true"
    >
      <div
        className="absolute top-0 bottom-0 rounded-[3px]"
        style={{
          left: `${left}%`,
          width: `${width}%`,
          background: "var(--accent)",
          opacity: 0.35,
        }}
      />
      <div
        className="absolute -top-0.5 h-3.5 w-1 rounded-[1px]"
        style={{
          left: `calc(${mid}% - 2px)`,
          background: "var(--accent)",
        }}
      />
    </div>
  );
}

function formatKeyakinan(level: "hijau" | "kuning" | "merah"): {
  text: string;
  color: string;
  bg: string;
} {
  if (level === "hijau") return { text: "Keyakinan: Tinggi", color: "var(--ok-ink)", bg: "var(--ok-bg)" };
  if (level === "kuning") return { text: "Keyakinan: Sedang", color: "var(--warn-ink)", bg: "var(--warn-bg)" };
  return { text: "Keyakinan: Rendah", color: "var(--danger-ink)", bg: "var(--danger-bg)" };
}

export function ResultsView({
  profile,
  prodiMap,
  results,
  meta,
  isComputing,
  compareIds,
  rememberLocal,
  onChangeProfile,
  onResetProfile,
  onToggleRememberLocal,
  onToggleCompare,
  onOpenDetail,
  onGoCompare,
  onImportCsvFile,
  importMessage,
}: ResultsViewProps) {
  const [tab, setTab] = useState<SortTab>("strategis");
  const [search, setSearch] = useState("");
  const [provinceSearch, setProvinceSearch] = useState("");
  const [filterProvinsi, setFilterProvinsi] = useState("");
  const [filterInstansi, setFilterInstansi] = useState("");
  const [filterJenis, setFilterJenis] = useState<"" | JenisFormasi>("");
  const [minKuota, setMinKuota] = useState(1);
  const [showIneligible, setShowIneligible] = useState(false);
  const [sertInput, setSertInput] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 24;
  const csvInputRef = useRef<HTMLInputElement>(null);

  const prodiCatalog = useMemo(() => buildProdiCatalog(prodiMap), [prodiMap]);

  const allProvinces = useMemo(() => {
    const merged = new Set<string>(INDONESIA_PROVINCES);
    for (const r of results) {
      if (r.formasi.index.lokasi_provinsi && r.formasi.index.lokasi_provinsi !== "Nasional") {
        merged.add(r.formasi.index.lokasi_provinsi);
      }
    }
    return Array.from(merged).sort((a, b) => a.localeCompare(b, "id"));
  }, [results]);

  const provinceCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of results) {
      if (!showIneligible && r.filter.status === "TIDAK_LOLOS") continue;
      const prov = r.formasi.index.lokasi_provinsi;
      counts.set(prov, (counts.get(prov) ?? 0) + 1);
    }
    return counts;
  }, [results, showIneligible]);

  const visibleProvinces = useMemo(() => {
    const q = provinceSearch.trim().toLowerCase();
    if (!q) return allProvinces;
    return allProvinces.filter((p) => p.toLowerCase().includes(q));
  }, [allProvinces, provinceSearch]);

  const instansiOptions = useMemo(
    () => Array.from(new Set(results.map((r) => r.formasi.index.instansi))).sort(),
    [results]
  );

  const updateProfile = <K extends keyof UserProfile>(key: K, value: UserProfile[K]) => {
    onChangeProfile({ ...profile, [key]: value });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return results
      .filter((r) => {
        if (!showIneligible && r.filter.status === "TIDAK_LOLOS") return false;
        if (filterInstansi && r.formasi.index.instansi !== filterInstansi) return false;
        if (filterProvinsi && r.formasi.index.lokasi_provinsi !== filterProvinsi) return false;
        if (filterJenis && r.formasi.index.jenis_formasi !== filterJenis) return false;
        if (r.formasi.index.kuota < minKuota) return false;
        if (q) {
          const hay = `${r.formasi.index.jabatan} ${r.formasi.index.instansi} ${r.formasi.index.unit_kerja} ${r.formasi.index.lokasi_detail} ${r.formasi.detail.prodi_mentah.join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (tab === "strategis") return b.strategisScore - a.strategisScore || b.probability.p50 - a.probability.p50;
        if (tab === "peluang") return b.probability.p50 - a.probability.p50 || b.strategisScore - a.strategisScore;
        if (tab === "rasio") {
          const ra = a.probability.rasioSekarang ?? Number.POSITIVE_INFINITY;
          const rb = b.probability.rasioSekarang ?? Number.POSITIVE_INFINITY;
          return ra - rb || b.probability.p50 - a.probability.p50;
        }
        return b.formasi.index.kuota - a.formasi.index.kuota || b.probability.p50 - a.probability.p50;
      });
  }, [results, showIneligible, filterInstansi, filterProvinsi, filterJenis, minKuota, search, tab]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  const eligibleCount = useMemo(
    () => results.filter((r) => r.filter.status !== "TIDAK_LOLOS").length,
    [results]
  );

  const isStale = useMemo(() => {
    const ts = new Date(meta.updated_at).getTime();
    if (Number.isNaN(ts)) return false;
    return Date.now() - ts > 24 * 3600 * 1000;
  }, [meta.updated_at]);

  const resetAllFilters = () => {
    setSearch("");
    setProvinceSearch("");
    setFilterProvinsi("");
    setFilterInstansi("");
    setFilterJenis("");
    setMinKuota(1);
    setShowIneligible(false);
    onResetProfile();
  };

  const addSertifikasi = () => {
    const clean = sertInput.trim();
    if (!clean) return;
    if (!profile.sertifikasi.includes(clean)) {
      updateProfile("sertifikasi", [...profile.sertifikasi, clean]);
    }
    setSertInput("");
  };

  const activeSkdDisplay =
    profile.skdMode === "total" && profile.skdTotal !== null
      ? profile.skdTotal
      : profile.skdMode === "komponen" &&
          profile.skdTwk !== null &&
          profile.skdTiu !== null &&
          profile.skdTkp !== null
        ? profile.skdTwk + profile.skdTiu + profile.skdTkp
        : 365;

  return (
    <div className="space-y-6">
      {/* Landing Hero */}
      <section aria-labelledby="landing-heading" className="dossier-card p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 id="landing-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
              Jelajah Formasi & Rasio Peluang CPNS 2026
            </h1>
            <p className="mt-2 text-sm text-[var(--ink-muted)] sm:text-base">
              Pilih provinsi, jurusan, domisili, dan syarat lain langsung lewat filter di bawah.
              Setiap formasi otomatis dihitung rasio persaingannya serta rentang estimasi peluang
              lolos (Monte Carlo 5.000 iterasi) di browser tanpa login.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="visually-hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportCsvFile(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="btn-secondary text-sm"
            >
              Impor CSV formasi
            </button>
            <button
              type="button"
              onClick={downloadCsvTemplate}
              className="btn-secondary text-sm"
            >
              Unduh template CSV
            </button>
            {filtered.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => exportShortlistCsv(filtered)}
                  className="btn-secondary text-sm"
                >
                  Ekspor CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportDeadlinesIcs(filtered)}
                  className="btn-secondary text-sm"
                >
                  Unduh tenggat (.ics)
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--border)] pt-3 text-xs text-[var(--ink-muted)]">
          <span>
            Data per{" "}
            <strong className="mono-num text-[var(--ink)]">
              {new Date(meta.updated_at).toLocaleString("id-ID", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </strong>
          </span>
          <span>
            Sumber:{" "}
            {meta.dataset_kind === "sample_reference"
              ? "Dataset sampel tervalidasi (bukan live API SSCASN)"
              : meta.dataset_kind === "imported_csv"
                ? "File CSV impor pengguna"
                : "Pengumuman resmi CPNS 2026 (PDF instansi)"}
          </span>
          <span>
            Cocok syarat aktif: <strong className="mono-num text-[var(--ink)]">{eligibleCount}/{results.length}</strong>
          </span>
          {isStale && <span className="font-semibold text-[var(--warn-ink)]">Data &gt; 24 jam.</span>}
        </div>

        {importMessage && (
          <p className="mt-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm">
            {importMessage}
          </p>
        )}
      </section>

      {/* Mandatory Disclaimer (PRD Section 10) */}
      <div
        role="note"
        className="rounded-[var(--radius-card)] border px-4 py-3 text-sm"
        style={{
          background: "var(--warn-bg)",
          borderColor: "var(--warn-border)",
          color: "var(--warn-ink)",
        }}
      >
        <strong>Catatan penting:</strong> Estimasi, bukan jaminan. Verifikasi syarat di pengumuman
        resmi instansi dan SSCASN sebelum memilih; pilihan formasi tidak bisa diubah setelah tahap
        Resume.
      </div>

      {/* All 38 Provinces Explorer */}
      <section aria-labelledby="provinces-heading" className="surface-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="provinces-heading" className="text-base font-bold sm:text-lg">
              Pilih Wilayah Penempatan (38 Provinsi Indonesia)
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Klik provinsi untuk menyaring formasi dan melihat rasio peluang di wilayah tersebut.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="prov-quick-search" className="visually-hidden">
              Cari provinsi
            </label>
            <input
              id="prov-quick-search"
              type="search"
              className="field-input w-48 text-sm"
              placeholder="Cari provinsi..."
              value={provinceSearch}
              onChange={(e) => setProvinceSearch(e.target.value)}
            />
            {filterProvinsi && (
              <button
                type="button"
                onClick={() => setFilterProvinsi("")}
                className="btn-secondary text-sm"
              >
                Semua provinsi
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          <button
            type="button"
            aria-pressed={filterProvinsi === ""}
            onClick={() => setFilterProvinsi("")}
            className="flex min-h-[44px] items-center justify-between gap-1 rounded-[var(--radius-control)] border px-2.5 py-2 text-left text-xs font-semibold transition-colors"
            style={{
              borderColor: filterProvinsi === "" ? "var(--accent)" : "var(--border)",
              background: filterProvinsi === "" ? "var(--accent)" : "var(--surface)",
              color: filterProvinsi === "" ? "var(--accent-ink)" : "var(--ink)",
            }}
          >
            <span className="truncate">Semua Provinsi</span>
            <span className="mono-num shrink-0 opacity-90">{eligibleCount}</span>
          </button>

          {visibleProvinces.map((prov) => {
            const count = provinceCounts.get(prov) ?? 0;
            const active = filterProvinsi === prov;
            return (
              <button
                key={prov}
                type="button"
                aria-pressed={active}
                onClick={() => setFilterProvinsi((cur) => (cur === prov ? "" : prov))}
                className="flex min-h-[44px] items-center justify-between gap-1 rounded-[var(--radius-control)] border px-2.5 py-2 text-left text-xs font-medium transition-colors"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  background: active ? "var(--ok-bg)" : "var(--surface)",
                  color: active ? "var(--ok-ink)" : count > 0 ? "var(--ink)" : "var(--ink-muted)",
                }}
              >
                <span className="truncate" title={prov}>
                  {prov}
                </span>
                <span className="mono-num shrink-0 font-semibold">{count}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Direct Filter Bar (Jurusan, Jenjang, Domisili, Syarat Lainnya, Skor SKD) */}
      <section aria-labelledby="filters-heading" className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="filters-heading" className="text-base font-bold sm:text-lg">
            Filter Jurusan, Domisili & Syarat Pelamar
          </h2>
          <button type="button" onClick={resetAllFilters} className="btn-secondary text-xs">
            Reset semua filter
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="f-search" className="block text-xs font-semibold text-[var(--ink-muted)]">
              Cari jabatan / instansi
            </label>
            <input
              id="f-search"
              type="search"
              className="field-input mt-1"
              placeholder="Contoh: Auditor, BPS..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="f-jenjang" className="block text-xs font-semibold text-[var(--ink-muted)]">
              Jenjang pendidikan
            </label>
            <select
              id="f-jenjang"
              className="field-input mt-1"
              value={profile.jenjang}
              onChange={(e) => updateProfile("jenjang", e.target.value as Jenjang | "")}
            >
              <option value="">Semua jenjang</option>
              {JENJANG_OPTIONS.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-prodi" className="block text-xs font-semibold text-[var(--ink-muted)]">
              Jurusan / Program studi
            </label>
            <input
              id="f-prodi"
              list="prodi-filter-list"
              className="field-input mt-1"
              placeholder="Semua jurusan"
              value={profile.prodi}
              onChange={(e) => updateProfile("prodi", e.target.value)}
            />
            <datalist id="prodi-filter-list">
              {prodiCatalog.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="f-domisili" className="block text-xs font-semibold text-[var(--ink-muted)]">
              Domisili / KTP pelamar
            </label>
            <select
              id="f-domisili"
              className="field-input mt-1"
              value={profile.domisiliProvinsi}
              onChange={(e) => updateProfile("domisiliProvinsi", e.target.value)}
            >
              <option value="">Semua domisili</option>
              {allProvinces.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-jenis" className="block text-xs font-semibold text-[var(--ink-muted)]">
              Jenis formasi
            </label>
            <select
              id="f-jenis"
              className="field-input mt-1"
              value={filterJenis}
              onChange={(e) => setFilterJenis(e.target.value as "" | JenisFormasi)}
            >
              <option value="">Semua jenis</option>
              <option value="umum">Umum</option>
              <option value="cumlaude">Cumlaude</option>
              <option value="disabilitas">Disabilitas</option>
              <option value="putra_putri_daerah">Putra/Putri Daerah</option>
              <option value="kalimantan">Kalimantan (IKN)</option>
            </select>
          </div>
        </div>

        {/* Advanced Requirements & SKD Estimator */}
        <details className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-alt)] p-3.5">
          <summary className="text-sm font-semibold">
            Filter syarat tambahan & simulasi skor SKD/SKB (akreditasi, IPK, usia, gender, instansi, SKD)
          </summary>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="f-akred" className="block text-xs font-semibold text-[var(--ink-muted)]">
                Akreditasi prodi
              </label>
              <select
                id="f-akred"
                className="field-input mt-1"
                value={profile.akreditasi}
                onChange={(e) => updateProfile("akreditasi", e.target.value)}
              >
                <option value="">Tidak difilter</option>
                {AKREDITASI_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="f-ipk" className="block text-xs font-semibold text-[var(--ink-muted)]">
                IPK (skala 4,00)
              </label>
              <input
                id="f-ipk"
                type="number"
                step="0.01"
                min={0}
                max={4}
                placeholder="Kosongkan jika tidak difilter"
                className="field-input mono-num mt-1"
                value={profile.ipk ?? ""}
                onChange={(e) =>
                  updateProfile("ipk", e.target.value ? Number(e.target.value) : null)
                }
              />
            </div>

            <div>
              <label htmlFor="f-lahir" className="block text-xs font-semibold text-[var(--ink-muted)]">
                Tanggal lahir (cek batas usia)
              </label>
              <input
                id="f-lahir"
                type="date"
                className="field-input mono-num mt-1"
                value={profile.tanggalLahir}
                onChange={(e) => updateProfile("tanggalLahir", e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="f-gender" className="block text-xs font-semibold text-[var(--ink-muted)]">
                Jenis kelamin
              </label>
              <select
                id="f-gender"
                className="field-input mt-1"
                value={profile.jenisKelamin}
                onChange={(e) => updateProfile("jenisKelamin", e.target.value as "L" | "P" | "")}
              >
                <option value="">Tidak difilter</option>
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>

            <div>
              <label htmlFor="f-instansi" className="block text-xs font-semibold text-[var(--ink-muted)]">
                Instansi
              </label>
              <select
                id="f-instansi"
                className="field-input mt-1"
                value={filterInstansi}
                onChange={(e) => setFilterInstansi(e.target.value)}
              >
                <option value="">Semua instansi</option>
                {instansiOptions.map((inst) => (
                  <option key={inst} value={inst}>
                    {inst}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="f-kuota" className="block text-xs font-semibold text-[var(--ink-muted)]">
                Kuota minimum
              </label>
              <input
                id="f-kuota"
                type="number"
                min={1}
                max={500}
                className="field-input mono-num mt-1"
                value={minKuota}
                onChange={(e) => setMinKuota(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>

            <div>
              <label htmlFor="f-skb" className="block text-xs font-semibold text-[var(--ink-muted)]">
                Keyakinan persiapan SKB
              </label>
              <select
                id="f-skb"
                className="field-input mt-1"
                value={profile.kekuatanSkb}
                onChange={(e) => updateProfile("kekuatanSkb", e.target.value as KekuatanSkb)}
              >
                <option value="lemah">Lemah (0,6x)</option>
                <option value="rata_rata">Rata-rata (1,0x)</option>
                <option value="kuat">Kuat / berpengalaman (1,5x)</option>
              </select>
            </div>

            <div>
              <label htmlFor="f-sert" className="block text-xs font-semibold text-[var(--ink-muted)]">
                Sertifikasi dimiliki (opsional)
              </label>
              <div className="mt-1 flex gap-1.5">
                <input
                  id="f-sert"
                  className="field-input"
                  placeholder="Contoh: STR Aktif"
                  value={sertInput}
                  onChange={(e) => setSertInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSertifikasi();
                    }
                  }}
                />
                <button type="button" onClick={addSertifikasi} className="btn-secondary shrink-0 px-3">
                  +
                </button>
              </div>
              {profile.sertifikasi.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {profile.sertifikasi.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() =>
                        updateProfile(
                          "sertifikasi",
                          profile.sertifikasi.filter((item) => item !== s)
                        )
                      }
                      className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-xs"
                    >
                      {s} ×
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Live SKD Score Slider */}
          <div className="mt-4 border-t border-[var(--border)] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
              <label htmlFor="f-skd-slider">
                Estimasi Skor SKD untuk hitung peluang ({profile.skdMode === "kosong" ? "asumsi default 365" : `target ${activeSkdDisplay}`})
              </label>
              <span className="mono-num text-sm">{activeSkdDisplay} / 550</span>
            </div>
            <input
              id="f-skd-slider"
              type="range"
              min={260}
              max={520}
              step={5}
              value={activeSkdDisplay}
              onChange={(e) => {
                const val = Number(e.target.value);
                onChangeProfile({
                  ...profile,
                  skdMode: "total",
                  skdTotal: val,
                });
              }}
              className="mt-1.5 w-full accent-[var(--accent)]"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3 text-xs">
            <label className="inline-flex min-h-[36px] items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={rememberLocal}
                onChange={(e) => onToggleRememberLocal(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Simpan filter di browser ini (localStorage)
            </label>
          </div>
        </details>

        {/* Sort Tabs & Compare Trigger */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
          <div role="tablist" aria-label="Urutan formasi" className="flex flex-wrap gap-2">
            {(
              [
                ["strategis", "Strategis"],
                ["peluang", "Peluang Tertinggi"],
                ["rasio", "Rasio Persaingan Terendah"],
                ["kuota", "Kuota Terbanyak"],
              ] as const
            ).map(([key, label]) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(key)}
                  className="min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm font-semibold"
                  style={{
                    borderColor: active ? "var(--accent)" : "var(--border)",
                    background: active ? "var(--accent)" : "var(--surface)",
                    color: active ? "var(--accent-ink)" : "var(--ink)",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="inline-flex min-h-[44px] items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={showIneligible}
                onChange={(e) => setShowIneligible(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Tampilkan yang tidak lolos syarat
            </label>
            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={onGoCompare}
                disabled={compareIds.length < 2}
                className="btn-primary text-sm"
              >
                Bandingkan ({compareIds.length}/5)
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Computing state */}
      {isComputing && (
        <div
          role="status"
          aria-live="polite"
          className="surface-card p-6 text-center text-sm text-[var(--ink-muted)]"
        >
          Menghitung rasio persaingan dan simulasi Monte Carlo (5.000 iterasi)...
        </div>
      )}

      {/* Empty state */}
      {!isComputing && filtered.length === 0 && (
        <div className="surface-card p-6 text-center">
          <h2 className="text-lg font-bold">
            Belum ada formasi pada kombinasi filter {filterProvinsi ? `(${filterProvinsi})` : "saat ini"}
          </h2>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Dataset sampel saat ini berisi {results.length} formasi di beberapa instansi. Kamu bisa
            mereset filter, menampilkan formasi yang tidak lolos syarat, atau mengimpor file CSV
            formasi resmi untuk melihat data lengkap di provinsi pilihanmu.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={resetAllFilters} className="btn-secondary">
              Reset semua filter
            </button>
            <button
              type="button"
              onClick={() => setShowIneligible(true)}
              className="btn-primary"
            >
              Tampilkan juga yang tidak lolos
            </button>
          </div>
        </div>
      )}

      {/* Results list */}
      {!isComputing && filtered.length > 0 && (
        <section aria-label="Daftar formasi hasil filter" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <span>
              Menampilkan{" "}
              <strong className="mono-num text-[var(--ink)]">
                {(safePage - 1) * PAGE_SIZE + 1} - {Math.min(safePage * PAGE_SIZE, filtered.length)}
              </strong>{" "}
              dari <strong className="mono-num text-[var(--ink)]">{filtered.length}</strong> formasi
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn-secondary min-h-[36px] px-3 py-1 text-xs"
                >
                  Sebelumnya
                </button>
                <span className="mono-num font-semibold text-[var(--ink)]">
                  Hal {safePage}/{totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="btn-secondary min-h-[36px] px-3 py-1 text-xs"
                >
                  Berikutnya
                </button>
              </div>
            )}
          </div>

          {pagedItems.map((item) => {
            const idx = item.formasi.index;
            const det = item.formasi.detail;
            const prob = item.probability;
            const conf = formatKeyakinan(prob.keyakinan);
            const isCompared = compareIds.includes(idx.id);

            return (
              <article key={idx.id} className="surface-card p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span
                        className="rounded-[4px] px-2 py-0.5"
                        style={{
                          background:
                            item.filter.status === "LOLOS"
                              ? "var(--ok-bg)"
                              : item.filter.status === "PERLU_DICEK"
                                ? "var(--warn-bg)"
                                : "var(--danger-bg)",
                          color:
                            item.filter.status === "LOLOS"
                              ? "var(--ok-ink)"
                              : item.filter.status === "PERLU_DICEK"
                                ? "var(--warn-ink)"
                                : "var(--danger-ink)",
                        }}
                      >
                        {item.filter.status === "LOLOS"
                          ? "LOLOS FILTER"
                          : item.filter.status === "PERLU_DICEK"
                            ? "PERLU DICEK"
                            : "TIDAK LOLOS"}
                      </span>
                      <span className="rounded-[4px] border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-0.5 uppercase">
                        {idx.jenis_formasi.replace(/_/g, " ")}
                      </span>
                      <span
                        className="rounded-[4px] px-2 py-0.5"
                        style={{ background: conf.bg, color: conf.color }}
                      >
                        {conf.text}
                      </span>
                      <span className="rounded-[4px] border border-[var(--border)] px-2 py-0.5 text-[var(--ink-muted)]">
                        {idx.jenjang.join("/")}
                      </span>
                    </div>

                    <h3 className="mt-2 text-lg font-bold">{idx.jabatan}</h3>
                    <p className="text-sm font-medium text-[var(--ink-muted)]">
                      {idx.instansi} | {idx.unit_kerja}
                    </p>
                    <p className="mt-1 text-sm text-[var(--ink-muted)]">
                      Penempatan: {idx.lokasi_detail} ({idx.lokasi_provinsi}) | Prodi:{" "}
                      {det.prodi_mentah.join(", ")}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                      <span>
                        Kuota: <strong className="mono-num">{idx.kuota}</strong>
                      </span>
                      <span>
                        Pelamar submit:{" "}
                        <strong className="mono-num">{idx.submit ?? idx.pelamar ?? "Belum ada"}</strong>
                      </span>
                      <span>
                        Rasio persaingan:{" "}
                        <strong className="mono-num">
                          {prob.rasioSekarang ? `${prob.rasioSekarang.toFixed(1)}:1` : "Belum ada"}
                        </strong>
                      </span>
                      <span>
                        Tenggat: <strong className="mono-num">{idx.tenggat_tutup}</strong>
                      </span>
                    </div>

                    {item.filter.status === "TIDAK_LOLOS" && (
                      <p className="mt-2 text-sm font-medium text-[var(--danger-ink)]">
                        Alasan tidak lolos: {item.filter.alasanGagal.join(" ")}
                      </p>
                    )}

                    {item.filter.status === "PERLU_DICEK" && (
                      <p className="mt-2 text-sm text-[var(--warn-ink)]">
                        Perlu dicek: {item.filter.alasanPerluDicek[0]}
                      </p>
                    )}
                  </div>

                  {/* Right probability column */}
                  <div className="w-full shrink-0 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-alt)] p-4 lg:w-72">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold uppercase text-[var(--ink-muted)]">
                        Kemungkinan Lolos (P10 - P90)
                      </span>
                      <span className="text-xs font-bold">{prob.label}</span>
                    </div>
                    <p className="mono-num mt-1 text-xl font-bold">
                      {formatPct(prob.p10)} - {formatPct(prob.p90)}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Median: <span className="mono-num font-semibold">{formatPct(prob.p50)}</span>{" "}
                      {prob.pakaiAsumsiSkd ? "(asumsi SKD 365)" : `(SKD ${activeSkdDisplay})`}
                    </p>
                    <ConfidenceBar p10={prob.p10} p50={prob.p50} p90={prob.p90} />

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(item)}
                        className="btn-primary flex-1 text-sm"
                      >
                        Detail & Simulasi
                      </button>
                      <button
                        type="button"
                        aria-pressed={isCompared}
                        disabled={!isCompared && compareIds.length >= 5}
                        onClick={() => onToggleCompare(idx.id)}
                        className="btn-secondary text-sm"
                      >
                        {isCompared ? "Dipilih ✓" : "Bandingkan"}
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-xs">
                      <a
                        href={det.url_sscasn}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[var(--accent)] underline"
                      >
                        Buka SSCASN
                      </a>
                      {det.url_pengumuman && (
                        <a
                          href={det.url_pengumuman}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[var(--accent)] underline"
                        >
                          Pengumuman instansi
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0 });
                }}
                className="btn-secondary text-sm"
              >
                Halaman sebelumnya
              </button>
              <span className="mono-num text-sm font-semibold">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => {
                  setPage((p) => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 0 });
                }}
                className="btn-secondary text-sm"
              >
                Halaman berikutnya
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
