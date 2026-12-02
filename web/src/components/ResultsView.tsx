import { useMemo, useRef, useState } from "react";
import { INDONESIA_PROVINCES } from "../data/provinces";
import { exportDeadlinesIcs, exportShortlistCsv, formatPct } from "../engine/export";
import type { DatasetMeta, EvaluatedFormasi, JenisFormasi } from "../engine/types";

interface ResultsViewProps {
  results: EvaluatedFormasi[];
  meta: DatasetMeta;
  isComputing: boolean;
  compareIds: string[];
  onToggleCompare: (id: string) => void;
  onOpenDetail: (item: EvaluatedFormasi) => void;
  onGoCompare: () => void;
  onEditProfile: () => void;
  onImportCsvFile: (file: File) => void;
  importMessage: string | null;
}

type SortTab = "strategis" | "cocok" | "peluang";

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

function formatKeyakinan(level: "hijau" | "kuning" | "merah"): { text: string; color: string; bg: string } {
  if (level === "hijau") return { text: "Keyakinan: Tinggi", color: "var(--ok-ink)", bg: "var(--ok-bg)" };
  if (level === "kuning") return { text: "Keyakinan: Sedang", color: "var(--warn-ink)", bg: "var(--warn-bg)" };
  return { text: "Keyakinan: Rendah", color: "var(--danger-ink)", bg: "var(--danger-bg)" };
}

