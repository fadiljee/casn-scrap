import Fuse from "fuse.js";
import type {
  CheckItem,
  FormasiCombined,
  HardFilterResult,
  ModelParamsConfig,
  PreferenceWeights,
  ProdiMapConfig,
  ProdiMatchLevel,
  UserProfile,
} from "./types";

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function buildProdiCatalog(prodiMap: ProdiMapConfig): string[] {
  const names = new Set<string>();
  for (const entry of prodiMap.entries) {
    names.add(entry.kanonik);
    for (const s of entry.sinonim) names.add(s);
    for (const r of entry.serumpun) names.add(r);
  }
  return Array.from(names).sort((a, b) => a.localeCompare(b, "id"));
}

export function resolveUserProdi(
  rawProdi: string,
  prodiMap: ProdiMapConfig
): { kanonik: string | null; serumpunTargets: string[]; fuzzyMatched: boolean } {
  const query = normalizeText(rawProdi);
  if (!query) {
    return { kanonik: null, serumpunTargets: [], fuzzyMatched: false };
  }

  for (const entry of prodiMap.entries) {
    if (normalizeText(entry.kanonik) === query) {
      return { kanonik: entry.kanonik, serumpunTargets: entry.serumpun, fuzzyMatched: false };
    }
    if (entry.sinonim.some((s) => normalizeText(s) === query)) {
      return { kanonik: entry.kanonik, serumpunTargets: entry.serumpun, fuzzyMatched: false };
    }
  }

  const serumpunHits: string[] = [];
  for (const entry of prodiMap.entries) {
    if (entry.serumpun.some((s) => normalizeText(s) === query)) {
      serumpunHits.push(entry.kanonik);
    }
  }
  if (serumpunHits.length > 0) {
    return { kanonik: null, serumpunTargets: serumpunHits, fuzzyMatched: false };
  }

  const fuseItems = prodiMap.entries.flatMap((entry) => [
    { label: entry.kanonik, kanonik: entry.kanonik },
    ...entry.sinonim.map((s) => ({ label: s, kanonik: entry.kanonik })),
  ]);
  const fuse = new Fuse(fuseItems, { keys: ["label"], threshold: 0.32, includeScore: true });
  const result = fuse.search(query)[0];
  if (result && (result.score ?? 1) <= 0.32) {
    return { kanonik: result.item.kanonik, serumpunTargets: [], fuzzyMatched: true };
  }

  return { kanonik: null, serumpunTargets: [], fuzzyMatched: false };
}

export function matchProdi(
  userProdiRaw: string,
  formasi: FormasiCombined,
  prodiMap: ProdiMapConfig
): ProdiMatchLevel {
  const query = normalizeText(userProdiRaw);
  if (!query) return "perlu_dicek";

  const targetRaw = formasi.detail.prodi_mentah.map(normalizeText);
  const targetKanonik = formasi.index.prodi_kanonik.map(normalizeText);

  if (targetRaw.includes(query) || targetKanonik.includes(query)) {
    return "persis";
  }

  const resolved = resolveUserProdi(userProdiRaw, prodiMap);
  if (resolved.kanonik && targetKanonik.includes(normalizeText(resolved.kanonik))) {
    return resolved.fuzzyMatched ? "mirip" : "persis";
  }

  if (resolved.serumpunTargets.some((t) => targetKanonik.includes(normalizeText(t)))) {
    return "mirip";
  }

  for (const entry of prodiMap.entries) {
    if (targetKanonik.includes(normalizeText(entry.kanonik))) {
      if (entry.serumpun.some((s) => normalizeText(s) === query)) {
        return "mirip";
      }
    }
  }

  // Fuzzy check against raw formasi prodi list for non-standard names.
  const fuse = new Fuse(
    [...formasi.detail.prodi_mentah, ...formasi.index.prodi_kanonik],
    { threshold: 0.35, includeScore: true }
  );
  const hit = fuse.search(query)[0];
  if (hit && (hit.score ?? 1) <= 0.35) {
    return "perlu_dicek";
  }

  return "tidak_cocok";
}

export function computeAgeAtDate(birthDateIso: string, targetDateIso: string): number | null {
  if (!birthDateIso || !targetDateIso) return null;
  const birth = new Date(`${birthDateIso}T00:00:00Z`);
  const target = new Date(`${targetDateIso}T00:00:00Z`);
  if (Number.isNaN(birth.getTime()) || Number.isNaN(target.getTime())) return null;

  let age = target.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = target.getUTCMonth() - birth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && target.getUTCDate() < birth.getUTCDate())) {
    age -= 1;
  }
  return age;
}

