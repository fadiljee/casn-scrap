import { useEffect, useRef, useState } from "react";
import type { HistoryPoint } from "../data/loader";
import { exportDeadlinesIcs, formatIndonesianLabel, formatPct } from "../engine/export";
import type { EvaluatedFormasi, ProbabilityResult } from "../engine/types";
import { CapsuleScoreChart } from "./CapsuleScoreChart";
import { ConfidenceDots, OpportunityMeter, StatusBadge } from "./OpportunityMeter";

interface DetailDialogProps {
  item: EvaluatedFormasi | null;
  history: HistoryPoint[];
  initialSkdTotal: number;
  onRequestWhatIf: (item: EvaluatedFormasi, nextSkdTotal: number) => Promise<ProbabilityResult>;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function DetailDialog({
  item,
  history,
  initialSkdTotal,
  onRequestWhatIf,
  onClose,
  onNotify,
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

  // Light-dismiss fallback when <dialog closedby="any"> is unsupported.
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
      className="modal-dialog"
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby="detail-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
    >
      {item && activeProb && (
        <div className="flex max-h-[88dvh] flex-col">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] p-4 sm:p-6">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge label={activeProb.label} />
                {item.filter.status === "PERLU_DICEK" && <StatusBadge label="Perlu dicek" />}
                <ConfidenceDots level={activeProb.keyakinan} />
              </div>
              <h1 id="detail-dialog-title" className="mt-2 text-lg font-semibold tracking-tight sm:text-2xl">
                {formatIndonesianLabel(item.formasi.index.jabatan)}
              </h1>
              <p className="mt-1 text-xs text-[var(--ink-2)] sm:text-sm">
                {item.formasi.index.instansi} · {item.formasi.index.unit_kerja}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <a
                href={item.formasi.detail.url_sscasn}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary hidden text-sm sm:inline-flex"
              >
                Buka di SSCASN
              </a>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="btn-tertiary min-h-[40px] px-3.5 text-xs sm:text-sm"
                aria-label="Tutup detail formasi"
              >
                Tutup
              </button>
            </div>
          </div>

          {/* 2-column body on desktop, probability first on mobile */}
          <div className="overflow-y-auto p-4 sm:p-6">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
              {/* Right on desktop, first on mobile: Peluang lolos */}
              <section aria-labelledby="sec-peluang" className="space-y-4 lg:order-2 lg:col-span-7">
                <div className="panel-inner p-4 sm:p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 id="sec-peluang" className="text-sm font-semibold text-[var(--ink-2)]">
                      Perkiraan peluang lolos
                    </h2>
                    <span className="text-xs text-[var(--ink-2)]">
                      Persentil 10 sampai 90
                    </span>
                  </div>

                  <p className="tabular-num mt-2 text-2xl font-bold tracking-tight sm:text-4xl">
                    {loadingWhatIf
                      ? "Menghitung..."
                      : `${formatPct(activeProb.p10)} sampai ${formatPct(activeProb.p90)}`}
                  </p>
                  <p className="mt-1 text-sm text-[var(--ink-2)]">
                    Nilai tengah (median):{" "}
                    <strong className="tabular-num text-[var(--ink)]">{formatPct(activeProb.p50)}</strong>.
                    Angka ini perkiraan, bukan jaminan.
                  </p>

                  <div className="mt-4">
                    <OpportunityMeter p10={activeProb.p10} p50={activeProb.p50} p90={activeProb.p90} />
                  </div>

                  {activeProb.label === "Sangat rendah" && (
                    <p className="mt-3 rounded-[12px] bg-[var(--st-sangat-bg)] px-3.5 py-2.5 text-xs text-[var(--st-sangat-ink)]">
                      Persaingan di formasi ini ketat untuk skor saat ini. Coba geser slider skor
                      SKD di bawah atau bandingkan dengan formasi lain berkuota lebih longgar.
                    </p>
                  )}

                  {/* Stage breakdown */}
                  <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {[
                      { name: "Administrasi", val: formatPct(activeProb.tahap.pAdm) },
                      { name: "Ambang SKD", val: formatPct(activeProb.tahap.pPg) },
                      { name: "Peringkat SKD", val: formatPct(activeProb.tahap.pRank) },
                      { name: "Tahap SKB", val: formatPct(activeProb.tahap.pSkb) },
                    ].map((st) => (
                      <div
                        key={st.name}
                        className="rounded-[12px] border border-[var(--line)] bg-[var(--white)] p-3"
                      >
                        <span className="block text-xs text-[var(--ink-2)]">{st.name}</span>
                        <span className="tabular-num mt-1 block text-base font-bold">{st.val}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Capsule distribution chart + What-if SKD slider */}
                <div className="panel-inner p-5 space-y-4">
                  <CapsuleScoreChart userScore={sliderSkd} />

                  <div className="border-t border-[var(--line)] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="whatif-slider" className="text-sm font-semibold">
                        Skenario skor SKD kamu
                      </label>
                      <span className="tabular-num rounded-full bg-[var(--sky-100)] px-3 py-1 text-sm font-bold text-[var(--primary-deep)]">
                        {sliderSkd} / 550
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--ink-2)]">
                      Geser untuk melihat perubahan peluang jika skor tryout SKD naik atau turun.
                    </p>
                    <input
                      id="whatif-slider"
                      type="range"
                      min={250}
                      max={550}
                      step={5}
                      value={sliderSkd}
                      onChange={(e) => handleSliderChange(Number(e.target.value))}
                      className="mt-2.5 w-full accent-[var(--primary)]"
                    />
                  </div>
                </div>

                {/* Assumptions accordion */}
                <details className="rounded-[16px] border border-[var(--line)] bg-[var(--white)] p-4">
                  <summary className="text-sm font-semibold">
                    Asumsi yang dipakai dalam perhitungan
                  </summary>
                  <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[var(--ink-2)]">
                    {activeProb.asumsi.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                    {activeProb.keyakinanAlasan.map((k) => (
                      <li key={k} className="font-medium text-[var(--primary-deep)]">
                        {k}
                      </li>
                    ))}
                  </ul>
                </details>
              </section>

              {/* Left on desktop: Syarat vs profilmu */}
              <section aria-labelledby="sec-syarat" className="space-y-4 lg:order-1 lg:col-span-5">
                <h2 id="sec-syarat" className="text-base font-semibold">
                  Syarat vs profilmu
                </h2>
                <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-[16px] border border-[var(--line)] bg-[var(--white)]">
                  {item.filter.checks.map((chk) => (
                    <li key={chk.kriteria} className="flex items-start gap-3 p-3.5 text-sm">
                      <span
                        className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                        style={{
                          background:
                            chk.status === "pass"
                              ? "var(--st-tinggi-bg)"
                              : chk.status === "check"
                                ? "var(--st-cek-bg)"
                                : "var(--st-err-bg)",
                          color:
                            chk.status === "pass"
                              ? "var(--st-tinggi-ink)"
                              : chk.status === "check"
                                ? "var(--st-cek-ink)"
                                : "var(--st-err-ink)",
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
                      <div className="min-w-0">
                        <p className="font-semibold">{chk.kriteria}</p>
                        <p className="text-xs text-[var(--ink-2)]">{chk.pesan}</p>
                      </div>
                    </li>
                  ))}
                </ul>

                {history.length > 0 && (
                  <div className="panel-inner p-4">
                    <h3 className="text-xs font-semibold text-[var(--ink-2)]">
                      Riwayat snapshot pelamar
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      {history.map((pt) => (
                        <span
                          key={pt.tanggal}
                          className="tabular-num rounded-full border border-[var(--line)] bg-[var(--white)] px-3 py-1"
                        >
                          {pt.tanggal}: {pt.submit ?? pt.pelamar ?? "Belum dirilis"}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>

          {/* Footer actions */}
          <div className="grid grid-cols-2 gap-2 border-t border-[var(--line)] p-4 sm:flex sm:items-center sm:justify-between sm:px-6">
            <a
              href={item.formasi.detail.url_sscasn}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary min-h-[42px] px-3 text-xs sm:btn-tertiary sm:text-sm"
            >
              Portal SSCASN
            </a>
            <button
              type="button"
              onClick={() => {
                exportDeadlinesIcs([item]);
                onNotify("Pengingat kalender (.ics) diunduh");
              }}
              className="btn-tertiary min-h-[42px] px-3 text-xs sm:text-sm"
            >
              Pengingat (.ics)
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
