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
  if (pct <= 0) return "0%";
  if (pct < 0.1) return "<0,1%";
  return `${pct.toFixed(pct < 10 ? 1 : 0).replace(".", ",")}%`;
}

const UPPER_ACRONYMS = new Set([
  "SMA",
  "SMK",
  "SLTA",
  "MA",
  "ASN",
  "CPNS",
  "PNS",
  "SKD",
  "SKB",
  "RI",
  "BKN",
  "BPKP",
  "BPS",
  "BPK",
  "BSSN",
  "BKKBN",
  "BIN",
  "KKP",
  "BGN",
  "HAM",
  "IKN",
  "DKI",
  "DI",
  "SDM",
  "APBN",
  "APBD",
  "TI",
  "IT",
  "TIU",
  "TWK",
  "TKP",
  "UIN",
  "IAIN",
  "STAIN",
  "RSUP",
  "RSUD",
  "UPT",
  "D-I",
  "D-II",
  "D-III",
  "D-IV",
  "S-1",
  "S-2",
  "D1",
  "D2",
  "D3",
  "D4",
  "S1",
  "S2",
  "IPA",
  "IPS",
  "STR",
  "TOEFL",
]);

const LOWER_CONNECTORS = new Set(["dan", "atau", "di", "ke", "dari", "pada", "untuk", "yang", "dalam"]);

export function formatIndonesianLabel(text: string): string {
  const clean = text.trim();
  if (!clean) return clean;
  // Only normalize strings that are predominantly ALL CAPS (raw PDF extraction).
  const letters = clean.replace(/[^A-Za-z]/g, "");
  if (!letters || letters !== letters.toUpperCase()) return clean;

  return clean
    .split(/\s+/)
    .map((word, idx) => {
      const upper = word.toUpperCase();
      const stripped = upper.replace(/^[([{"']+|[)\]},"'.:;]+$/g, "");
      if (UPPER_ACRONYMS.has(stripped)) return word.toUpperCase();
      const lower = word.toLowerCase();
      if (idx > 0 && LOWER_CONNECTORS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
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

export function downloadCsvTemplate(): void {
  const headers = [
    "id",
    "instansi",
    "unit_kerja",
    "jabatan",
    "jenis_formasi",
    "lokasi_provinsi",
    "lokasi_detail",
    "jenjang",
    "prodi",
    "kuota",
    "pelamar",
    "submit",
    "gaji_min_juta",
    "gaji_max_juta",
    "tenggat_tutup",
    "akreditasi_min",
    "ipk_min",
    "usia_min",
    "usia_max",
    "gender_khusus",
    "domisili_wajib",
    "sertifikasi_wajib",
    "skb_tes_khusus",
    "syarat_khusus_text",
    "url_sscasn",
    "url_pengumuman",
  ];

  const exampleRows = [
    [
      "contoh-01",
      "Kementerian Contoh",
      "Direktorat Data",
      "Pranata Komputer Ahli Pertama",
      "umum",
      "DKI Jakarta",
      "Jakarta Pusat",
      "S1|D4",
      "Teknik Informatika|Sistem Informasi",
      "5",
      "120",
      "95",
      "8.5",
      "12.0",
      "2026-12-18",
      "B",
      "3.00",
      "18",
      "35",
      "semua",
      "",
      "",
      "false",
      "SKB menggunakan CAT BKN.",
      "https://sscasn.bkn.go.id/daftar-formasi",
      "https://contoh.go.id/pengumuman-cpns",
    ],
  ];

  const csvContent = `\uFEFF${headers.join(",")}\n${exampleRows
    .map((r) => r.map(escapeCsv).join(","))
    .join("\n")}\n`;
  downloadBlob(csvContent, "template-formasi-cpns-2026.csv", "text/csv;charset=utf-8");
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
