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
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Gagal memuat ${url} (HTTP ${res.status})`);
  }
  return (await res.json()) as T;
}

const shardCache = new Map<string, Promise<Map<string, FormasiDetail>>>();
let historyPromise: Promise<Record<string, HistoryPoint[]>> | null = null;

export function createDefaultDetail(idx: FormasiIndexItem): FormasiDetail {
  return {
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
    syarat_khusus_text:
      "Diekstrak dari dokumen pengumuman resmi CPNS 2026. Verifikasi syarat lengkap (IPK, akreditasi, berkas khusus) di portal SSCASN dan pengumuman resmi instansi.",
    perlu_dicek_otomatis: false,
    alasan_perlu_dicek: [],
    url_sscasn: "https://sscasn.bkn.go.id/daftar-formasi/",
    url_pengumuman: "",
    updated_at: idx.updated_at,
  };
}

export function loadShardDetail(
  instansiSlug: string,
  formasiId: string
): Promise<FormasiDetail | null> {
  let promise = shardCache.get(instansiSlug);
  if (!promise) {
    promise = fetchJson<{ instansi_slug: string; details: FormasiDetail[] }>(
      `./data/shards/${instansiSlug}.json`
    )
      .then((shard) => {
        const map = new Map<string, FormasiDetail>();
        for (const det of shard.details) {
          map.set(det.id, det);
        }
        return map;
      })
      .catch(() => new Map<string, FormasiDetail>());
    shardCache.set(instansiSlug, promise);
  }
  return promise.then((map) => map.get(formasiId) ?? null);
}

export function loadHistoryMap(): Promise<Record<string, HistoryPoint[]>> {
  if (!historyPromise) {
    historyPromise = (async () => {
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
      return historyByFormasi;
    })();
  }
  return historyPromise;
}

export async function loadInitialAppData(): Promise<LoadedAppData> {
  const [passingGrade, modelParams, prodiMap, indexPayload] = await Promise.all([
    fetchJson<PassingGradeConfig>("./config/passing_grade.json"),
    fetchJson<ModelParamsConfig>("./config/model_params.json"),
    fetchJson<ProdiMapConfig>("./config/prodi_map.json"),
    fetchJson<{ meta: DatasetMeta; items: FormasiIndexItem[] }>("./data/index.json"),
  ]);

  const formasi: FormasiCombined[] = indexPayload.items.map((idx) => ({
    index: idx,
    detail: createDefaultDetail(idx),
  }));

  return {
    meta: indexPayload.meta,
    formasi,
    passingGrade,
    modelParams,
    prodiMap,
    historyByFormasi: {},
  };
}
