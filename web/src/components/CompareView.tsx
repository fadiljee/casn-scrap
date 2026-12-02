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
            values: items.map((it) => it.filter.status.replace("_", " ")),
            render: (it: EvaluatedFormasi) => <strong>{it.filter.status.replace("_", " ")}</strong>,
          },
          {
            label: "Perkiraan peluang lolos",
            values: items.map((it) => `${formatPct(it.probability.p10)}-${formatPct(it.probability.p90)}`),
            render: (it: EvaluatedFormasi) => (
              <div className="space-y-1">
                <div className="tabular-num font-bold">
                  {formatPct(it.probability.p10)} sampai {formatPct(it.probability.p90)}
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--ink-2)]">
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
              <span className="tabular-num">
                Kuota <strong>{it.formasi.index.kuota}</strong> ·{" "}
                {it.probability.rasioSekarang
                  ? `Rasio ${it.probability.rasioSekarang.toFixed(1)} : 1`
                  : "Pelamar belum dirilis BKN"}
              </span>
            ),
          },
          {
            label: "Penempatan",
            values: items.map((it) => `${it.formasi.index.lokasi_provinsi} ${it.formasi.index.lokasi_detail}`),
            render: (it: EvaluatedFormasi) => (
              <span>
                {it.formasi.index.lokasi_provinsi} ({it.formasi.index.lokasi_detail})
              </span>
            ),
          },
          {
            label: "Jenjang & prodi",
            values: items.map((it) => it.formasi.detail.prodi_mentah.join(", ")),
            render: (it: EvaluatedFormasi) => (
              <span className="text-sm">
                <strong>{it.formasi.index.jenjang.join("/")}</strong> ·{" "}
                {it.formasi.detail.prodi_mentah.slice(0, 4).join(", ")}
              </span>
            ),
          },
          {
            label: "Tenggat pendaftaran",
            values: items.map((it) => it.formasi.index.tenggat_tutup),
            render: (it: EvaluatedFormasi) => (
              <span className="tabular-num font-medium">{it.formasi.index.tenggat_tutup}</span>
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
                className="text-sm font-semibold text-[var(--primary-deep)] underline"
              >
                Portal SSCASN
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
                  <th key={it.formasi.index.id} scope="col" className="min-w-[200px]">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="font-semibold leading-snug">
                          {formatIndonesianLabel(it.formasi.index.jabatan)}
                        </div>
                        <div className="mt-1 text-xs font-normal text-[var(--ink-2)]">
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
                      <td key={it.formasi.index.id} data-col={it.formasi.index.jabatan}>
                        {row.render(it)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
