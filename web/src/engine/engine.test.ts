import { describe, expect, it } from "vitest";
import passingGradeRaw from "../../../config/passing_grade.json";
import modelParamsRaw from "../../../config/model_params.json";
import prodiMapRaw from "../../../config/prodi_map.json";
import { parseFormasiCsv } from "./csvImport";
import { computePreferenceScore, evaluateHardFilter } from "./match";
import {
  applyStrategicScores,
  computeRankPassProbability,
  estimateProbability,
  normalCdf,
} from "./probability";
import type {
  FormasiCombined,
  ModelParamsConfig,
  PassingGradeConfig,
  ProdiMapConfig,
  UserProfile,
} from "./types";

const passingGrade = passingGradeRaw as unknown as PassingGradeConfig;
const modelParams = modelParamsRaw as unknown as ModelParamsConfig;
const prodiMap = prodiMapRaw as unknown as ProdiMapConfig;

const sampleProfile: UserProfile = {
  jenjang: "S1",
  prodi: "Ilmu Komputer",
  akreditasi: "A",
  tahunLulus: 2024,
  ipk: 3.45,
  ipkSkala: 4.0,
  tanggalLahir: "2001-05-10",
  jenisKelamin: "L",
  disabilitas: false,
  cumlaude: false,
  domisiliProvinsi: "DKI Jakarta",
  preferensiLokasi: ["DKI Jakarta", "Jawa Barat"],
  bersediaDiManaSaja: true,
  preferensiInstansi: ["Badan Pusat Statistik"],
  sertifikasi: [],
  skdMode: "komponen",
  skdTwk: 105,
  skdTiu: 135,
  skdTkp: 190,
  skdTotal: 430,
  kekuatanSkb: "rata_rata",
};

const sampleFormasi: FormasiCombined = {
  index: {
    id: "bps-pranata-02",
    instansi: "Badan Pusat Statistik",
    instansi_slug: "badan-pusat-statistik",
    unit_kerja: "BPS Provinsi Sulawesi Selatan",
    jabatan: "Pranata Komputer Ahli Pertama",
    jenis_formasi: "umum",
    lokasi_provinsi: "Sulawesi Selatan",
    lokasi_detail: "Makassar",
    jenjang: ["S1", "D4"],
    prodi_kanonik: ["Teknik Informatika", "Sistem Informasi"],
    kuota: 5,
    pelamar: 180,
    submit: 148,
    gaji_min_juta: 7.8,
    gaji_max_juta: 10.5,
    tenggat_tutup: "2026-12-18",
    updated_at: "2026-12-02T02:00:00+00:00",
  },
  detail: {
    id: "bps-pranata-02",
    instansi: "Badan Pusat Statistik",
    instansi_slug: "badan-pusat-statistik",
    prodi_mentah: ["Teknik Informatika", "Sistem Informasi"],
    prodi_kanonik: ["Teknik Informatika", "Sistem Informasi"],
    akreditasi_min: "B",
    ipk_min: 2.85,
    usia_min: 18,
    usia_max: 35,
    gender_khusus: "semua",
    domisili_wajib: [],
    sertifikasi_wajib: [],
    skb_tes_khusus: false,
    syarat_khusus_text: "Menguasai pengolahan data dan basis data relasional.",
    perlu_dicek_otomatis: false,
    alasan_perlu_dicek: [],
    url_sscasn: "https://sscasn.bkn.go.id/daftar-formasi",
    url_pengumuman: "https://casn.bps.go.id",
    updated_at: "2026-12-02T02:00:00+00:00",
  },
};