function getAkreditasiRank(akreditasi: string | null, order: string[]): number {
  if (!akreditasi) return -1;
  const idx = order.findIndex((item) => normalizeText(item) === normalizeText(akreditasi));
  return idx;
}

export function evaluateHardFilter(
  profile: UserProfile,
  formasi: FormasiCombined,
  prodiMap: ProdiMapConfig,
  modelParams: ModelParamsConfig
): HardFilterResult {
  const checks: CheckItem[] = [];
  const alasanGagal: string[] = [];
  const alasanPerluDicek: string[] = [];

  // 1. Jenjang pendidikan (opsional saat filter belum dipilih)
  if (!profile.jenjang) {
    checks.push({
      kriteria: "Jenjang pendidikan",
      status: "pass",
      pesan: `Menerima jenjang: ${formasi.index.jenjang.join(", ")}.`,
    });
  } else if (formasi.index.jenjang.includes(profile.jenjang)) {
    checks.push({
      kriteria: "Jenjang pendidikan",
      status: "pass",
      pesan: `Sesuai (${profile.jenjang} diterima pada formasi ini).`,
    });
  } else {
    const msg = `Jenjang ${profile.jenjang} tidak termasuk syarat (${formasi.index.jenjang.join(", ")}).`;
    alasanGagal.push(msg);
    checks.push({ kriteria: "Jenjang pendidikan", status: "fail", pesan: msg });
  }

  // 2. Program studi / jurusan (opsional saat filter prodi kosong)
  const prodiMatch: ProdiMatchLevel = profile.prodi.trim()
    ? matchProdi(profile.prodi, formasi, prodiMap)
    : "persis";
  if (!profile.prodi.trim()) {
    checks.push({
      kriteria: "Jurusan / prodi",
      status: "pass",
      pesan: `Kualifikasi prodi: ${formasi.detail.prodi_mentah.join(", ")}.`,
    });
  } else if (prodiMatch === "persis") {
    checks.push({
      kriteria: "Jurusan / prodi",
      status: "pass",
      pesan: `Kecocokan prodi: persis (${formasi.index.prodi_kanonik.join(", ")}).`,
    });
  } else if (prodiMatch === "mirip") {
    const msg = `Kecocokan prodi: mirip/serumpun. Pastikan nama prodi di ijazah tercantum pada pengumuman instansi.`;
    alasanPerluDicek.push(msg);
    checks.push({ kriteria: "Jurusan / prodi", status: "check", pesan: msg });
  } else if (prodiMatch === "perlu_dicek") {
    const msg = `Kecocokan prodi: perlu dicek manual terhadap daftar prodi resmi (${formasi.detail.prodi_mentah.join(", ")}).`;
    alasanPerluDicek.push(msg);
    checks.push({ kriteria: "Jurusan / prodi", status: "check", pesan: msg });
  } else {
    const msg = `Prodi "${profile.prodi}" tidak cocok dengan kualifikasi (${formasi.detail.prodi_mentah.join(", ")}).`;
    alasanGagal.push(msg);
    checks.push({ kriteria: "Jurusan / prodi", status: "fail", pesan: msg });
  }

  // 3. Akreditasi prodi (hanya memfilter jika pengguna memilih akreditasi)
  if (!profile.akreditasi) {
    checks.push({
      kriteria: "Akreditasi prodi",
      status: "pass",
      pesan: formasi.detail.akreditasi_min
        ? `Minimum akreditasi: ${formasi.detail.akreditasi_min}.`
        : "Akreditasi minimum tidak tercantum; cek pengumuman instansi.",
    });
  } else if (formasi.detail.akreditasi_min) {
    const minRank = getAkreditasiRank(formasi.detail.akreditasi_min, modelParams.urutan_akreditasi);
    const userRank = getAkreditasiRank(profile.akreditasi, modelParams.urutan_akreditasi);
    if (minRank >= 0 && userRank >= 0) {
      if (userRank >= minRank) {
        checks.push({
          kriteria: "Akreditasi prodi",
          status: "pass",
          pesan: `Memenuhi (${profile.akreditasi} >= minimum ${formasi.detail.akreditasi_min}).`,
        });
      } else {
        const msg = `Akreditasi ${profile.akreditasi} di bawah minimum ${formasi.detail.akreditasi_min}.`;
        alasanGagal.push(msg);
        checks.push({ kriteria: "Akreditasi prodi", status: "fail", pesan: msg });
      }
    } else {
      const msg = `Perlu verifikasi akreditasi (${profile.akreditasi} vs ${formasi.detail.akreditasi_min}).`;
      alasanPerluDicek.push(msg);
      checks.push({ kriteria: "Akreditasi prodi", status: "check", pesan: msg });
    }
  } else {
    checks.push({
      kriteria: "Akreditasi prodi",
      status: "check",
      pesan: "Akreditasi minimum tidak tercantum; cek pengumuman instansi.",
    });
    alasanPerluDicek.push("Syarat akreditasi minimum tidak tercantum.");
  }

  // 4. IPK (hanya memfilter jika pengguna mengisi IPK)
  if (formasi.detail.ipk_min !== null) {
    if (profile.ipk === null) {
      checks.push({
        kriteria: "IPK minimum",
        status: "pass",
        pesan: `Syarat IPK minimum: ${formasi.detail.ipk_min.toFixed(2)}.`,
      });
    } else {
      const normalizedIpk = profile.ipkSkala > 0 ? (profile.ipk / profile.ipkSkala) * 4.0 : profile.ipk;
      if (normalizedIpk >= formasi.detail.ipk_min) {
        checks.push({
          kriteria: "IPK minimum",
          status: "pass",
          pesan: `Memenuhi (IPK ${normalizedIpk.toFixed(2)} >= ${formasi.detail.ipk_min.toFixed(2)}).`,
        });
      } else {
        const msg = `IPK ${normalizedIpk.toFixed(2)} di bawah minimum ${formasi.detail.ipk_min.toFixed(2)}.`;
        alasanGagal.push(msg);
        checks.push({ kriteria: "IPK minimum", status: "fail", pesan: msg });
      }
    }
  } else {
    checks.push({
      kriteria: "IPK minimum",
      status: "pass",
      pesan: "Tidak mensyaratkan IPK minimum khusus.",
    });
  }

  // 5. Usia pada tanggal penutupan pendaftaran (opsional jika tanggal lahir belum diisi)
  const closeDate = formasi.index.tenggat_tutup || modelParams.tanggal_penutupan_default;
  if (!profile.tanggalLahir) {
    checks.push({
      kriteria: "Batas usia",
      status: "pass",
      pesan: `Rentang usia: ${formasi.detail.usia_min} sampai ${formasi.detail.usia_max} tahun (per ${closeDate}).`,
    });
  } else {
    const age = computeAgeAtDate(profile.tanggalLahir, closeDate);
    if (age === null) {
      const msg = "Tanggal lahir belum valid untuk menghitung usia saat penutupan.";
      alasanPerluDicek.push(msg);
      checks.push({ kriteria: "Batas usia", status: "check", pesan: msg });
    } else if (age >= formasi.detail.usia_min && age <= formasi.detail.usia_max) {
      checks.push({
        kriteria: "Batas usia",
        status: "pass",
        pesan: `Usia ${age} tahun pada ${closeDate} (rentang ${formasi.detail.usia_min} sampai ${formasi.detail.usia_max} tahun).`,
      });
    } else {
      const msg = `Usia ${age} tahun di luar rentang ${formasi.detail.usia_min} sampai ${formasi.detail.usia_max} tahun pada ${closeDate}.`;
      alasanGagal.push(msg);
      checks.push({ kriteria: "Batas usia", status: "fail", pesan: msg });
    }
  }

  // 6. Jenis formasi (gender, disabilitas, cumlaude, domisili)
  if (formasi.detail.gender_khusus !== "semua") {
    if (!profile.jenisKelamin) {
      checks.push({
        kriteria: "Syarat jenis kelamin",
        status: "check",
        pesan: `Formasi khusus ${formasi.detail.gender_khusus === "L" ? "Pria" : "Wanita"}.`,
      });
    } else if (profile.jenisKelamin !== formasi.detail.gender_khusus) {
      const msg = `Formasi khusus ${formasi.detail.gender_khusus === "L" ? "Pria" : "Wanita"}.`;
      alasanGagal.push(msg);
      checks.push({ kriteria: "Syarat jenis kelamin", status: "fail", pesan: msg });
    } else {
      checks.push({ kriteria: "Syarat jenis kelamin", status: "pass", pesan: "Sesuai syarat jenis kelamin." });
    }
  }

  if (formasi.index.jenis_formasi === "disabilitas" && profile.disabilitas) {
    checks.push({ kriteria: "Jalur afirmasi", status: "pass", pesan: "Sesuai jalur Penyandang Disabilitas." });
  } else if (formasi.index.jenis_formasi === "cumlaude" && profile.cumlaude) {
    checks.push({ kriteria: "Jalur afirmasi", status: "pass", pesan: "Sesuai jalur Lulusan Terbaik (Cumlaude)." });
  }

  if (formasi.detail.domisili_wajib.length > 0 && profile.domisiliProvinsi) {
    if (
      !formasi.detail.domisili_wajib.some(
        (prov) => normalizeText(prov) === normalizeText(profile.domisiliProvinsi)
      )
    ) {
      const msg = `Domisili ${profile.domisiliProvinsi} di luar cakupan formasi (${formasi.detail.domisili_wajib.join(", ")}).`;
      alasanGagal.push(msg);
      checks.push({ kriteria: "Domisili / daerah", status: "fail", pesan: msg });
    } else {
      checks.push({
        kriteria: "Domisili / daerah",
        status: "pass",
        pesan: `Sesuai cakupan daerah (${profile.domisiliProvinsi}).`,
      });
    }
  } else if (formasi.detail.domisili_wajib.length > 0) {
    checks.push({
      kriteria: "Domisili / daerah",
      status: "check",
      pesan: `Khusus domisili: ${formasi.detail.domisili_wajib.join(", ")}.`,
    });
  }

  // 7. Sertifikasi wajib (hanya memfilter bila pengguna mengisi daftar sertifikasi, atau tampilkan syaratnya)
  if (formasi.detail.sertifikasi_wajib.length > 0) {
    if (profile.sertifikasi.length === 0) {
      checks.push({
        kriteria: "Sertifikasi wajib",
        status: "check",
        pesan: `Membutuhkan sertifikasi wajib: ${formasi.detail.sertifikasi_wajib.join(", ")}.`,
      });
    } else {
      const owned = profile.sertifikasi.map(normalizeText);
      const missing = formasi.detail.sertifikasi_wajib.filter(
        (req) => !owned.some((own) => own.includes(normalizeText(req)) || normalizeText(req).includes(own))
      );
      if (missing.length === 0) {
        checks.push({
          kriteria: "Sertifikasi wajib",
          status: "pass",
          pesan: `Memiliki sertifikasi yang disyaratkan (${formasi.detail.sertifikasi_wajib.join(", ")}).`,
        });
      } else {
        const msg = `Membutuhkan sertifikasi wajib: ${missing.join(", ")}.`;
        alasanGagal.push(msg);
        checks.push({ kriteria: "Sertifikasi wajib", status: "fail", pesan: msg });
      }
    }
  }

  // Syarat khusus teks bebas dari normalizer
  if (formasi.detail.perlu_dicek_otomatis && formasi.detail.alasan_perlu_dicek.length > 0) {
    for (const reason of formasi.detail.alasan_perlu_dicek) {
      if (!alasanPerluDicek.includes(reason)) {
        alasanPerluDicek.push(reason);
      }
    }
    checks.push({
      kriteria: "Syarat khusus instansi",
      status: "check",
      pesan: formasi.detail.syarat_khusus_text || "Periksa pengumuman resmi instansi.",
    });
  }

  const status =
    alasanGagal.length > 0 ? "TIDAK_LOLOS" : alasanPerluDicek.length > 0 ? "PERLU_DICEK" : "LOLOS";

  return {
    status,
    prodiMatch,
    alasanGagal,
    alasanPerluDicek,
    checks,
  };
}

