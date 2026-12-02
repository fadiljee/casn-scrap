import {
  exportDeadlinesIcs,
  exportShortlistCsv,
  formatIndonesianLabel,
  formatPct,
} from "../engine/export";
import type { EvaluatedFormasi } from "../engine/types";
import { StatusBadge } from "./OpportunityMeter";

interface CompareViewProps {
  items: EvaluatedFormasi[];
  onRemove: (id: string) => void;
  onBackToResults: () => void;
  onNotify: (msg: string) => void;
}

function hasDifference(values: string[]): boolean {
  return new Set(values).size > 1;
}

function FilterStatusPill({ status }: { status: EvaluatedFormasi["filter"]["status"] }) {
  const cfg =
    status === "LOLOS"
      ? { label: "Memenuhi syarat", cls: "bg-[var(--st-ok-bg)] text-[var(--st-ok-ink)]" }
      : status === "PERLU_DICEK"
        ? { label: "Perlu dicek", cls: "bg-[var(--st-warn-bg)] text-[var(--st-warn-ink)]" }
        : { label: "Tidak lolos", cls: "bg-[var(--st-err-bg)] text-[var(--st-err-ink)]" };

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

function formatGaji(min: number | null, max: number | null): string {
  if (min == null && max == null) return "Belum dicantumkan";
  if (min != null && max != null) return `Rp ${min.toFixed(1)} - ${max.toFixed(1)} jt/bln`;
  return `Rp ${(min ?? max)!.toFixed(1)} jt/bln`;
}

function formatJenisFormasi(jenis: string): string {
  return jenis
    .split("_")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

export function CompareView({
  items,
  onRemove,
  onBackToResults,
  onNotify,
}: CompareViewProps) {
  const rows =
    items.length >= 2
      ? [
          {
            label: "Status syarat",
            values: items.map((it) => it.filter.status),
            render: (it: EvaluatedFormasi) => (
              <div className="space-y-1.5">
                <FilterStatusPill status={it.filter.status} />
                <div className="text-xs text-[var(--ink-2)]">
                  Jenis: {formatJenisFormasi(it.formasi.index.jenis_formasi)}
                </div>
              </div>
            ),
          },
          {
            label: "Perkiraan peluang lolos",
            values: items.map((it) => `${formatPct(it.probability.p10)}-${formatPct(it.probability.p90)}`),
            render: (it: EvaluatedFormasi) => (
              <div className="space-y-1.5">
                <div className="tabular-num text-sm font-bold text-[var(--ink)]">
                  {formatPct(it.probability.p10)} sampai {formatPct(it.probability.p90)}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-2)]">
                  <span className="tabular-num">Median {formatPct(it.probability.p50)}</span>
                  <StatusBadge label={it.probability.label} />
                </div>
              </div>
            ),
          },
          {
            label: "Kuota & perkiraan rasio",
            values: items.map((it) => `${it.formasi.index.kuota}-${it.formasi.index.submit ?? "na"}`),
            render: (it: EvaluatedFormasi) => (
              <div className="space-y-1 tabular-num">
                <div className="text-sm font-semibold text-[var(--ink)]">
                  {it.formasi.index.kuota} kursi
                </div>
                <div className="text-xs text-[var(--ink-2)]">
                  {it.probability.rasioSekarang
                    ? `Rasio ${it.probability.rasioSekarang.toFixed(1)} : 1`
                    : "Pelamar belum dirilis BKN"}
                </div>
              </div>
            ),
          },
          {
            label: "Perkiraan gaji",
            values: items.map((it) =>
              formatGaji(it.formasi.index.gaji_min_juta, it.formasi.index.gaji_max_juta),
            ),
            render: (it: EvaluatedFormasi) => {
              const text = formatGaji(it.formasi.index.gaji_min_juta, it.formasi.index.gaji_max_juta);
              const hasGaji =
                it.formasi.index.gaji_min_juta != null || it.formasi.index.gaji_max_juta != null;
              return (
                <span
                  className={`tabular-num text-sm ${hasGaji ? "font-semibold text-[var(--ink)]" : "text-[var(--ink-2)]"}`}
                >
                  {text}
                </span>
              );
            },
          },
          {
            label: "Penempatan",
            values: items.map((it) => `${it.formasi.index.lokasi_provinsi} ${it.formasi.index.lokasi_detail}`),
            render: (it: EvaluatedFormasi) => {
              const prov = it.formasi.index.lokasi_provinsi;
              const detail = formatIndonesianLabel(it.formasi.index.lokasi_detail);
              const showDetail =
                detail &&
                detail.toLowerCase() !== prov.toLowerCase() &&
                detail.toLowerCase() !== it.formasi.index.instansi.toLowerCase();
              return (
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-[var(--ink)]">{prov}</div>
                  {showDetail && (
                    <div className="text-xs leading-relaxed text-[var(--ink-2)]">{detail}</div>
                  )}
                </div>
              );
            },
          },
          {
            label: "Jenjang & prodi",
            values: items.map(
              (it) => `${it.formasi.index.jenjang.join("/")} ${it.formasi.detail.prodi_mentah.join(", ")}`,
            ),
            render: (it: EvaluatedFormasi) => {
              const prodiList = it.formasi.detail.prodi_mentah
                .slice(0, 4)
                .map((p) => formatIndonesianLabel(p));
              const extraCount = Math.max(0, it.formasi.detail.prodi_mentah.length - 4);
              return (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-1">
                    {it.formasi.index.jenjang.map((j) => (
                      <span
                        key={j}
                        className="inline-flex rounded-full bg-[var(--surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink)] ring-1 ring-inset ring-[var(--line)]"
                      >
                        {j}
                      </span>
                    ))}
                  </div>
                  <div className="text-xs leading-relaxed text-[var(--ink-2)]">
                    {prodiList.join(", ")}
                    {extraCount > 0 ? ` (+${extraCount} lainnya)` : ""}
                  </div>
                </div>
              );
            },
          },
          {
            label: "Tenggat pendaftaran",
            values: items.map((it) => it.formasi.index.tenggat_tutup),
            render: (it: EvaluatedFormasi) => (
              <span className="tabular-num text-sm font-semibold text-[var(--ink)]">
                {it.formasi.index.tenggat_tutup}
              </span>
            ),
          },
          {
            label: "Tautan resmi",
            values: items.map((it) => it.formasi.detail.url_sscasn),
            render: (it: EvaluatedFormasi) => (
              <a
                href={it.formasi.detail.url_sscasn}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--white)] px-3 py-1.5 text-xs font-semibold text-[var(--primary-deep)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--sky-100)]"
              >
                Buka SSCASN
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M7 17 17 7M7 7h10v10" />
                </svg>
              </a>
            ),
          },
        ]
      : [];

  return (
    <section aria-labelledby="compare-heading" className="container-max pt-24 pb-12 space-y-6 sm:pt-28">
      <div className="card-elevated p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 id="compare-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Bandingkan formasi pilihanmu ({items.length}/5)
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--ink-2)]">
              Baris yang berbeda antar formasi ditandai biru lembut. Pilihan formasi di SSCASN tidak
              bisa diubah setelah tahap Resume, pastikan syaratnya di pengumuman resmi.
            </p>
          </div>

          <div className="no-print flex flex-wrap gap-2">
            <button type="button" onClick={onBackToResults} className="btn-tertiary">
              Kembali jelajah
            </button>
            {items.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    exportShortlistCsv(items);
                    onNotify("Daftar perbandingan (CSV) diunduh");
                  }}
                  className="btn-tertiary"
                >
                  Unduh daftar (CSV)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportDeadlinesIcs(items);
                    onNotify("Pengingat kalender (.ics) diunduh");
                  }}
                  className="btn-tertiary"
                >
                  Pengingat (.ics)
                </button>
                <button type="button" onClick={() => window.print()} className="btn-primary">
                  Cetak / PDF
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {items.length < 2 ? (
        <div className="card-elevated p-8 text-center">
          <h2 className="text-lg font-semibold">Pilih minimal 2 formasi untuk dibandingkan</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--ink-2)]">
            Saat ini baru {items.length} formasi dipilih. Kembali ke daftar formasi lalu klik tombol
            "Bandingkan" pada 2 sampai 5 formasi yang kamu incar.
          </p>
          <button type="button" onClick={onBackToResults} className="btn-primary mt-5">
            Jelajahi formasi
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap gap-2 sm:hidden" aria-label="Formasi yang dibandingkan">
            {items.map((it) => {
              const title = formatIndonesianLabel(it.formasi.index.jabatan);
              return (
                <div
                  key={it.formasi.index.id}
                  className="inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--white)] py-1.5 pl-3.5 pr-1.5 text-xs font-medium text-[var(--ink)] shadow-xs"
                >
                  <span className="truncate">{title}</span>
                  <button
                    type="button"
                    onClick={() => onRemove(it.formasi.index.id)}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--ink-2)] hover:bg-[var(--st-err-bg)] hover:text-[var(--st-err-ink)]"
                    aria-label={`Hapus ${title} dari perbandingan`}
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              );
            })}
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="compare-table-caption"
            className="table-wrapper"
          >
            <table className="compare-table">
              <caption id="compare-table-caption" className="visually-hidden">
                Tabel perbandingan formasi CPNS terpilih
              </caption>
              <thead>
                <tr>
                  <th scope="col">Aspek</th>
                  {items.map((it) => (
                    <th key={it.formasi.index.id} scope="col">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="font-semibold leading-snug">
                            {formatIndonesianLabel(it.formasi.index.jabatan)}
                          </div>
                          <div className="mt-1 text-xs font-normal leading-snug text-[var(--ink-2)]">
                            {it.formasi.index.instansi}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemove(it.formasi.index.id)}
                          className="no-print inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--white)] text-[var(--ink-2)] transition-colors hover:border-[var(--st-err-ink)] hover:bg-[var(--st-err-bg)] hover:text-[var(--st-err-ink)]"
                          aria-label={`Hapus ${formatIndonesianLabel(it.formasi.index.jabatan)} dari perbandingan`}
                          title="Hapus dari perbandingan"
                        >
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M18 6 6 18M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const diff = hasDifference(row.values);
                  return (
                    <tr key={row.label} className={diff ? "row-diff" : undefined}>
                      <th scope="row">{row.label}</th>
                      {items.map((it) => (
                        <td
                          key={it.formasi.index.id}
                          data-col={formatIndonesianLabel(it.formasi.index.jabatan)}
                        >
                          {row.render(it)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
