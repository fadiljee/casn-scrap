import type { EvaluatedFormasi } from "./types";

function escapeCsv(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatPct(p: number): string {
  const pct = p * 100;
  if (pct > 0 && pct < 0.1) return "<0,1%";
  return `${pct.toFixed(pct < 10 ? 1 : 0).replace(".", ",")}%`;
}

export function exportShortlistCsv(items: EvaluatedFormasi[]): void {
  const headers = [
    "ID",
    "Instansi",
    "Unit Kerja",
    "Jabatan",
    "Jenis Formasi",
    "Lokasi",
    "Kuota",
    "Pelamar Submit",
    "Rasio",
    "Status Filter",
    "Skor Preferensi",
    "Peluang P10",
    "Peluang Median",
    "Peluang P90",
    "Label Peluang",
    "Keyakinan Data",
    "Tenggat Tutup",
    "URL SSCASN",
    "URL Pengumuman",
  ];

  const rows = items.map((it) => {
    const idx = it.formasi.index;
    const det = it.formasi.detail;
    return [
      idx.id,
      idx.instansi,
      idx.unit_kerja,
      idx.jabatan,
      idx.jenis_formasi,
      `${idx.lokasi_detail} (${idx.lokasi_provinsi})`,
      idx.kuota,
      idx.submit ?? idx.pelamar ?? "",
      it.probability.rasioSekarang ? `${it.probability.rasioSekarang.toFixed(1)}:1` : "",
      it.filter.status,
      it.preferensiScore,
      formatPct(it.probability.p10),
      formatPct(it.probability.p50),
      formatPct(it.probability.p90),
      it.probability.label,
      it.probability.keyakinan,
      idx.tenggat_tutup,
      det.url_sscasn,
      det.url_pengumuman,
    ]
      .map(escapeCsv)
      .join(",");
  });

  const csvContent = `\uFEFF${headers.join(",")}\n${rows.join("\n")}`;
  downloadBlob(csvContent, "shortlist-cpns-2026.csv", "text/csv;charset=utf-8");
}

function formatIcsDate(isoDate: string): string {
  return isoDate.replace(/-/g, "");
}

export function exportDeadlinesIcs(items: EvaluatedFormasi[]): void {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CPNS Matcher//Pengingat Tenggat CPNS 2026//ID",
    "CALSCALE:GREGORIAN",
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  for (const it of items) {
    const idx = it.formasi.index;
    if (!idx.tenggat_tutup) continue;
    const dt = formatIcsDate(idx.tenggat_tutup);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${idx.id}@cpns-matcher.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dt}`,
      `SUMMARY:Tenggat CPNS: ${idx.jabatan} (${idx.instansi})`,
      `DESCRIPTION:Pastikan sudah verifikasi pengumuman resmi dan submit sebelum penutupan. SSCASN: ${it.formasi.detail.url_sscasn}`,
      "BEGIN:VALARM",
      "TRIGGER:-P2D",
      "ACTION:DISPLAY",
      "DESCRIPTION:2 hari menuju penutupan formasi CPNS pilihan.",
      "END:VALARM",
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  downloadBlob(lines.join("\r\n"), "tenggat-cpns-2026.ics", "text/calendar;charset=utf-8");
}

function downloadBlob(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
