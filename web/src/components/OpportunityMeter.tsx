import { formatPct } from "../engine/export";
import type { KeyakinanLevel, PeluangLabel } from "../engine/types";

export function OpportunityMeter({
  p10,
  p50,
  p90,
}: {
  p10: number;
  p50: number;
  p90: number;
}) {
  const left = Math.min(100, Math.max(0, p10 * 100));
  const width = Math.max(4, Math.min(100 - left, (p90 - p10) * 100));
  const mid = Math.min(98, Math.max(2, p50 * 100));
  const altText = `Perkiraan peluang lolos ${formatPct(p10)} sampai ${formatPct(p90)}, median ${formatPct(p50)}`;

  return (
    <div
      className="relative h-3 w-full rounded-full bg-[var(--track)]"
      role="img"
      aria-label={altText}
    >
      <div
        className="absolute top-0 bottom-0 rounded-full transition-all duration-150"
        style={{
          left: `${left}%`,
          width: `${width}%`,
          background: "var(--primary)",
        }}
      />
      <div
        className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--primary)] bg-[var(--white)] transition-all duration-150"
        style={{ left: `${mid}%` }}
      />
    </div>
  );
}

export function StatusBadge({ label }: { label: PeluangLabel | "Perlu dicek" }) {
  const map: Record<
    PeluangLabel | "Perlu dicek",
    { ink: string; bg: string; icon: string }
  > = {
    Tinggi: { ink: "var(--st-tinggi-ink)", bg: "var(--st-tinggi-bg)", icon: "●" },
    Sedang: { ink: "var(--st-sedang-ink)", bg: "var(--st-sedang-bg)", icon: "▲" },
    Rendah: { ink: "var(--st-rendah-ink)", bg: "var(--st-rendah-bg)", icon: "◆" },
    "Sangat rendah": { ink: "var(--st-sangat-ink)", bg: "var(--st-sangat-bg)", icon: "○" },
    "Perlu dicek": { ink: "var(--st-cek-ink)", bg: "var(--st-cek-bg)", icon: "?" },
  };
  const cfg = map[label];

  return (
    <span
      className="inline-flex h-[26px] items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold"
      style={{ color: cfg.ink, background: cfg.bg }}
    >
      <span aria-hidden="true" className="text-[10px] leading-none">
        {cfg.icon}
      </span>
      <span>{label}</span>
    </span>
  );
}

export function ConfidenceDots({ level }: { level: KeyakinanLevel }) {
  const filled = level === "hijau" ? 3 : level === "kuning" ? 2 : 1;
  const text =
    level === "hijau"
      ? "Data lengkap"
      : level === "kuning"
        ? "Sebagian diperkirakan"
        : "Banyak asumsi";

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-2)]">
      <span aria-hidden="true" className="inline-flex gap-0.5">
        {[1, 2, 3].map((dot) => (
          <span
            key={dot}
            className="inline-block h-2 w-2 rounded-full"
            style={{
              background: dot <= filled ? "var(--primary)" : "var(--line)",
            }}
          />
        ))}
      </span>
      <span>{text}</span>
    </span>
  );
}