export function ResultsView({
  results,
  meta,
  isComputing,
  compareIds,
  onToggleCompare,
  onOpenDetail,
  onGoCompare,
  onEditProfile,
  onImportCsvFile,
  importMessage,
}: ResultsViewProps) {
  const [tab, setTab] = useState<SortTab>("strategis");
  const [search, setSearch] = useState("");
  const [filterInstansi, setFilterInstansi] = useState("");
  const [filterProvinsi, setFilterProvinsi] = useState("");
  const [filterJenis, setFilterJenis] = useState<"" | JenisFormasi>("");
  const [minKuota, setMinKuota] = useState(1);
  const [showIneligible, setShowIneligible] = useState(false);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const instansiOptions = useMemo(
    () => Array.from(new Set(results.map((r) => r.formasi.index.instansi))).sort(),
    [results]
  );
  const provinsiOptions = useMemo(() => {
    const merged = new Set<string>(INDONESIA_PROVINCES);
    for (const r of results) {
      if (r.formasi.index.lokasi_provinsi && r.formasi.index.lokasi_provinsi !== "Nasional") {
        merged.add(r.formasi.index.lokasi_provinsi);
      }
    }
    return Array.from(merged).sort((a, b) => a.localeCompare(b, "id"));
  }, [results]);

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
          const hay = `${r.formasi.index.jabatan} ${r.formasi.index.instansi} ${r.formasi.index.unit_kerja} ${r.formasi.index.lokasi_detail}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (tab === "strategis") return b.strategisScore - a.strategisScore || b.probability.p50 - a.probability.p50;
        if (tab === "cocok") return b.preferensiScore - a.preferensiScore || b.probability.p50 - a.probability.p50;
        return b.probability.p50 - a.probability.p50 || b.preferensiScore - a.preferensiScore;
      });
  }, [results, showIneligible, filterInstansi, filterProvinsi, filterJenis, minKuota, search, tab]);

  const eligibleCount = useMemo(
    () => results.filter((r) => r.filter.status !== "TIDAK_LOLOS").length,
    [results]
  );

  const isStale = useMemo(() => {
    const ts = new Date(meta.updated_at).getTime();
    if (Number.isNaN(ts)) return false;
    return Date.now() - ts > 24 * 3600 * 1000;
  }, [meta.updated_at]);

  const resetFilters = () => {
    setSearch("");
    setFilterInstansi("");
    setFilterProvinsi("");
    setFilterJenis("");
    setMinKuota(1);
  };

  return (
    <section aria-labelledby="results-heading" className="space-y-5">
      {/* Mandatory disclaimer banner (PRD Section 10) */}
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

      {/* Header & dataset freshness */}
      <div className="dossier-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 id="results-heading" className="text-xl font-bold tracking-tight sm:text-2xl">
              Rekomendasi Formasi ({eligibleCount} memenuhi atau perlu dicek dari {results.length})
            </h1>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Data per{" "}
              <span className="mono-num font-medium">
                {new Date(meta.updated_at).toLocaleString("id-ID", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </span>
              {" | "}
              Sumber:{" "}
              {meta.dataset_kind === "sample_reference"
                ? "Dataset sampel tervalidasi (bukan live API SSCASN)"
                : meta.dataset_kind === "imported_csv"
                  ? "File CSV impor pengguna"
                  : "Scrape publik"}
              {isStale ? " | Peringatan: data lebih dari 24 jam." : ""}
            </p>
            {meta.sumber_catatan && (
              <p className="mt-1 text-xs text-[var(--ink-muted)]">{meta.sumber_catatan}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onEditProfile} className="btn-secondary text-sm">
              Ubah data diri
            </button>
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

        {importMessage && (
          <p className="mt-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm">
            {importMessage}
          </p>
        )}

        {/* Mode tabs */}
        <div role="tablist" aria-label="Urutan rekomendasi" className="mt-5 flex flex-wrap gap-2 border-t border-[var(--border)] pt-4">
          {(
            [
              ["strategis", "Strategis (Cocok + Peluang)"],
              ["cocok", "Paling Cocok (Preferensi)"],
              ["peluang", "Peluang Tertinggi"],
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
                className="min-h-[44px] rounded-[var(--radius-control)] border px-3.5 text-sm font-semibold"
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

        {/* Filters */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="q-search" className="block text-xs font-semibold text-[var(--ink-muted)]">
              Cari jabatan / instansi
            </label>
            <input
              id="q-search"
              type="search"
              className="field-input mt-1"
              placeholder="Contoh: Auditor, BPS..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="q-instansi" className="block text-xs font-semibold text-[var(--ink-muted)]">
              Instansi
            </label>
            <select
              id="q-instansi"
              className="field-input mt-1"
              value={filterInstansi}
              onChange={(e) => setFilterInstansi(e.target.value)}
            >
              <option value="">Semua instansi</option>
              {instansiOptions.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="q-prov" className="block text-xs font-semibold text-[var(--ink-muted)]">
              Provinsi
            </label>
            <select
              id="q-prov"
              className="field-input mt-1"
              value={filterProvinsi}
              onChange={(e) => setFilterProvinsi(e.target.value)}
            >
              <option value="">Semua provinsi</option>
              {provinsiOptions.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="q-jenis" className="block text-xs font-semibold text-[var(--ink-muted)]">
              Jenis formasi
            </label>
            <select
              id="q-jenis"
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

          <div>
            <label htmlFor="q-kuota" className="block text-xs font-semibold text-[var(--ink-muted)]">
              Kuota minimum
            </label>
            <input
              id="q-kuota"
              type="number"
              min={1}
              max={500}
              className="field-input mono-num mt-1"
              value={minKuota}
              onChange={(e) => setMinKuota(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <label className="inline-flex min-h-[44px] items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={showIneligible}
              onChange={(e) => setShowIneligible(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            Tampilkan juga formasi yang tidak lolos hard filter
          </label>

          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={onGoCompare}
              disabled={compareIds.length < 2}
              className="btn-primary text-sm"
            >
              Bandingkan ({compareIds.length}/5 dipilih)
            </button>
          )}
        </div>
      </div>

      {/* Computing state */}
      {isComputing && (
        <div
          role="status"
          aria-live="polite"
          className="surface-card p-6 text-center text-sm text-[var(--ink-muted)]"
        >
          Menjalankan simulasi Monte Carlo (5.000 iterasi per formasi) di Web Worker...
        </div>
      )}

      {/* Empty state (R-27) */}
      {!isComputing && filtered.length === 0 && (
        <div className="surface-card p-6 text-center">
          <h2 className="text-lg font-bold">Belum ada formasi yang cocok dengan filter saat ini</h2>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Coba longgarkan filter instansi/provinsi, tampilkan formasi yang tidak lolos untuk
            melihat alasan kegagalan, atau ubah prodi di data diri.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={resetFilters} className="btn-secondary">
              Reset filter
            </button>
            <button
              type="button"
              onClick={() => setShowIneligible(true)}
              className="btn-primary"
            >
              Tampilkan semua (termasuk tidak lolos)
            </button>
          </div>
        </div>
      )}

      {/* Cards list */}
      {!isComputing && filtered.length > 0 && (
        <div className="space-y-4">
          {filtered.map((item) => {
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
                          ? "LOLOS SYARAT"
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
                      {prob.pakaiAsumsiSkd && (
                        <span className="rounded-[4px] border border-[var(--border)] px-2 py-0.5 text-[var(--ink-muted)]">
                          SKD pakai asumsi
                        </span>
                      )}
                    </div>

                    <h2 className="mt-2 text-lg font-bold">{idx.jabatan}</h2>
                    <p className="text-sm font-medium text-[var(--ink-muted)]">
                      {idx.instansi} | {idx.unit_kerja}
                    </p>
                    <p className="mt-1 text-sm text-[var(--ink-muted)]">
                      Penempatan: {idx.lokasi_detail} ({idx.lokasi_provinsi}) | Tenggat:{" "}
                      <span className="mono-num font-semibold text-[var(--ink)]">
                        {idx.tenggat_tutup}
                      </span>
                    </p>

                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                      <span>
                        Kuota: <strong className="mono-num">{idx.kuota}</strong>
                      </span>
                      <span>
                        Pelamar submit:{" "}
                        <strong className="mono-num">{idx.submit ?? idx.pelamar ?? "Belum tersedia"}</strong>
                      </span>
                      <span>
                        Rasio saat ini:{" "}
                        <strong className="mono-num">
                          {prob.rasioSekarang ? `${prob.rasioSekarang.toFixed(1)}:1` : "Belum tersedia"}
                        </strong>
                      </span>
                      <span>
                        Skor cocok: <strong className="mono-num">{item.preferensiScore}/100</strong>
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
                        Estimasi Peluang (P10 sampai P90)
                      </span>
                      <span className="text-xs font-bold">{prob.label}</span>
                    </div>
                    <p className="mono-num mt-1 text-xl font-bold">
                      {formatPct(prob.p10)} - {formatPct(prob.p90)}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Median: <span className="mono-num font-semibold">{formatPct(prob.p50)}</span> |
                      Skor strategis: <span className="mono-num font-semibold">{item.strategisScore}</span>
                    </p>
                    <ConfidenceBar p10={prob.p10} p50={prob.p50} p90={prob.p90} />

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(item)}
                        className="btn-primary flex-1 text-sm"
                      >
                        Lihat alasan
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
        </div>
      )}
    </section>
  );
}