export function computePreferenceScore(
  profile: UserProfile,
  formasi: FormasiCombined,
  prodiMatch: ProdiMatchLevel,
  weights: PreferenceWeights
): number {
  const sLokasi = profile.preferensiLokasi.some(
    (loc) => normalizeText(loc) === normalizeText(formasi.index.lokasi_provinsi)
  )
    ? 1.0
    : profile.bersediaDiManaSaja
      ? 0.5
      : 0.0;

  const sInstansi =
    profile.preferensiInstansi.length === 0
      ? 0.6
      : profile.preferensiInstansi.some(
            (inst) => normalizeText(inst) === normalizeText(formasi.index.instansi)
          )
        ? 1.0
        : 0.15;

  const sProdi =
    prodiMatch === "persis"
      ? 1.0
      : prodiMatch === "mirip"
        ? 0.7
        : prodiMatch === "perlu_dicek"
          ? 0.4
          : 0.0;

  const avgSalary =
    formasi.index.gaji_min_juta !== null && formasi.index.gaji_max_juta !== null
      ? (formasi.index.gaji_min_juta + formasi.index.gaji_max_juta) / 2
      : null;
  const sGaji = avgSalary === null ? 0.5 : Math.min(1.0, Math.max(0.2, (avgSalary - 5.0) / 10.0));

  const totalWeight = weights.lokasi + weights.instansi + weights.prodi + weights.gaji || 1;
  const raw =
    (weights.lokasi * sLokasi +
      weights.instansi * sInstansi +
      weights.prodi * sProdi +
      weights.gaji * sGaji) /
    totalWeight;

  return Math.round(raw * 100);
}
