import { exportDeadlinesIcs, exportShortlistCsv, formatPct } from "../engine/export";
import type { EvaluatedFormasi } from "../engine/types";

interface CompareViewProps {
  items: EvaluatedFormasi[];
  onRemove: (id: string) => void;
  onBackToResults: () => void;
}

export function CompareView({ items, onRemove, onBackToResults }: CompareViewProps) {
  return (
    <section aria-labelledby="compare-heading" className="space-y-5">
      <div className="dossier-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 id="compare-heading" className="text-xl font-bold tracking-tight sm:text-2xl">
              Perbandingan Formasi ({items.length}/5)
            </h1>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Bandingkan 2 sampai 5 formasi berdampingan sebelum mengunci satu pilihan di SSCASN.
            </p>
          </div>

          <div className="no-print flex flex-wrap gap-2">
            <button type="button" onClick={onBackToResults} className="btn-secondary text-sm">
              Kembali ke hasil
            </button>
            {items.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => exportShortlistCsv(items)}
                  className="btn-secondary text-sm"
                >
                  Ekspor CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportDeadlinesIcs(items)}
                  className="btn-secondary text-sm"
                >
                  Pengingat (.ics)
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-primary text-sm"
                >
                  Cetak / Simpan PDF
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {items.length < 2 ? (
        <div className="surface-card p-6 text-center">
          <h2 className="text-lg font-bold">Pilih minimal 2 formasi untuk dibandingkan</h2>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Saat ini baru {items.length} formasi dipilih. Kembali ke daftar hasil dan klik tombol
            "Bandingkan" pada 2 sampai 5 formasi.
          </p>
          <button type="button" onClick={onBackToResults} className="btn-primary mt-4">
            Pilih formasi di daftar hasil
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
                  <th key={it.formasi.index.id} scope="col">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold">{it.formasi.index.jabatan}</div>
                        <div className="text-xs font-normal text-[var(--ink-muted)]">
                          {it.formasi.index.instansi}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(it.formasi.index.id)}
                        className="no-print min-h-[36px] min-w-[36px] rounded border border-[var(--border)] px-2 text-xs font-semibold"
                        aria-label={`Hapus ${it.formasi.index.jabatan} dari perbandingan`}
                      >
                        ×
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Status syarat</th>
                {items.map((it) => (
                  <td key={it.formasi.index.id} data-col={it.formasi.index.jabatan}>
                    <strong>{it.filter.status.replace("_", " ")}</strong>
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Rentang peluang (P10 - P90)</th>
                {items.map((it) => (
                  <td key={it.formasi.index.id} data-col={it.formasi.index.jabatan} className="mono-num font-bold">
                    {formatPct(it.probability.p10)} - {formatPct(it.probability.p90)} (Median{" "}
                    {formatPct(it.probability.p50)}, {it.probability.label})
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Skor preferensi & strategis</th>
                {items.map((it) => (
                  <td key={it.formasi.index.id} data-col={it.formasi.index.jabatan} className="mono-num">
                    Cocok {it.preferensiScore}/100 | Strategis {it.strategisScore}/100
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Kuota & pelamar submit</th>
                {items.map((it) => (
                  <td key={it.formasi.index.id} data-col={it.formasi.index.jabatan} className="mono-num">
                    Kuota {it.formasi.index.kuota} | Submit{" "}
                    {it.formasi.index.submit ?? it.formasi.index.pelamar ?? "Belum ada"} (
                    {it.probability.rasioSekarang
                      ? `${it.probability.rasioSekarang.toFixed(1)}:1`
                      : "-"}
                    )
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Penempatan</th>
                {items.map((it) => (
                  <td key={it.formasi.index.id} data-col={it.formasi.index.jabatan}>
                    {it.formasi.index.lokasi_detail} ({it.formasi.index.lokasi_provinsi})
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Rentang penghasilan</th>
                {items.map((it) => (
                  <td key={it.formasi.index.id} data-col={it.formasi.index.jabatan} className="mono-num">
                    {it.formasi.index.gaji_min_juta && it.formasi.index.gaji_max_juta
                      ? `Rp${it.formasi.index.gaji_min_juta} - ${it.formasi.index.gaji_max_juta} jt`
                      : "Tidak tercantum"}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Tenggat tutup</th>
                {items.map((it) => (
                  <td key={it.formasi.index.id} data-col={it.formasi.index.jabatan} className="mono-num">
                    {it.formasi.index.tenggat_tutup}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Syarat khusus</th>
                {items.map((it) => (
                  <td key={it.formasi.index.id} data-col={it.formasi.index.jabatan}>
                    {it.formasi.detail.syarat_khusus_text || "Tidak ada catatan khusus."}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Tautan resmi</th>
                {items.map((it) => (
                  <td key={it.formasi.index.id} data-col={it.formasi.index.jabatan}>
                    <div className="flex flex-col gap-1">
                      <a
                        href={it.formasi.detail.url_sscasn}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[var(--accent)] underline"
                      >
                        Portal SSCASN
                      </a>
                      {it.formasi.detail.url_pengumuman && (
                        <a
                          href={it.formasi.detail.url_pengumuman}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[var(--accent)] underline"
                        >
                          Pengumuman instansi
                        </a>
                      )}
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
