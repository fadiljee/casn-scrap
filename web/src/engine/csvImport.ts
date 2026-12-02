import type { FormasiCombined, Jenjang, JenisFormasi } from "./types";

const VALID_JENJANG = new Set<Jenjang>(["SMA/SMK", "D1", "D2", "D3", "D4", "S1", "Profesi", "S2"]);
const VALID_JENIS = new Set<JenisFormasi>([
  "umum",
  "cumlaude",
  "diaspora",
  "disabilitas",
  "putra_putri_daerah",
  "kalimantan",
]);

function parseCsvLines(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
}

export function parseFormasiCsv(csvText: string): { items: FormasiCombined[]; warnings: string[] } {
  const rows = parseCsvLines(csvText.replace(/^\uFEFF/, ""));
  if (rows.length < 2) {
    return { items: [], warnings: ["File CSV kosong atau hanya berisi header."] };
  }

  const headers = rows[0].map((h) => h.toLowerCase());
  const col = (r: string[], name: string): string => {
    const i = headers.indexOf(name);
    return i >= 0 ? (r[i] ?? "").trim() : "";
  };

  const nowIso = new Date().toISOString();
  const items: FormasiCombined[] = [];
  const warnings: string[] = [];

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const id = col(r, "id") || `csv-${i}`;
    const instansi = col(r, "instansi");
    const jabatan = col(r, "jabatan");
    const kuota = Number.parseInt(col(r, "kuota"), 10);

    if (!instansi || !jabatan || !Number.isFinite(kuota) || kuota <= 0) {
      warnings.push(`Baris ${i + 1} dilewati: instansi, jabatan, atau kuota tidak valid.`);
      continue;
    }

    const jenisRaw = (col(r, "jenis_formasi") || "umum").toLowerCase() as JenisFormasi;
    const jenis = VALID_JENIS.has(jenisRaw) ? jenisRaw : "umum";
    const jenjangList = col(r, "jenjang")
      .split("|")
      .map((s) => s.trim() as Jenjang)
      .filter((s) => VALID_JENJANG.has(s));
    const prodiList = col(r, "prodi")
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);

    const pelamarNum = Number.parseInt(col(r, "pelamar"), 10);
    const submitNum = Number.parseInt(col(r, "submit"), 10);
    const gajiMin = Number.parseFloat(col(r, "gaji_min_juta"));
    const gajiMax = Number.parseFloat(col(r, "gaji_max_juta"));
    const ipkMin = Number.parseFloat(col(r, "ipk_min"));
    const usiaMin = Number.parseInt(col(r, "usia_min") || "18", 10);
    const usiaMax = Number.parseInt(col(r, "usia_max") || "35", 10);
    const slug = instansi.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const syaratText = col(r, "syarat_khusus_text");

    items.push({
      index: {
        id,
        instansi,
        instansi_slug: slug || "instansi-csv",
        unit_kerja: col(r, "unit_kerja") || "-",
        jabatan,
        jenis_formasi: jenis,
        lokasi_provinsi: col(r, "lokasi_provinsi") || "Nasional",
        lokasi_detail: col(r, "lokasi_detail") || col(r, "lokasi_provinsi") || "Nasional",
        jenjang: jenjangList.length > 0 ? jenjangList : ["S1"],
        prodi_kanonik: prodiList,
        kuota,
        pelamar: Number.isFinite(pelamarNum) ? pelamarNum : null,
        submit: Number.isFinite(submitNum) ? submitNum : null,
        gaji_min_juta: Number.isFinite(gajiMin) ? gajiMin : null,
        gaji_max_juta: Number.isFinite(gajiMax) ? gajiMax : null,
        tenggat_tutup: col(r, "tenggat_tutup") || "2026-12-18",
        updated_at: nowIso,
      },
      detail: {
        id,
        instansi,
        instansi_slug: slug || "instansi-csv",
        prodi_mentah: prodiList,
        prodi_kanonik: prodiList,
        akreditasi_min: col(r, "akreditasi_min") || null,
        ipk_min: Number.isFinite(ipkMin) ? ipkMin : null,
        usia_min: Number.isFinite(usiaMin) ? usiaMin : 18,
        usia_max: Number.isFinite(usiaMax) ? usiaMax : 35,
        gender_khusus: (col(r, "gender_khusus") as "semua" | "L" | "P") || "semua",
        domisili_wajib: col(r, "domisili_wajib")
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean),
        sertifikasi_wajib: col(r, "sertifikasi_wajib")
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean),
        skb_tes_khusus: ["true", "1", "ya"].includes(col(r, "skb_tes_khusus").toLowerCase()),
        syarat_khusus_text: syaratText,
        perlu_dicek_otomatis: syaratText.length > 0,
        alasan_perlu_dicek: syaratText ? ["Data dari impor CSV memiliki catatan syarat khusus."] : [],
        url_sscasn: col(r, "url_sscasn") || "https://sscasn.bkn.go.id/daftar-formasi",
        url_pengumuman: col(r, "url_pengumuman"),
        updated_at: nowIso,
      },
    });
  }

  return { items, warnings };
}
