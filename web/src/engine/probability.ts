import type {
  EvaluatedFormasi,
  FormasiCombined,
  HardFilterResult,
  KeyakinanLevel,
  ModelParamsConfig,
  PassingGradeConfig,
  PeluangLabel,
  ProbabilityResult,
  StageBreakdown,
  UserProfile,
} from "./types";

/**
 * Standard normal CDF via Abramowitz and Stegun 7.1.26 (max error < 1.5e-7).
 */
export function normalCdf(z: number): number {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const poly = ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t;
  const erf = 1 - poly * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleNormal(rng: () => number, mean: number, sd: number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + sd * z;
}

function sampleTriangular(rng: () => number, min: number, mode: number, max: number): number {
  if (max <= min) return min;
  const u = rng();
  const c = (mode - min) / (max - min);
  if (u < c) {
    return min + Math.sqrt(u * (max - min) * (mode - min));
  }
  return max - Math.sqrt((1 - u) * (max - min) * (max - mode));
}

function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Computes P(X <= kMax) where X ~ Binomial(n, q), using exact recurrence for small n
 * and continuity-corrected normal approximation for large n.
 */
export function computeRankPassProbability(
  nCompetitorsSkd: number,
  quota: number,
  mMultiplier: number,
  userScore: number,
  mu: number,
  sigma: number
): number {
  const slots = Math.max(1, Math.floor(mMultiplier * quota));
  const nTotal = Math.max(0, Math.round(nCompetitorsSkd));
  if (nTotal <= slots) return 1.0;

  const nOthers = Math.max(1, nTotal - 1);
  const zScore = (userScore - mu) / Math.max(1e-6, sigma);
  const q = clamp(1 - normalCdf(zScore), 1e-9, 1 - 1e-9);
  const kMax = slots - 1;

  if (nOthers <= 120) {
    // Exact log-safe binomial summation up to kMax.
    let prob = 0;
    const logQ = Math.log(q);
    const log1mQ = Math.log(1 - q);
    let logComb = 0;
    for (let k = 0; k <= Math.min(kMax, nOthers); k += 1) {
      if (k > 0) {
        logComb += Math.log(nOthers - k + 1) - Math.log(k);
      }
      prob += Math.exp(logComb + k * logQ + (nOthers - k) * log1mQ);
    }
    return clamp(prob, 0, 1);
  }

  const mean = nOthers * q;
  const sd = Math.sqrt(Math.max(1e-9, nOthers * q * (1 - q)));
  return clamp(normalCdf((kMax + 0.5 - mean) / sd), 0, 1);
}

const dateMsCache = new Map<string, number>();
function parseIsoDateMs(dateStr: string): number {
  let ms = dateMsCache.get(dateStr);
  if (ms === undefined) {
    ms = Date.parse(`${dateStr}T00:00:00Z`);
    dateMsCache.set(dateStr, ms);
  }
  return ms;
}

function getGrowthRange(
  tenggatTutup: string,
  referenceDateIso: string,
  modelParams: ModelParamsConfig
): { min: number; mode: number; max: number; sisaHari: number } {
  const close = parseIsoDateMs(tenggatTutup);
  const ref = parseIsoDateMs(referenceDateIso.slice(0, 10));
  const diffDays = Number.isNaN(close) || Number.isNaN(ref) ? 10 : Math.ceil((close - ref) / 86400000);
  const f = modelParams.faktor_pertumbuhan_pelamar;
  if (diffDays > 14) return { ...f.sisa_hari_gt_14, sisaHari: diffDays };
  if (diffDays >= 7) return { ...f.sisa_hari_7_14, sisaHari: diffDays };
  if (diffDays >= 3) return { ...f.sisa_hari_3_6, sisaHari: diffDays };
  return { ...f.sisa_hari_lte_2, sisaHari: Math.max(0, diffDays) };
}

function resolveUserSkd(
  profile: UserProfile,
  modelParams: ModelParamsConfig
): {
  twk: number;
  tiu: number;
  tkp: number;
  total: number;
  mode: "komponen" | "total" | "asumsi";
} {
  if (
    profile.skdMode === "komponen" &&
    profile.skdTwk !== null &&
    profile.skdTiu !== null &&
    profile.skdTkp !== null
  ) {
    return {
      twk: profile.skdTwk,
      tiu: profile.skdTiu,
      tkp: profile.skdTkp,
      total: profile.skdTwk + profile.skdTiu + profile.skdTkp,
      mode: "komponen",
    };
  }
  if (profile.skdMode === "total" && profile.skdTotal !== null && profile.skdTotal > 0) {
    const ratioTwk = 150 / 550;
    const ratioTiu = 175 / 550;
    const twk = Math.round(profile.skdTotal * ratioTwk);
    const tiu = Math.round(profile.skdTotal * ratioTiu);
    const tkp = Math.max(0, profile.skdTotal - twk - tiu);
    return { twk, tiu, tkp, total: profile.skdTotal, mode: "total" };
  }
  const def = modelParams.asumsi_skd_pengguna_default;
  return {
    twk: def.twk,
    tiu: def.tiu,
    tkp: def.tkp,
    total: def.twk + def.tiu + def.tkp,
    mode: "asumsi",
  };
}

function computePassingGradeProb(
  skd: { twk: number; tiu: number; tkp: number; total: number; mode: "komponen" | "total" | "asumsi" },
  jenisFormasi: FormasiCombined["index"]["jenis_formasi"],
  passingGrade: PassingGradeConfig,
  sigmaURatio: number
): number {
  const rule = passingGrade.ambang_batas[jenisFormasi] || passingGrade.ambang_batas.umum;
  const max = passingGrade.skor_maksimum;

  if (skd.mode === "total") {
    const sdTotal = max.total * sigmaURatio;
    return clamp(normalCdf((skd.total - rule.total_min) / sdTotal), 0, 1);
  }

  if (rule.mode === "total_dan_tiu") {
    const pTiu = normalCdf((skd.tiu - rule.tiu) / (max.tiu * sigmaURatio));
    const pTotal = normalCdf((skd.total - rule.total_min) / (max.total * sigmaURatio));
    return clamp(pTiu * pTotal, 0, 1);
  }

  const pTwk = normalCdf((skd.twk - rule.twk) / (max.twk * sigmaURatio));
  const pTiu = normalCdf((skd.tiu - rule.tiu) / (max.tiu * sigmaURatio));
  const pTkp = normalCdf((skd.tkp - rule.tkp) / (max.tkp * sigmaURatio));
  return clamp(pTwk * pTiu * pTkp, 0, 1);
}

function classifyLabel(medianProb: number, modelParams: ModelParamsConfig): PeluangLabel {
  const t = modelParams.ambang_label_peluang;
  if (medianProb >= t.tinggi_min) return "Tinggi";
  if (medianProb >= t.sedang_min) return "Sedang";
  if (medianProb >= t.rendah_min) return "Rendah";
  return "Sangat rendah";
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = clamp(Math.floor(p * (sorted.length - 1)), 0, sorted.length - 1);
  return sorted[idx];
}

export type MonteCarloBucketCache = Map<string, { p10: number; p50: number; p90: number }>;

export function estimateProbability(
  profile: UserProfile,
  formasi: FormasiCombined,
  filter: HardFilterResult,
  passingGrade: PassingGradeConfig,
  modelParams: ModelParamsConfig,
  overrideSkdTotal?: number,
  referenceDateIso = "2026-12-02",
  iterationsOverride?: number,
  mcCache?: MonteCarloBucketCache
): ProbabilityResult {
  const sel = modelParams.seleksi;
  const pAdm =
    filter.status === "TIDAK_LOLOS"
      ? 0
      : filter.status === "PERLU_DICEK"
        ? sel.p_adm_perlu_dicek
        : sel.p_adm_lolos;

  const baseSkd = resolveUserSkd(profile, modelParams);
  const skd =
    typeof overrideSkdTotal === "number"
      ? {
          twk: Math.round((baseSkd.twk / Math.max(1, baseSkd.total)) * overrideSkdTotal),
          tiu: Math.round((baseSkd.tiu / Math.max(1, baseSkd.total)) * overrideSkdTotal),
          tkp: Math.max(
            0,
            overrideSkdTotal -
              Math.round((baseSkd.twk / Math.max(1, baseSkd.total)) * overrideSkdTotal) -
              Math.round((baseSkd.tiu / Math.max(1, baseSkd.total)) * overrideSkdTotal)
          ),
          total: overrideSkdTotal,
          mode: baseSkd.mode,
        }
      : baseSkd;

  const effectiveJenjang = profile.jenjang || formasi.index.jenjang[0] || "S1";
  const dist =
    modelParams.distribusi_skd_nasional[effectiveJenjang] || modelParams.distribusi_skd_nasional.S1;
  const growth = getGrowthRange(
    formasi.index.tenggat_tutup || modelParams.tanggal_penutupan_default,
    referenceDateIso,
    modelParams
  );

  const applicantNow = formasi.index.submit ?? formasi.index.pelamar;
  const hasApplicantData = applicantNow !== null && applicantNow > 0;
  // Fallback ratio 25x quota if applicant count is unavailable (flagged low confidence).
  const baseApplicantCount = hasApplicantData ? applicantNow : formasi.index.kuota * 25;
  const rasioSekarang = hasApplicantData ? applicantNow / formasi.index.kuota : null;

  const pPgPoint = computePassingGradeProb(
    skd,
    formasi.index.jenis_formasi,
    passingGrade,
    sel.sigma_u_ratio
  );
  const pelamarProyeksiPoint = Math.round(baseApplicantCount * growth.mode);
  const pesertaSkdPoint = Math.round(pelamarProyeksiPoint * sel.r_adm_default * sel.r_hadir_default);
  const pRankPoint = computeRankPassProbability(
    pesertaSkdPoint,
    formasi.index.kuota,
    sel.m_skb_default,
    skd.total,
    dist.mu,
    dist.sigma
  );
  const skbMult = modelParams.pengali_skb[profile.kekuatanSkb] ?? 1.0;
  const pSkbPoint = clamp((1 / sel.m_skb_default) * skbMult, 0, 1);
  const pAkhirPoint = clamp(pAdm * pPgPoint * pRankPoint * pSkbPoint, 0, 1);

  const tahap: StageBreakdown = {
    pAdm,
    pPg: pPgPoint,
    pRank: pRankPoint,
    pSkb: pSkbPoint,
    pAkhirPoint,
    pelamarProyeksi: pelamarProyeksiPoint,
    pesertaSkd: pesertaSkdPoint,
    batasLolosSkb: sel.m_skb_default * formasi.index.kuota,
  };

  const keyakinanAlasan: string[] = [];
  let penalty = 0;
  if (!hasApplicantData) {
    penalty += 2;
    keyakinanAlasan.push("Jumlah pelamar/submit belum tersedia; memakai estimasi fallback 25x kuota.");
  }
  if (skd.mode === "asumsi") {
    penalty += 1;
    keyakinanAlasan.push(`Skor SKD tidak diisi; memakai asumsi rata-rata (${skd.total}).`);
  } else if (skd.mode === "total") {
    penalty += 1;
    keyakinanAlasan.push("Skor SKD hanya diisi total tanpa rincian TWK/TIU/TKP.");
  }
  if (filter.status === "PERLU_DICEK") {
    penalty += 1;
    keyakinanAlasan.push("Sebagian syarat formasi berstatus PERLU DICEK di pengumuman instansi.");
  }
  if (formasi.detail.skb_tes_khusus) {
    penalty += 1;
    keyakinanAlasan.push("Instansi menggunakan SKB tes khusus (praktik/wawancara/kesamaptaan); model tahap SKB bersifat kasar.");
  }
  if (passingGrade.status_verifikasi !== "terverifikasi") {
    keyakinanAlasan.push("Ambang batas SKD memakai referensi regulasi 2024 dan menunggu verifikasi Kepmen PANRB 2026.");
  }

  const keyakinan: KeyakinanLevel = penalty >= 2 ? "merah" : penalty === 1 ? "kuning" : "hijau";

  const asumsi: string[] = [
    `Batas peserta ke SKB: ${sel.m_skb_default}x kuota (${sel.m_skb_default * formasi.index.kuota} peserta).`,
    `Proporsi lolos administrasi (r_adm): ${(sel.r_adm_default * 100).toFixed(0)}%, kehadiran SKD: ${(sel.r_hadir_default * 100).toFixed(0)}%.`,
    `Distribusi skor SKD pesaing (${effectiveJenjang}): rata-rata ${dist.mu}, simpangan baku ${dist.sigma}.`,
    `Proyeksi pertumbuhan pelamar menuju tutup (${growth.sisaHari} hari): ${growth.min.toFixed(2)}x sampai ${growth.max.toFixed(2)}x.`,
    `Pengali kekuatan SKB (${profile.kekuatanSkb.replace("_", " ")}): ${skbMult.toFixed(1)}x terhadap baseline 1/${sel.m_skb_default}.`,
  ];

  if (pAdm === 0) {
    return {
      p10: 0,
      p50: 0,
      p90: 0,
      label: "Sangat rendah",
      keyakinan,
      keyakinanAlasan,
      asumsi,
      tahap,
      rasioSekarang,
      pakaiAsumsiSkd: skd.mode === "asumsi",
    };
  }

  const bucketKey = mcCache
    ? `${pAdm}|${skd.mode}|${skd.twk}|${skd.tiu}|${skd.tkp}|${skd.total}|${profile.kekuatanSkb}|${effectiveJenjang}|${formasi.index.jenis_formasi}|${formasi.index.kuota}|${baseApplicantCount}|${growth.min}|${growth.mode}|${growth.max}`
    : "";

  let p10: number;
  let p50: number;
  let p90: number;

  const cachedMc = mcCache ? mcCache.get(bucketKey) : undefined;
  if (cachedMc) {
    p10 = cachedMc.p10;
    p50 = cachedMc.p50;
    p90 = cachedMc.p90;
  } else {
    const iterations = iterationsOverride ?? Math.max(5000, sel.monte_carlo_iterations);
    const seedInput = mcCache
      ? bucketKey
      : `${formasi.index.id}:${skd.total}:${profile.kekuatanSkb}`;
    const rng = mulberry32(hashSeed(seedInput));
    const samples = new Array<number>(iterations);
    const maxTotal = passingGrade.skor_maksimum.total;
    const rule =
      passingGrade.ambang_batas[formasi.index.jenis_formasi] || passingGrade.ambang_batas.umum;
    const sdTotal = maxTotal * sel.sigma_u_ratio;
    const scoreJitterSd = sdTotal * 0.35;
    const pTiuConst =
      rule.mode === "total_dan_tiu"
        ? normalCdf((skd.tiu - rule.tiu) / (passingGrade.skor_maksimum.tiu * sel.sigma_u_ratio))
        : 1;
    const pgDependsOnTotal = skd.mode === "total" || rule.mode === "total_dan_tiu";
    const pAdmSkb = pAdm * pSkbPoint;

    for (let i = 0; i < iterations; i += 1) {
      const fGrowth = sampleTriangular(rng, growth.min, growth.mode, growth.max);
      const rAdmSample = clamp(sampleNormal(rng, sel.r_adm_default, sel.r_adm_sd), 0.35, 0.95);
      const muSample = clamp(sampleNormal(rng, dist.mu, dist.mu_sd), 220, 460);
      const sigmaSample = clamp(sampleNormal(rng, dist.sigma, dist.sigma_sd), 22, 85);
      const scoreJitter = sampleNormal(rng, 0, scoreJitterSd);
      const sSample = clamp(skd.total + scoreJitter, 0, maxTotal);

      const nSkd = baseApplicantCount * fGrowth * rAdmSample * sel.r_hadir_default;
      const pRank = computeRankPassProbability(
        nSkd,
        formasi.index.kuota,
        sel.m_skb_default,
        sSample,
        muSample,
        sigmaSample
      );
      let pPg: number;
      if (!pgDependsOnTotal) {
        pPg = pPgPoint;
      } else if (skd.mode === "total") {
        pPg = clamp(normalCdf((sSample - rule.total_min) / sdTotal), 0, 1);
      } else {
        pPg = clamp(pTiuConst * normalCdf((sSample - rule.total_min) / sdTotal), 0, 1);
      }
      samples[i] = clamp(pAdmSkb * pPg * pRank, 0, 1);
    }

    samples.sort((a, b) => a - b);
    p10 = percentile(samples, 0.1);
    p50 = percentile(samples, 0.5);
    p90 = percentile(samples, 0.9);
    if (mcCache) {
      mcCache.set(bucketKey, { p10, p50, p90 });
    }
  }

  return {
    p10,
    p50,
    p90,
    label: classifyLabel(p50, modelParams),
    keyakinan,
    keyakinanAlasan,
    asumsi,
    tahap,
    rasioSekarang,
    pakaiAsumsiSkd: skd.mode === "asumsi",
  };
}

function lowerBound(sorted: number[], target: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid] < target) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

/**
 * PRD 6.9: strategis = 0.5 * (preferensi/100) + 0.5 * percentile(P_akhir_median) among eligible items.
 */
export function applyStrategicScores(items: EvaluatedFormasi[]): EvaluatedFormasi[] {
  const eligibleProbs: number[] = [];
  for (let i = 0; i < items.length; i += 1) {
    if (items[i].filter.status !== "TIDAK_LOLOS") {
      eligibleProbs.push(items[i].probability.p50);
    }
  }
  eligibleProbs.sort((a, b) => a - b);
  const denom = Math.max(1, eligibleProbs.length - 1);

  return items.map((item) => {
    if (item.filter.status === "TIDAK_LOLOS" || eligibleProbs.length === 0) {
      return { ...item, strategisScore: 0 };
    }
    const rankIndex = lowerBound(eligibleProbs, item.probability.p50);
    const pct = eligibleProbs.length === 1 ? 1 : rankIndex / denom;
    const score = Math.round((0.5 * (item.preferensiScore / 100) + 0.5 * pct) * 100);
    return { ...item, strategisScore: score };
  });
}
