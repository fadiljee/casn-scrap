export type Jenjang = "SMA/SMK" | "D1" | "D2" | "D3" | "D4" | "S1" | "Profesi" | "S2";

export type JenisFormasi =
  | "umum"
  | "cumlaude"
  | "diaspora"
  | "disabilitas"
  | "putra_putri_daerah"
  | "kalimantan";

export type KekuatanSkb = "lemah" | "rata_rata" | "kuat";

export type FilterStatus = "LOLOS" | "PERLU_DICEK" | "TIDAK_LOLOS";

export type ProdiMatchLevel = "persis" | "mirip" | "perlu_dicek" | "tidak_cocok";

export type KeyakinanLevel = "hijau" | "kuning" | "merah";

export type PeluangLabel = "Tinggi" | "Sedang" | "Rendah" | "Sangat rendah";

export interface UserProfile {
  jenjang: Jenjang | "";
  prodi: string;
  akreditasi: string;
  tahunLulus: number | null;
  ipk: number | null;
  ipkSkala: number;
  tanggalLahir: string; // YYYY-MM-DD, kosong = tidak difilter
  jenisKelamin: "L" | "P" | "";
  disabilitas: boolean;
  cumlaude: boolean;
  domisiliProvinsi: string;
  preferensiLokasi: string[];
  bersediaDiManaSaja: boolean;
  preferensiInstansi: string[];
  sertifikasi: string[];
  skdMode: "komponen" | "total" | "kosong";
  skdTwk: number | null;
  skdTiu: number | null;
  skdTkp: number | null;
  skdTotal: number | null;
  kekuatanSkb: KekuatanSkb;
}

export interface PreferenceWeights {
  lokasi: number;
  instansi: number;
  prodi: number;
  gaji: number;
}

export interface FormasiIndexItem {
  id: string;
  instansi: string;
  instansi_slug: string;
  unit_kerja: string;
  jabatan: string;
  jenis_formasi: JenisFormasi;
  lokasi_provinsi: string;
  lokasi_detail: string;
  jenjang: Jenjang[];
  prodi_kanonik: string[];
  kuota: number;
  pelamar: number | null;
  submit: number | null;
  gaji_min_juta: number | null;
  gaji_max_juta: number | null;
  tenggat_tutup: string;
  updated_at: string;
}

export interface FormasiDetail {
  id: string;
  instansi: string;
  instansi_slug: string;
  prodi_mentah: string[];
  prodi_kanonik: string[];
  akreditasi_min: string | null;
  ipk_min: number | null;
  usia_min: number;
  usia_max: number;
  gender_khusus: "semua" | "L" | "P";
  domisili_wajib: string[];
  sertifikasi_wajib: string[];
  skb_tes_khusus: boolean;
  syarat_khusus_text: string;
  perlu_dicek_otomatis: boolean;
  alasan_perlu_dicek: string[];
  url_sscasn: string;
  url_pengumuman: string;
  updated_at: string;
}

export interface FormasiCombined {
  index: FormasiIndexItem;
  detail: FormasiDetail;
}

export interface DatasetMeta {
  dataset_kind: "sample_reference" | "imported_csv" | "public_scrape";
  sumber_catatan: string;
  updated_at: string;
  total_formasi: number;
  parse_warnings: string[];
}

export interface PassingGradeRule {
  label: string;
  twk: number;
  tiu: number;
  tkp: number;
  total_min: number;
  mode: "per_komponen" | "total_dan_tiu";
}

export interface PassingGradeConfig {
  versi: string;
  sumber_regulasi: string;
  berlaku_dari: string;
  status_verifikasi: string;
  skor_maksimum: {
    twk: number;
    tiu: number;
    tkp: number;
    total: number;
  };
  ambang_batas: Record<JenisFormasi, PassingGradeRule>;
}

export interface ModelParamsConfig {
  versi: string;
  sumber_regulasi: string;
  berlaku_dari: string;
  status_verifikasi: string;
  tanggal_penutupan_default: string;
  seleksi: {
    r_adm_default: number;
    r_adm_sd: number;
    r_hadir_default: number;
    m_skb_default: number;
    p_adm_lolos: number;
    p_adm_perlu_dicek: number;
    sigma_u_ratio: number;
    monte_carlo_iterations: number;
  };
  distribusi_skd_nasional: Record<
    Jenjang,
    { mu: number; sigma: number; mu_sd: number; sigma_sd: number }
  >;
  asumsi_skd_pengguna_default: {
    twk: number;
    tiu: number;
    tkp: number;
  };
  pengali_skb: Record<KekuatanSkb, number>;
  faktor_pertumbuhan_pelamar: {
    sisa_hari_gt_14: { min: number; mode: number; max: number };
    sisa_hari_7_14: { min: number; mode: number; max: number };
    sisa_hari_3_6: { min: number; mode: number; max: number };
    sisa_hari_lte_2: { min: number; mode: number; max: number };
  };
  bobot_preferensi_default: PreferenceWeights;
  ambang_label_peluang: {
    tinggi_min: number;
    sedang_min: number;
    rendah_min: number;
  };
  urutan_akreditasi: string[];
}

export interface ProdiMapEntry {
  kanonik: string;
  sinonim: string[];
  serumpun: string[];
}

export interface ProdiMapConfig {
  versi: string;
  sumber_regulasi: string;
  berlaku_dari: string;
  entries: ProdiMapEntry[];
}

export interface CheckItem {
  kriteria: string;
  status: "pass" | "fail" | "check";
  pesan: string;
}

export interface HardFilterResult {
  status: FilterStatus;
  prodiMatch: ProdiMatchLevel;
  alasanGagal: string[];
  alasanPerluDicek: string[];
  checks: CheckItem[];
}

export interface StageBreakdown {
  pAdm: number;
  pPg: number;
  pRank: number;
  pSkb: number;
  pAkhirPoint: number;
  pelamarProyeksi: number;
  pesertaSkd: number;
  batasLolosSkb: number;
}

export interface ProbabilityResult {
  p10: number;
  p50: number;
  p90: number;
  label: PeluangLabel;
  keyakinan: KeyakinanLevel;
  keyakinanAlasan: string[];
  asumsi: string[];
  tahap: StageBreakdown;
  rasioSekarang: number | null;
  pakaiAsumsiSkd: boolean;
}

export interface EvaluatedFormasi {
  formasi: FormasiCombined;
  filter: HardFilterResult;
  preferensiScore: number;
  probability: ProbabilityResult;
  strategisScore: number;
}
