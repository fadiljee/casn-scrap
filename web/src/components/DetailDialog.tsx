import { useEffect, useRef, useState } from "react";
import type { HistoryPoint } from "../data/loader";
import { exportDeadlinesIcs, formatPct } from "../engine/export";
import type { EvaluatedFormasi, ProbabilityResult } from "../engine/types";

interface DetailDialogProps {
  item: EvaluatedFormasi | null;
  history: HistoryPoint[];
  initialSkdTotal: number;
  onRequestWhatIf: (item: EvaluatedFormasi, nextSkdTotal: number) => Promise<ProbabilityResult>;
  onClose: () => void;
}

export function DetailDialog({
  item,
  history,
  initialSkdTotal,
  onRequestWhatIf,
  onClose,
}: DetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [sliderSkd, setSliderSkd] = useState(initialSkdTotal);
  const [whatIfProb, setWhatIfProb] = useState<ProbabilityResult | null>(null);
  const [loadingWhatIf, setLoadingWhatIf] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (item) {
      setSliderSkd(initialSkdTotal);
      setWhatIfProb(null);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [item, initialSkdTotal]);

  // Light-dismiss fallback when <dialog closedby="any"> is unsupported (modern-web-guidance/dialog).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const handleSliderChange = async (val: number) => {
    setSliderSkd(val);
    if (!item) return;
    setLoadingWhatIf(true);
    try {
      const next = await onRequestWhatIf(item, val);
      setWhatIfProb(next);
    } finally {
      setLoadingWhatIf(false);
    }
  };

  const activeProb = whatIfProb ?? item?.probability ?? null;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby="detail-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
    >
      {item && activeProb && (
        <div className="flex max-h-[86dvh] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] p-5">
            <div>
              <h1 id="detail-dialog-title" className="text-lg font-bold sm:text-xl">
                {item.formasi.index.jabatan}
              </h1>
              <p className="mt-0.5 text-sm text-[var(--ink-muted)]">
                {item.formasi.index.instansi} | {item.formasi.index.unit_kerja}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="btn-secondary shrink-0 text-sm"
              aria-label="Tutup detail formasi"
            >
              Tutup
            </button>
          </div>

          <div className="space-y-6 overflow-y-auto p-5">
            {/* Hard Filter Checks */}
            <section aria-labelledby="sec-syarat">
              <h2 id="sec-syarat" className="text-base font-bold">
                Pemeriksaan Syarat vs Profil Kamu
              </h2>
              <ul className="mt-2 divide-y divide-[var(--border)] rounded-[var(--radius-control)] border border-[var(--border)]">
                {item.filter.checks.map((chk) => (
                  <li key={chk.kriteria} className="flex items-start gap-3 p-3 text-sm">
                    <span
                      className="mono-num mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-xs font-bold"
                      style={{
                        background:
                          chk.status === "pass"
                            ? "var(--ok-bg)"
                            : chk.status === "check"
                              ? "var(--warn-bg)"
                              : "var(--danger-bg)",
                        color:
                          chk.status === "pass"
                            ? "var(--ok-ink)"
                            : chk.status === "check"
                              ? "var(--warn-ink)"
                              : "var(--danger-ink)",
                      }}
                      aria-label={
                        chk.status === "pass"
                          ? "Memenuhi"
                          : chk.status === "check"
                            ? "Perlu dicek"
                            : "Tidak memenuhi"
                      }
                    >
                      {chk.status === "pass" ? "✓" : chk.status === "check" ? "?" : "✗"}
                    </span>
                    <div>
                      <p className="font-semibold">{chk.kriteria}</p>
                      <p className="text-[var(--ink-muted)]">{chk.pesan}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {/* What-if SKD Scenario Slider (PRD F7) */}
            <section
              aria-labelledby="sec-whatif"
              className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-alt)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="sec-whatif" className="text-base font-bold">
                  Skenario "Bagaimana kalau..." Skor SKD
                </h2>
                <span className="mono-num text-sm font-bold">
                  Skor SKD: {sliderSkd} / 550
                </span>
              </div>
              <label htmlFor="whatif-slider" className="mt-1 block text-xs text-[var(--ink-muted)]">
                Geser untuk melihat perubahan rentang peluang lolos jika skor tryout SKD naik atau turun.
              </label>
              <input
                id="whatif-slider"
                type="range"
                min={250}
                max={520}
                step={5}
                value={sliderSkd}
                onChange={(e) => handleSliderChange(Number(e.target.value))}
                className="mt-2 w-full accent-[var(--accent)]"
              />
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span>
                  Rentang peluang:{" "}
                  <strong className="mono-num text-base">
                    {loadingWhatIf
                      ? "Menghitung..."
                      : `${formatPct(activeProb.p10)} sampai ${formatPct(activeProb.p90)}`}
                  </strong>
                </span>
                <span>
                  Median: <strong className="mono-num">{formatPct(activeProb.p50)}</strong> (
                  {activeProb.label})
                </span>
              </div>
            </section>

            {/* 4-Stage Breakdown */}
            <section aria-labelledby="sec-tahap">
              <h2 id="sec-tahap" className="text-base font-bold">
                Rincian Peluang per Tahap Seleksi
              </h2>
              <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    title: "1. Seleksi Administrasi (P_adm)",
                    val: formatPct(activeProb.tahap.pAdm),
                    note: "Memperhitungkan risiko administrasi berkas.",
                  },
                  {
                    title: "2. Passing Grade SKD (P_pg)",
                    val: formatPct(activeProb.tahap.pPg),
                    note: "Peluang melewati ambang batas komponen TWK/TIU/TKP.",
                  },
                  {
                    title: "3. Peringkat SKD ke SKB (P_rank)",
                    val: formatPct(activeProb.tahap.pRank),
                    note: `Masuk ${activeProb.tahap.batasLolosSkb} terbaik dari estimasi ${activeProb.tahap.pesertaSkd} peserta SKD.`,
                  },
                  {
                    title: "4. Tahap SKB & Akhir (P_akhir|SKB)",
                    val: formatPct(activeProb.tahap.pSkb),
                    note: item.formasi.detail.skb_tes_khusus
                      ? "Peringatan: formasi ini memiliki tes khusus SKB, model tahap ini kasar."
                      : "Baseline 1/m disesuaikan keyakinan persiapan SKB.",
                  },
                ].map((stage) => (
                  <div
                    key={stage.title}
                    className="rounded-[var(--radius-control)] border border-[var(--border)] p-3"
                  >
                    <p className="text-xs font-semibold text-[var(--ink-muted)]">{stage.title}</p>
                    <p className="mono-num mt-1 text-lg font-bold">{stage.val}</p>
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{stage.note}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Applicant Trend Snapshot */}
            <section aria-labelledby="sec-tren">
              <h2 id="sec-tren" className="text-base font-bold">
                Riwayat Snapshot Pelamar Submit
              </h2>
              {history.length === 0 ? (
                <p className="mt-1 text-sm text-[var(--ink-muted)]">
                  Belum ada riwayat harian yang tersimpan untuk formasi ini.
                </p>
              ) : (
                <div className="mt-2 rounded-[var(--radius-control)] border border-[var(--border)] p-3">
                  <div className="flex flex-wrap gap-3 text-xs">
                    {history.map((pt) => (
                      <div key={pt.tanggal} className="rounded bg-[var(--surface-alt)] px-2.5 py-1.5">
                        <span className="mono-num font-semibold">{pt.tanggal}</span>:{" "}
                        <span className="mono-num">{pt.submit ?? pt.pelamar ?? "-"}</span> pelamar
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Assumptions & Confidence */}
            <section aria-labelledby="sec-asumsi">
              <h2 id="sec-asumsi" className="text-base font-bold">
                Asumsi Model & Catatan Keyakinan
              </h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--ink-muted)]">
                {activeProb.asumsi.map((a) => (
                  <li key={a}>{a}</li>
                ))}
                {activeProb.keyakinanAlasan.map((k) => (
                  <li key={k} className="font-medium text-[var(--warn-ink)]">
                    {k}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] p-4">
            <div className="flex flex-wrap gap-2">
              <a
                href={item.formasi.detail.url_sscasn}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary text-sm"
              >
                Buka halaman SSCASN
              </a>
              {item.formasi.detail.url_pengumuman && (
                <a
                  href={item.formasi.detail.url_pengumuman}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary text-sm"
                >
                  Pengumuman instansi
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => exportDeadlinesIcs([item])}
              className="btn-secondary text-sm"
            >
              Tambah pengingat (.ics)
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
