import { useEffect, useMemo, useRef, useState } from "react";
import { INDONESIA_PROVINCES } from "../data/provinces";
import {
  downloadCsvTemplate,
  exportShortlistCsv,
  formatIndonesianLabel,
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
import { CapsuleScoreChart } from "./CapsuleScoreChart";
import { ConfidenceDots, OpportunityMeter, StatusBadge } from "./OpportunityMeter";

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
  onNotify: (msg: string) => void;
  importMessage: string | null;
}

type SortTab = "strategis" | "peluang" | "rasio" | "kuota";

const JENJANG_OPTIONS: Jenjang[] = ["SMA/SMK", "D1", "D2", "D3", "D4", "S1", "Profesi", "S2"];
const AKREDITASI_OPTIONS = ["Unggul", "A", "Baik Sekali", "B", "Baik", "C", "Tidak Terakreditasi"];

const FAQ_ITEMS = [
  {
    q: "Dari mana data formasi dan passing grade CPNS 2026 ini berasal?",
    a: "Data formasi diekstrak dari dokumen PDF pengumuman resmi instansi CPNS 2026 (20 instansi, mencakup 38 provinsi). Nilai ambang batas SKD mengacu pada Kepmen PANRB Nomor 674 Tahun 2026 (TWK 65, TIU 80, TKP 166 untuk kebutuhan umum). Kamu juga bisa mengimpor file CSV tambahan langsung di browser.",
  },
  {
    q: "Mengapa peluang lolos ditampilkan sebagai rentang, bukan satu angka pasti?",
    a: "Jumlah pelamar akhir, tingkat kehadiran ujian, dan sebaran skor pesaing memiliki ketidakpastian. Simulasi Monte Carlo memetakan rentang persentil 10 sampai 90 agar kamu melihat skenario konservatif hingga optimistis secara jujur.",
  },
  {
    q: "Apakah data diri atau skor SKD saya dikirim ke server?",
    a: "Tidak. Situs ini berjalan sepenuhnya statis di browser kamu tanpa backend dan tanpa akun. Kami tidak pernah meminta NIK, nomor KK, kata sandi SSCASN, atau kode OTP.",
  },
  {
    q: "Apakah saya tetap harus mendaftar lewat portal SSCASN?",
    a: "Ya. CPNS Matcher hanya alat bantu perbandingan sebelum memilih. Pendaftaran dan verifikasi syarat final wajib dilakukan di portal resmi sscasn.bkn.go.id serta pengumuman instansi terkait.",
  },
];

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
  onNotify,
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
  const sheetRef = useRef<HTMLDialogElement>(null);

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
    setPage(1);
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

  // Light-dismiss fallback for mobile filter bottom sheet
  useEffect(() => {
    const dialog = sheetRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;
    let downOutside = false;
    const isOut = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      downOutside = isOut(e);
    };
    const onUp = (e: PointerEvent) => {
      if (downOutside && isOut(e)) dialog.close();
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const resetAllFilters = () => {
    setSearch("");
    setProvinceSearch("");
    setFilterProvinsi("");
    setFilterInstansi("");
    setFilterJenis("");
    setMinKuota(1);
    setShowIneligible(false);
    setPage(1);
    onResetProfile();
    onNotify("Semua filter direset");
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

  const activeFilterCount =
    (filterProvinsi ? 1 : 0) +
    (filterInstansi ? 1 : 0) +
    (filterJenis ? 1 : 0) +
    (profile.jenjang ? 1 : 0) +
    (profile.prodi.trim() ? 1 : 0) +
    (profile.domisiliProvinsi ? 1 : 0) +
    (profile.akreditasi ? 1 : 0) +
    (profile.ipk !== null ? 1 : 0) +
    (profile.tanggalLahir ? 1 : 0) +
    (profile.jenisKelamin ? 1 : 0);

  const renderFilterControls = (idPrefix: string) => (
    <div className="space-y-4">
      <div>
        <label htmlFor={`${idPrefix}-search`} className="block text-sm font-semibold">
          Cari jabatan atau instansi
        </label>
        <input
          id={`${idPrefix}-search`}
          type="search"
          className="field-input mt-1.5"
          placeholder="Contoh: Auditor, BPS, Jaksa..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-jenjang`} className="block text-sm font-semibold">
          Jenjang pendidikan
        </label>
        <select
          id={`${idPrefix}-jenjang`}
          className="field-input mt-1.5"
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
        <label htmlFor={`${idPrefix}-prodi`} className="block text-sm font-semibold">
          Program studi / jurusan
        </label>
        <input
          id={`${idPrefix}-prodi`}
          list="prodi-filter-catalog"
          className="field-input mt-1.5"
          placeholder="Ketik jurusan (kosong = semua)"
          value={profile.prodi}
          onChange={(e) => updateProfile("prodi", e.target.value)}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-domisili`} className="block text-sm font-semibold">
          Domisili / KTP kamu
        </label>
        <select
          id={`${idPrefix}-domisili`}
          className="field-input mt-1.5"
          value={profile.domisiliProvinsi}
          onChange={(e) => updateProfile("domisiliProvinsi", e.target.value)}
        >
          <option value="">Semua domisili (38 provinsi)</option>
          {allProvinces.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-instansi`} className="block text-sm font-semibold">
          Instansi
        </label>
        <select
          id={`${idPrefix}-instansi`}
          className="field-input mt-1.5"
          value={filterInstansi}
          onChange={(e) => {
            setFilterInstansi(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Semua instansi ({instansiOptions.length})</option>
          {instansiOptions.map((inst) => (
            <option key={inst} value={inst}>
              {inst}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-jenis`} className="block text-sm font-semibold">
          Jenis kebutuhan
        </label>
        <select
          id={`${idPrefix}-jenis`}
          className="field-input mt-1.5"
          value={filterJenis}
          onChange={(e) => {
            setFilterJenis(e.target.value as "" | JenisFormasi);
            setPage(1);
          }}
        >
          <option value="">Semua jenis</option>
          <option value="umum">Umum</option>
          <option value="cumlaude">Cumlaude</option>
          <option value="disabilitas">Penyandang disabilitas</option>
          <option value="putra_putri_daerah">Putra/putri Papua & daerah</option>
          <option value="kalimantan">Kalimantan (IKN)</option>
        </select>
      </div>

      {/* Live SKD score slider */}
      <div className="panel-inner p-3.5">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
          <label htmlFor={`${idPrefix}-skd`}>Perkiraan skor SKD</label>
          <span className="tabular-num rounded-full bg-[var(--sky-100)] px-2.5 py-0.5 text-[var(--primary-deep)]">
            {activeSkdDisplay} / 550
          </span>
        </div>
        <input
          id={`${idPrefix}-skd`}
          type="range"
          min={250}
          max={550}
          step={5}
          value={activeSkdDisplay}
          onChange={(e) => {
            const val = Number(e.target.value);
            onChangeProfile({ ...profile, skdMode: "total", skdTotal: val });
          }}
          className="mt-2 w-full accent-[var(--primary)]"
        />
        <p className="mt-1 text-[11px] text-[var(--ink-2)]">
          {profile.skdMode === "kosong"
            ? "Tanpa skor SKD, kami memakai rata-rata nasional (365)."
            : "Rentang peluang otomatis diperbarui sesuai skor ini."}
        </p>
      </div>

      {/* Extra criteria accordion */}
      <details className="rounded-[14px] border border-[var(--line)] bg-[var(--white)] p-3.5">
        <summary className="text-sm font-semibold">Syarat tambahan & SKB</summary>
        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor={`${idPrefix}-akred`} className="block text-xs font-semibold text-[var(--ink-2)]">
              Akreditasi prodi
            </label>
            <select
              id={`${idPrefix}-akred`}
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
            <label htmlFor={`${idPrefix}-ipk`} className="block text-xs font-semibold text-[var(--ink-2)]">
              IPK (skala 4,00)
            </label>
            <input
              id={`${idPrefix}-ipk`}
              type="number"
              step="0.01"
              min={0}
              max={4}
              placeholder="Contoh: 3.35"
              className="field-input tabular-num mt-1"
              value={profile.ipk ?? ""}
              onChange={(e) => updateProfile("ipk", e.target.value ? Number(e.target.value) : null)}
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-lahir`} className="block text-xs font-semibold text-[var(--ink-2)]">
              Tanggal lahir (cek usia)
            </label>
            <input
              id={`${idPrefix}-lahir`}
              type="date"
              className="field-input tabular-num mt-1"
              value={profile.tanggalLahir}
              onChange={(e) => updateProfile("tanggalLahir", e.target.value)}
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-gender`} className="block text-xs font-semibold text-[var(--ink-2)]">
              Jenis kelamin
            </label>
            <select
              id={`${idPrefix}-gender`}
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
            <label htmlFor={`${idPrefix}-kuota`} className="block text-xs font-semibold text-[var(--ink-2)]">
              Kuota minimum
            </label>
            <input
              id={`${idPrefix}-kuota`}
              type="number"
              min={1}
              max={500}
              className="field-input tabular-num mt-1"
              value={minKuota}
              onChange={(e) => {
                setMinKuota(Math.max(1, Number(e.target.value) || 1));
                setPage(1);
              }}
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-skb`} className="block text-xs font-semibold text-[var(--ink-2)]">
              Persiapan SKB
            </label>
            <select
              id={`${idPrefix}-skb`}
              className="field-input mt-1"
              value={profile.kekuatanSkb}
              onChange={(e) => updateProfile("kekuatanSkb", e.target.value as KekuatanSkb)}
            >
              <option value="lemah">Lemah (0,6x)</option>
              <option value="rata_rata">Rata-rata (1,0x)</option>
              <option value="kuat">Kuat / relevan (1,5x)</option>
            </select>
          </div>

          <div>
            <label htmlFor={`${idPrefix}-sert`} className="block text-xs font-semibold text-[var(--ink-2)]">
              Sertifikasi (STR, TOEFL, dll.)
            </label>
            <div className="mt-1 flex gap-1.5">
              <input
                id={`${idPrefix}-sert`}
                className="field-input"
                placeholder="Tambah sertifikasi"
                value={sertInput}
                onChange={(e) => setSertInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSertifikasi();
                  }
                }}
              />
              <button type="button" onClick={addSertifikasi} className="btn-tertiary px-3">
                +
              </button>
            </div>
            {profile.sertifikasi.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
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
                    className="rounded-full bg-[var(--sky-100)] px-2.5 py-1 text-xs font-semibold text-[var(--primary-deep)]"
                  >
                    {s} ×
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </details>

      <label className="flex min-h-[44px] items-center gap-2.5 text-xs font-medium text-[var(--ink-2)]">
        <input
          type="checkbox"
          checked={showIneligible}
          onChange={(e) => {
            setShowIneligible(e.target.checked);
            setPage(1);
          }}
          className="h-4 w-4 accent-[var(--primary)]"
        />
        Tampilkan juga yang tidak lolos syarat
      </label>

      <label className="flex min-h-[44px] items-center gap-2.5 text-xs font-medium text-[var(--ink-2)]">
        <input
          type="checkbox"
          checked={rememberLocal}
          onChange={(e) => onToggleRememberLocal(e.target.checked)}
          className="h-4 w-4 accent-[var(--primary)]"
        />
        Simpan filter di browser ini
      </label>

      <button type="button" onClick={resetAllFilters} className="btn-tertiary w-full">
        Reset semua filter
      </button>
    </div>
  );

  return (
    <div>
      <datalist id="prodi-filter-catalog">
        {prodiCatalog.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>

      {/* Hidden CSV file input */}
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

      {/* Section 1: Sky Gradient Hero (bleeds cleanly behind fixed floating pill nav) */}
      <section id="beranda" className="hero-sky pt-24 pb-10 sm:pt-32 sm:pb-20">
        <div className="container-max">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-[32px] leading-[38px] font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-[56px] sm:leading-[60px]">
              Temukan formasi CPNS yang cocok untukmu
            </h1>
            <p className="mx-auto mt-3.5 max-w-xl text-sm text-[var(--ink-2)] sm:mt-4 sm:text-base">
              Saring langsung menurut provinsi, jurusan, domisili, dan syarat lain. Lihat perkiraan
              rasio persaingan serta rentang peluang lolosnya di browser tanpa login.
            </p>
            <div className="mt-6 flex flex-col items-stretch justify-center gap-2.5 sm:mt-7 sm:flex-row sm:items-center sm:gap-3">
              <a href="#jelajah" className="btn-primary w-full sm:w-auto">
                Jelajahi formasi
              </a>
              <a href="#cara-kerja" className="btn-secondary-dark w-full sm:w-auto">
                Cara kerjanya
              </a>
            </div>
          </div>

          {/* Real live preview card with vertical capsule motif */}
          <div className="card-elevated mx-auto mt-8 max-w-3xl p-4 sm:mt-10 sm:p-7">
            <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
              <div className="space-y-2 sm:col-span-6">
                <span className="text-xs font-medium text-[var(--ink-2)]">
                  Ringkasan data CPNS 2026 aktif
                </span>
                <p className="tabular-num text-3xl font-bold tracking-tight sm:text-4xl">
                  {results.length.toLocaleString("id-ID")} formasi
                </p>
                <p className="text-sm text-[var(--ink-2)]">
                  Dari <strong className="tabular-num text-[var(--ink)]">{instansiOptions.length} instansi</strong>{" "}
                  mencakup <strong className="tabular-num text-[var(--ink)]">38 provinsi</strong> Indonesia.
                  Ambang SKD mengacu Kepmen PANRB 674/2026.
                </p>
                <p className="text-xs text-[var(--muted)]">
                  Diperbarui{" "}
                  <span className="tabular-num">
                    {new Date(meta.updated_at).toLocaleString("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                  {isStale ? " · Data lebih dari 24 jam." : ""}
                </p>
              </div>
              <div className="panel-inner p-4 sm:col-span-6">
                <CapsuleScoreChart
                  userScore={activeSkdDisplay}
                  compact
                  label={`Pratinjau posisi skor SKD (${activeSkdDisplay})`}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: All 38 Provinces Explorer */}
      <section id="jelajah" aria-labelledby="prov-heading" className="py-8 sm:py-14">
        <div className="container-max space-y-6 sm:space-y-8">
          <div className="card-elevated p-4 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id="prov-heading" className="text-lg font-semibold tracking-tight sm:text-2xl">
                  Pilih wilayah penempatan (38 provinsi)
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ink-2)] sm:text-sm">
                  Geser atau cari provinsi untuk menyaring daftar formasi dan rasio peluangnya.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="prov-search-box" className="visually-hidden">
                  Cari provinsi
                </label>
                <input
                  id="prov-search-box"
                  type="search"
                  className="field-input min-h-[44px] w-full py-2 text-sm sm:w-52"
                  placeholder="Cari provinsi..."
                  value={provinceSearch}
                  onChange={(e) => setProvinceSearch(e.target.value)}
                />
                {filterProvinsi && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterProvinsi("");
                      setPage(1);
                    }}
                    className="btn-tertiary min-h-[44px] px-3 text-xs sm:text-sm"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="province-rail mt-4">
              <button
                type="button"
                aria-pressed={filterProvinsi === ""}
                onClick={() => {
                  setFilterProvinsi("");
                  setPage(1);
                }}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition-colors"
                style={{
                  borderColor: filterProvinsi === "" ? "var(--primary)" : "var(--line)",
                  background: filterProvinsi === "" ? "var(--sky-100)" : "var(--white)",
                  color: filterProvinsi === "" ? "var(--primary-deep)" : "var(--ink)",
                }}
              >
                {filterProvinsi === "" && <span aria-hidden="true">✓</span>}
                <span>Semua provinsi</span>
                <span className="tabular-num opacity-80">{eligibleCount.toLocaleString("id-ID")}</span>
              </button>

              {visibleProvinces.map((prov) => {
                const count = provinceCounts.get(prov) ?? 0;
                const active = filterProvinsi === prov;
                return (
                  <button
                    key={prov}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setFilterProvinsi((cur) => (cur === prov ? "" : prov));
                      setPage(1);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors"
                    style={{
                      borderColor: active ? "var(--primary)" : "var(--line)",
                      background: active ? "var(--sky-100)" : "var(--white)",
                      color: active ? "var(--primary-deep)" : count > 0 ? "var(--ink)" : "var(--muted)",
                    }}
                  >
                    {active && <span aria-hidden="true">✓</span>}
                    <span>{prov}</span>
                    <span className="tabular-num font-semibold">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Single-sentence warning above results list (DESIGN.md Section 6) */}
          <div
            role="note"
            className="rounded-[16px] border border-[var(--sky-200)] bg-[var(--sky-100)] px-4 py-3 text-sm text-[var(--primary-deep)]"
          >
            Pilihan formasi di SSCASN tidak bisa diubah setelah tahap Resume. Angka peluang adalah
            perkiraan, bukan jaminan; pastikan syaratnya di pengumuman resmi instansi.
          </div>

          {/* Desktop 2-column workspace: 280px filter sidebar left, results right (DESIGN.md Section 4.3 & 9) */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
            {/* Desktop filter sidebar */}
            <aside
              aria-label="Filter formasi"
              className="card-elevated hidden p-5 lg:sticky lg:top-24 lg:block"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold">Filter pelamar</h2>
                {activeFilterCount > 0 && (
                  <span className="tabular-num rounded-full bg-[var(--sky-100)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary-deep)]">
                    {activeFilterCount} aktif
                  </span>
                )}
              </div>
              {renderFilterControls("desk")}
            </aside>

            {/* Mobile bottom-sheet filter dialog */}
            <dialog
              ref={sheetRef}
              className="sheet-dialog"
              {...({ closedby: "any" } as Record<string, string>)}
              aria-labelledby="mobile-filter-title"
            >
              <div className="flex max-h-[84dvh] flex-col">
                <div className="flex flex-col items-center border-b border-[var(--line)] px-5 pt-3 pb-3.5">
                  <span className="mb-2 h-1 w-9 rounded-full bg-[var(--line)]" aria-hidden="true" />
                  <div className="flex w-full items-center justify-between">
                    <h2 id="mobile-filter-title" className="text-base font-semibold">
                      Filter formasi
                    </h2>
                    <button
                      type="button"
                      onClick={() => sheetRef.current?.close()}
                      className="btn-primary min-h-[40px] px-4 py-1.5 text-sm"
                    >
                      Lihat {filtered.length} hasil
                    </button>
                  </div>
                </div>
                <div className="overflow-y-auto p-5">{renderFilterControls("mob")}</div>
              </div>
            </dialog>

            {/* Right column: toolbar + results list */}
            <div className="min-w-0 space-y-5">
              {/* Top results toolbar */}
              <div className="card-elevated p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      <span className="tabular-num">{filtered.length.toLocaleString("id-ID")}</span>{" "}
                      formasi cocok{filterProvinsi ? ` di ${filterProvinsi}` : ""}
                    </p>
                    <p className="truncate text-xs text-[var(--ink-2)]">
                      Sumber:{" "}
                      {meta.dataset_kind === "imported_csv"
                        ? "CSV impor pengguna"
                        : "Pengumuman resmi CPNS 2026"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => sheetRef.current?.showModal()}
                    className="btn-primary min-h-[40px] px-4 text-xs lg:hidden"
                  >
                    Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                  <button
                    type="button"
                    onClick={() => csvInputRef.current?.click()}
                    className="btn-tertiary min-h-[40px] px-3 text-xs sm:text-sm"
                  >
                    Impor CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadCsvTemplate();
                      onNotify("Template CSV diunduh");
                    }}
                    className="btn-tertiary min-h-[40px] px-3 text-xs sm:text-sm"
                  >
                    Template CSV
                  </button>
                  {filtered.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        exportShortlistCsv(filtered.slice(0, 200));
                        onNotify("Daftar formasi (CSV) diunduh");
                      }}
                      className="btn-tertiary min-h-[40px] px-3 text-xs sm:text-sm"
                    >
                      Unduh CSV
                    </button>
                  )}
                  {compareIds.length > 0 && (
                    <button
                      type="button"
                      onClick={onGoCompare}
                      disabled={compareIds.length < 2}
                      className="btn-primary min-h-[40px] px-3.5 text-xs sm:text-sm"
                    >
                      Bandingkan ({compareIds.length}/5)
                    </button>
                  )}
                </div>

                {importMessage && (
                  <p className="rounded-[12px] bg-[var(--sky-100)] px-3.5 py-2 text-xs font-medium text-[var(--primary-deep)]">
                    {importMessage}
                  </p>
                )}

                {/* Single-row scrollable pill tabs (modern-web-guidance/tabs) */}
                <div role="tablist" aria-label="Urutkan hasil formasi" className="tab-rail">
                  {(
                    [
                      ["strategis", "Strategis"],
                      ["peluang", "Peluang tertinggi"],
                      ["rasio", "Rasio terendah"],
                      ["kuota", "Kuota terbanyak"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={tab === key}
                      onClick={() => {
                        setTab(key);
                        setPage(1);
                      }}
                      className="tab-pill"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Skeleton loading state (DESIGN.md Section 5 & R-27) */}
              {isComputing && (
                <div role="status" aria-live="polite" className="space-y-4">
                  <span className="visually-hidden">Menghitung perkiraan peluang lolos...</span>
                  {[1, 2, 3].map((k) => (
                    <div key={k} className="card-elevated p-6 space-y-3">
                      <div className="skeleton-block h-5 w-2/3" />
                      <div className="skeleton-block h-4 w-1/2" />
                      <div className="skeleton-block h-3 w-full" />
                    </div>
                  ))}
                </div>
              )}

              {/* Empty state */}
              {!isComputing && filtered.length === 0 && (
                <div className="card-elevated p-8 text-center">
                  <h3 className="text-lg font-semibold">Belum ada formasi yang cocok</h3>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--ink-2)]">
                    Coba longgarkan filter lokasi, jurusan, atau syarat tambahan untuk melihat opsi
                    formasi lain yang tersedia.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button type="button" onClick={resetAllFilters} className="btn-primary">
                      Reset semua filter
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowIneligible(true)}
                      className="btn-tertiary"
                    >
                      Tampilkan yang tidak lolos syarat
                    </button>
                  </div>
                </div>
              )}

              {/* Formation cards */}
              {!isComputing && filtered.length > 0 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--ink-2)]">
                    <span>
                      Menampilkan{" "}
                      <strong className="tabular-num text-[var(--ink)]">
                        {(safePage - 1) * PAGE_SIZE + 1} sampai{" "}
                        {Math.min(safePage * PAGE_SIZE, filtered.length)}
                      </strong>{" "}
                      dari{" "}
                      <strong className="tabular-num text-[var(--ink)]">
                        {filtered.length.toLocaleString("id-ID")}
                      </strong>{" "}
                      formasi
                    </span>
                    {totalPages > 1 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          className="btn-tertiary min-h-[36px] px-3 py-1 text-xs"
                        >
                          Sebelumnya
                        </button>
                        <span className="tabular-num font-semibold text-[var(--ink)]">
                          Hal {safePage}/{totalPages}
                        </span>
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                          className="btn-tertiary min-h-[36px] px-3 py-1 text-xs"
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
                    const isCompared = compareIds.includes(idx.id);

                    return (
                      <article key={idx.id} className="card-interactive p-4 sm:p-6">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <StatusBadge label={prob.label} />
                              {item.filter.status === "PERLU_DICEK" && (
                                <StatusBadge label="Perlu dicek" />
                              )}
                              <span className="rounded-full bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--ink-2)]">
                                {idx.jenjang.join("/")} · {idx.jenis_formasi.replace(/_/g, " ")}
                              </span>
                            </div>

                            <h3 className="mt-2.5 text-base font-semibold leading-snug sm:text-xl">
                              {formatIndonesianLabel(idx.jabatan)}
                            </h3>
                            <p className="mt-1 text-xs text-[var(--ink-2)] sm:text-sm">
                              {idx.instansi} · {idx.lokasi_provinsi}
                            </p>
                            <p className="mt-1 text-xs text-[var(--muted)]">
                              Prodi:{" "}
                              {det.prodi_mentah
                                .slice(0, 4)
                                .map((p) => formatIndonesianLabel(p))
                                .join(", ")}
                              {det.prodi_mentah.length > 4
                                ? ` (+${det.prodi_mentah.length - 4} lainnya)`
                                : ""}
                            </p>
                          </div>

                          <div className="flex items-baseline justify-between gap-2 rounded-[14px] bg-[var(--surface)] px-3.5 py-2.5 sm:block sm:bg-transparent sm:p-0 sm:text-right">
                            <div>
                              <span className="block text-[11px] text-[var(--ink-2)] sm:text-xs">
                                Perkiraan peluang lolos
                              </span>
                              <span className="tabular-num text-lg font-bold text-[var(--ink)] sm:text-2xl">
                                {formatPct(prob.p10)} sampai {formatPct(prob.p90)}
                              </span>
                            </div>
                            <span className="shrink-0 text-xs text-[var(--ink-2)] sm:block">
                              Median{" "}
                              <strong className="tabular-num text-[var(--ink)]">
                                {formatPct(prob.p50)}
                              </strong>
                            </span>
                          </div>
                        </div>

                        {/* Meter peluang */}
                        <div className="mt-3.5">
                          <OpportunityMeter p10={prob.p10} p50={prob.p50} p90={prob.p90} />
                        </div>

                        {/* Key numbers row */}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-2)]">
                          <div className="flex flex-wrap gap-x-3.5 gap-y-1">
                            <span>
                              Kuota <strong className="tabular-num text-[var(--ink)]">{idx.kuota}</strong>
                            </span>
                            <span>
                              Rasio{" "}
                              <strong className="tabular-num text-[var(--ink)]">
                                {prob.rasioSekarang
                                  ? `${prob.rasioSekarang.toFixed(1)} : 1`
                                  : "Perkiraan awal"}
                              </strong>
                            </span>
                            <span>
                              Tutup{" "}
                              <strong className="tabular-num text-[var(--ink)]">
                                {idx.tenggat_tutup}
                              </strong>
                            </span>
                          </div>
                          <ConfidenceDots level={prob.keyakinan} />
                        </div>

                        {item.filter.status === "TIDAK_LOLOS" && (
                          <p className="mt-3 rounded-[12px] bg-[var(--st-err-bg)] px-3 py-2 text-xs font-medium text-[var(--st-err-ink)]">
                            Tidak memenuhi filter: {item.filter.alasanGagal.join(" ")}
                          </p>
                        )}

                        {/* Actions row */}
                        <div className="mt-4 flex flex-col gap-3 border-t border-[var(--line)] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                          <div className="grid grid-cols-2 gap-2 sm:flex">
                            <button
                              type="button"
                              onClick={() => onOpenDetail(item)}
                              className="btn-tertiary min-h-[42px] w-full sm:w-auto"
                            >
                              Lihat alasan
                            </button>
                            <button
                              type="button"
                              aria-pressed={isCompared}
                              disabled={!isCompared && compareIds.length >= 5}
                              onClick={() => onToggleCompare(idx.id)}
                              className={
                                isCompared
                                  ? "btn-primary min-h-[42px] w-full text-sm sm:w-auto"
                                  : "btn-tertiary min-h-[42px] w-full sm:w-auto"
                              }
                            >
                              {isCompared ? "Dipilih ✓" : "Bandingkan"}
                            </button>
                          </div>

                          <div className="flex justify-center sm:justify-end text-xs font-semibold">
                            <a
                              href={det.url_sscasn}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[36px] items-center text-[var(--primary-deep)] underline"
                            >
                              Buka di SSCASN
                            </a>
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
                          document.getElementById("jelajah")?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        className="btn-tertiary"
                      >
                        Sebelumnya
                      </button>
                      <span className="tabular-num text-sm font-semibold">
                        {safePage} / {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => {
                          setPage((p) => Math.min(totalPages, p + 1));
                          document.getElementById("jelajah")?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        className="btn-tertiary"
                      >
                        Berikutnya
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Cara kerjanya */}
      <section id="cara-kerja" aria-labelledby="how-heading" className="bg-[var(--surface)] py-12 sm:py-24">
        <div className="container-max">
          <div className="mx-auto max-w-xl text-center">
            <h2 id="how-heading" className="text-3xl font-semibold tracking-tight sm:text-[40px] sm:leading-[44px]">
              Cara kerjanya
            </h2>
            <p className="mt-3 text-sm text-[var(--ink-2)] sm:text-base">
              Tiga langkah ringkas untuk mempersempit ribuan formasi menjadi pilihan yang masuk akal.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            <article className="card-elevated p-6 sm:p-7">
              <span
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--primary)] text-sm font-bold text-white"
                aria-hidden="true"
              >
                1
              </span>
              <h3 className="mt-4 text-xl font-semibold">Saring syarat dan wilayah</h3>
              <p className="mt-2 text-sm text-[var(--ink-2)]">
                Pilih provinsi dari 38 wilayah, ketik jurusan, lalu tambahkan filter IPK, usia, atau
                domisili. Formasi yang tidak sesuai syarat langsung dipisahkan.
              </p>
            </article>

            <article className="card-highlight p-6 sm:p-7">
              <span
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-sm font-bold text-[#154CD6]"
                aria-hidden="true"
              >
                2
              </span>
              <h3 className="mt-4 text-xl font-semibold text-white">Baca rentang peluang lolos</h3>
              <p className="mt-2 text-sm text-white/95">
                Simulasi Monte Carlo menghitung peluang melewati administrasi, ambang batas SKD,
                peringkat ke SKB, hingga tahap akhir dalam rentang persentil 10 sampai 90.
              </p>
            </article>

            <article className="card-elevated p-6 sm:p-7">
              <span
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--primary)] text-sm font-bold text-white"
                aria-hidden="true"
              >
                3
              </span>
              <h3 className="mt-4 text-xl font-semibold">Bandingkan dan ekspor shortlist</h3>
              <p className="mt-2 text-sm text-[var(--ink-2)]">
                Pilih 2 sampai 5 formasi terbaik untuk dibandingkan berdampingan, uji skenario skor
                SKD, lalu unduh daftar CSV atau pengingat kalender (.ics) sebelum mendaftar di SSCASN.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Section 4: Tanya jawab */}
      <section id="tanya-jawab" aria-labelledby="faq-heading" className="py-12 sm:py-24">
        <div className="container-max">
          <div className="mx-auto max-w-xl text-center">
            <h2 id="faq-heading" className="text-3xl font-semibold tracking-tight sm:text-[40px] sm:leading-[44px]">
              Tanya jawab
            </h2>
            <p className="mt-3 text-sm text-[var(--ink-2)] sm:text-base">
              Hal yang paling sering ditanyakan soal data, perhitungan peluang, dan privasi.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-2xl space-y-3">
            {FAQ_ITEMS.map((faq) => (
              <details
                key={faq.q}
                className="rounded-[16px] border border-[var(--line)] bg-[var(--white)] p-5 shadow-xs"
              >
                <summary className="text-base font-semibold">{faq.q}</summary>
                <p className="mt-3 text-sm text-[var(--ink-2)]">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
