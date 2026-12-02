import { useState } from "react";

interface CapsuleScoreChartProps {
  userScore: number;
  mu?: number;
  sigma?: number;
  compact?: boolean;
  label?: string;
}

interface ScoreBin {
  rangeLabel: string;
  mid: number;
  heightPct: number;
  isUserBin: boolean;
}

function buildScoreBins(userScore: number, mu: number, sigma: number): ScoreBin[] {
  const bins: ScoreBin[] = [];
  const starts = [240, 275, 310, 345, 380, 415, 450, 485, 520];
  let maxDensity = 0;

  const densities = starts.map((s) => {
    const mid = s + 17;
    const z = (mid - mu) / Math.max(15, sigma);
    const d = Math.exp(-0.5 * z * z);
    if (d > maxDensity) maxDensity = d;
    return { s, mid, d };
  });

  const clampedScore = Math.max(240, Math.min(550, userScore));
  for (let i = 0; i < densities.length; i += 1) {
    const item = densities[i];
    const upper = i === densities.length - 1 ? 550 : item.s + 34;
    const isUserBin =
      i === densities.length - 1
        ? clampedScore >= item.s && clampedScore <= 550
        : clampedScore >= item.s && clampedScore <= upper;
    bins.push({
      rangeLabel: `${item.s} sampai ${upper}`,
      mid: item.mid,
      heightPct: Math.max(22, Math.round((item.d / Math.max(1e-6, maxDensity)) * 100)),
      isUserBin,
    });
  }
  return bins;
}

export function CapsuleScoreChart({
  userScore,
  mu = 342,
  sigma = 46,
  compact = false,
  label = "Distribusi perkiraan skor SKD pesaing",
}: CapsuleScoreChartProps) {
  const [showTable, setShowTable] = useState(false);
  const bins = buildScoreBins(userScore, mu, sigma);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--ink-2)]">{label}</span>
        {!compact && (
          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            className="text-xs font-semibold text-[var(--primary-deep)] underline"
          >
            {showTable ? "Tampilkan sebagai grafik" : "Tampilkan sebagai tabel"}
          </button>
        )}
      </div>

      {!showTable ? (
        <div
          className="mt-3 flex items-end gap-2"
          style={{ height: compact ? "74px" : "104px" }}
          role="img"
          aria-label={`${label}. Posisi skormu ${userScore} berada di kisaran batang yang disorot biru.`}
        >
          {bins.map((bin, idx) => (
            <div key={bin.rangeLabel} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              {bin.isUserBin && (
                <span className="rounded-full bg-[var(--ink)] px-2 py-0.5 text-[10px] font-semibold text-[var(--white)] whitespace-nowrap">
                  Skormu
                </span>
              )}
              <div
                className="capsule-bar w-[14px] rounded-full"
                style={{
                  height: `${bin.heightPct}%`,
                  animationDelay: `${idx * 65}ms`,
                  background: bin.isUserBin ? "var(--grad-highlight)" : "var(--track)",
                }}
                title={`${bin.rangeLabel}${bin.isUserBin ? ` (Skormu: ${userScore})` : ""}`}
              />
            </div>
          ))}
        </div>
      ) : (
        <table className="mt-3 w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-[var(--line)] text-left text-[var(--ink-2)]">
              <th className="py-1.5 pr-3">Rentang skor SKD</th>
              <th className="py-1.5 pr-3">Kepadatan relatif</th>
              <th className="py-1.5">Posisi</th>
            </tr>
          </thead>
          <tbody>
            {bins.map((bin) => (
              <tr key={bin.rangeLabel} className="border-b border-[var(--line)]">
                <td className="tabular-num py-1.5 pr-3">{bin.rangeLabel}</td>
                <td className="tabular-num py-1.5 pr-3">{bin.heightPct}%</td>
                <td className="py-1.5 font-semibold">
                  {bin.isUserBin ? `Skormu (${userScore})` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Always provide hidden accessible summary for screen readers when visual chart is active */}
      {!showTable && (
        <p className="visually-hidden">
          Rata-rata perkiraan skor pesaing {mu} dengan simpangan baku {sigma}. Skor aktif {userScore}.
        </p>
      )}
    </div>
  );
}
