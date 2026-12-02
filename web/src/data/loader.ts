import type {
  DatasetMeta,
  FormasiCombined,
  FormasiDetail,
  FormasiIndexItem,
  ModelParamsConfig,
  PassingGradeConfig,
  ProdiMapConfig,
} from "../engine/types";

export interface HistoryPoint {
  tanggal: string;
  pelamar: number | null;
  submit: number | null;
}

export interface LoadedAppData {
  meta: DatasetMeta;
  formasi: FormasiCombined[];
  passingGrade: PassingGradeConfig;
  modelParams: ModelParamsConfig;
  prodiMap: ProdiMapConfig;
  historyByFormasi: Record<string, HistoryPoint[]>;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) {
    throw new Error(`Gagal memuat ${url} (HTTP ${res.status})`);
  }
  return (await res.json()) as T;
}

export async function loadInitialAppData(): Promise<LoadedAppData> {
  const [passingGrade, modelParams, prodiMap, indexPayload] = await Promise.all([
    fetchJson<PassingGradeConfig>("./config/passing_grade.json"),
    fetchJson<ModelParamsConfig>("./config/model_params.json"),
    fetchJson<ProdiMapConfig>("./config/prodi_map.json"),
    fetchJson<{ meta: DatasetMeta; items: FormasiIndexItem[] }>("./data/index.json"),
  ]);

  const uniqueSlugs = Array.from(new Set(indexPayload.items.map((it) => it.instansi_slug)));
  const shardResults = await Promise.all(
    uniqueSlugs.map(async (slug) => {
      try {
        return await fetchJson<{ instansi_slug: string; details: FormasiDetail[] }>(
          `./data/shards/${slug}.json`
        );
      } catch {
        return { instansi_slug: slug, details: [] };
      }
    })
  );

  const detailById = new Map<string, FormasiDetail>();
  for (const shard of shardResults) {
    for (const det of shard.details) {
      detailById.set(det.id, det);
    }
  }

  const formasi: FormasiCombined[] = indexPayload.items.map((idx) => {
    const det = detailById.get(idx.id) ?? {
      id: idx.id,
      instansi: idx.instansi,
      instansi_slug: idx.instansi_slug,
      prodi_mentah: idx.prodi_kanonik,
      prodi_kanonik: idx.prodi_kanonik,
      akreditasi_min: null,
      ipk_min: null,
      usia_min: 18,
      usia_max: 35,
      gender_khusus: "semua",
      domisili_wajib: [],
      sertifikasi_wajib: [],
      skb_tes_khusus: false,
      syarat_khusus_text: "",
      perlu_dicek_otomatis: true,
      alasan_perlu_dicek: ["Detail shard instansi tidak ditemukan; verifikasi di SSCASN."],
      url_sscasn: "https://sscasn.bkn.go.id/daftar-formasi",
      url_pengumuman: "",
      updated_at: idx.updated_at,
    };
    return { index: idx, detail: det };
  });

  // Load history snapshots for applicant trend charts if manifest exists.
  const historyByFormasi: Record<string, HistoryPoint[]> = {};
  try {
    const manifest = await fetchJson<{ snapshots: string[] }>("./data/history/manifest.json");
    const snaps = await Promise.all(
      manifest.snapshots.map((file) =>
        fetchJson<{
          tanggal: string;
          records: Record<string, { pelamar: number | null; submit: number | null }>;
        }>(`./data/history/${file}`)
      )
    );
    for (const snap of snaps) {
      for (const [id, rec] of Object.entries(snap.records)) {
        if (!historyByFormasi[id]) historyByFormasi[id] = [];
        historyByFormasi[id].push({
          tanggal: snap.tanggal,
          pelamar: rec.pelamar,
          submit: rec.submit,
        });
      }
    }
  } catch {
    // History snapshots are optional.
  }

  return {
    meta: indexPayload.meta,
    formasi,
    passingGrade,
    modelParams,
    prodiMap,
    historyByFormasi,
  };
}