describe("CPNS Matcher Engine", () => {
  it("computes normalCdf accurately", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 5);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
    expect(normalCdf(-1.96)).toBeCloseTo(0.025, 3);
  });

  it("matches PRD 6.11 reference case (K=5, N=399, mu=330, sigma=45, s=390 -> very small P_rank)", () => {
    const pRank = computeRankPassProbability(399, 5, 3, 390, 330, 45);
    expect(pRank).toBeGreaterThan(0);
    expect(pRank).toBeLessThan(0.001);
  });

  it("returns P_rank = 1 when competitors <= m * K", () => {
    expect(computeRankPassProbability(12, 5, 3, 320, 340, 45)).toBe(1);
  });

  it("matches synonym prodi (Ilmu Komputer -> Teknik Informatika) and passes hard filter", () => {
    const result = evaluateHardFilter(sampleProfile, sampleFormasi, prodiMap, modelParams);
    expect(result.prodiMatch).toBe("persis");
    expect(result.status).toBe("LOLOS");
    expect(result.alasanGagal).toHaveLength(0);
  });

  it("rejects candidate whose IPK or age violates requirements", () => {
    const lowIpk = { ...sampleProfile, ipk: 2.4 };
    const r1 = evaluateHardFilter(lowIpk, sampleFormasi, prodiMap, modelParams);
    expect(r1.status).toBe("TIDAK_LOLOS");
    expect(r1.alasanGagal.some((a) => a.includes("IPK"))).toBe(true);

    const tooOld = { ...sampleProfile, tanggalLahir: "1985-01-01" };
    const r2 = evaluateHardFilter(tooOld, sampleFormasi, prodiMap, modelParams);
    expect(r2.status).toBe("TIDAK_LOLOS");
    expect(r2.alasanGagal.some((a) => a.includes("Usia"))).toBe(true);
  });

  it("produces ordered Monte Carlo confidence range p10 <= p50 <= p90 and responds to higher SKD", () => {
    const filter = evaluateHardFilter(sampleProfile, sampleFormasi, prodiMap, modelParams);
    const lowSkd = estimateProbability(
      sampleProfile,
      sampleFormasi,
      filter,
      passingGrade,
      modelParams,
      335
    );
    const highSkd = estimateProbability(
      sampleProfile,
      sampleFormasi,
      filter,
      passingGrade,
      modelParams,
      440
    );

    expect(lowSkd.p10).toBeLessThanOrEqual(lowSkd.p50);
    expect(lowSkd.p50).toBeLessThanOrEqual(lowSkd.p90);
    expect(highSkd.p50).toBeGreaterThan(lowSkd.p50);
  });

  it("computes preference and strategic scores", () => {
    const filter = evaluateHardFilter(sampleProfile, sampleFormasi, prodiMap, modelParams);
    const pref = computePreferenceScore(
      sampleProfile,
      sampleFormasi,
      filter.prodiMatch,
      modelParams.bobot_preferensi_default
    );
    expect(pref).toBeGreaterThanOrEqual(0);
    expect(pref).toBeLessThanOrEqual(100);

    const prob = estimateProbability(sampleProfile, sampleFormasi, filter, passingGrade, modelParams);
    const scored = applyStrategicScores([
      { formasi: sampleFormasi, filter, preferensiScore: pref, probability: prob, strategisScore: 0 },
    ]);
    expect(scored[0].strategisScore).toBeGreaterThan(0);
  });

  it("allows empty filter profile on landing explorer and still computes probability range", () => {
    const emptyProfile: UserProfile = {
      ...sampleProfile,
      jenjang: "",
      prodi: "",
      akreditasi: "",
      tahunLulus: null,
      ipk: null,
      tanggalLahir: "",
      jenisKelamin: "",
      domisiliProvinsi: "",
      skdMode: "kosong",
      skdTwk: null,
      skdTiu: null,
      skdTkp: null,
      skdTotal: null,
    };
    const filter = evaluateHardFilter(emptyProfile, sampleFormasi, prodiMap, modelParams);
    expect(filter.status).toBe("LOLOS");
    const prob = estimateProbability(emptyProfile, sampleFormasi, filter, passingGrade, modelParams);
    expect(prob.p10).toBeLessThanOrEqual(prob.p50);
    expect(prob.p50).toBeLessThanOrEqual(prob.p90);
    expect(prob.rasioSekarang).toBeCloseTo(148 / 5, 2);
  });

  it("parses uploaded CSV safely", () => {
    const csv = [
      "id,instansi,unit_kerja,jabatan,jenis_formasi,lokasi_provinsi,lokasi_detail,jenjang,prodi,kuota,pelamar,submit,tenggat_tutup",
      "csv-1,Instansi Uji,Unit A,Analis Data,umum,DKI Jakarta,Jakarta,S1,Teknik Informatika,4,40,32,2026-12-18",
    ].join("\n");
    const parsed = parseFormasiCsv(csv);
    expect(parsed.warnings).toHaveLength(0);
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0].index.kuota).toBe(4);
  });
});
