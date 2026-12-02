from __future__ import annotations

import csv
import json
import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from models import FormasiDetail, FormasiIndexItem

AMBIGUOUS_KEYWORDS = (
    "tinggi badan",
    "surat keterangan sehat",
    "toefl",
    "ielts",
    "tidak buta warna",
    "pengalaman kerja",
    "sertifikat",
    "str ",
    "belum menikah",
    "kesamaptaan",
)


def slugify(text: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return cleaned or "instansi-lain"


def load_prodi_map(prodi_map_path: Path) -> dict[str, tuple[str, str]]:
    data = json.loads(prodi_map_path.read_text(encoding="utf-8"))
    lookup: dict[str, tuple[str, str]] = {}
    for entry in data.get("entries", []):
        kanonik = entry["kanonik"].strip()
        lookup[kanonik.lower()] = (kanonik, "persis")
        for sin in entry.get("sinonim", []):
            lookup[sin.strip().lower()] = (kanonik, "persis")
        for ser in entry.get("serumpun", []):
            key = ser.strip().lower()
            if key not in lookup:
                lookup[key] = (kanonik, "mirip")
    return lookup


def normalize_prodi_list(raw_prodi: list[str], lookup: dict[str, tuple[str, str]]) -> tuple[list[str], list[str]]:
    kanonik_list: list[str] = []
    warnings: list[str] = []
    for item in raw_prodi:
        clean = item.strip()
        if not clean:
            continue
        hit = lookup.get(clean.lower())
        if hit:
            target = hit[0]
            if target not in kanonik_list:
                kanonik_list.append(target)
        else:
            if clean not in kanonik_list:
                kanonik_list.append(clean)
            warnings.append(f"Prodi '{clean}' belum ada di prodi_map.json; ditandai perlu dicek.")
    return kanonik_list, warnings


def _parse_int_opt(value: str | None) -> int | None:
    if value is None or not value.strip():
        return None
    return int(value.strip())


def _parse_float_opt(value: str | None) -> float | None:
    if value is None or not value.strip():
        return None
    return float(value.strip().replace(",", "."))


def _split_pipe(value: str | None) -> list[str]:
    if not value:
        return []
    return [part.strip() for part in value.split("|") if part.strip()]


def build_dataset_from_csv(
    csv_path: Path,
    prodi_map_path: Path,
    output_data_dir: Path,
    dataset_kind: str = "sample_reference",
    sumber_catatan: str = "",
    updated_at: str | None = None,
) -> dict[str, Any]:
    lookup = load_prodi_map(prodi_map_path)
    ts = updated_at or datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    snapshot_date = ts[:10]

    index_items: list[dict[str, Any]] = []
    shards: dict[str, list[dict[str, Any]]] = defaultdict(list)
    history_records: dict[str, dict[str, int | None]] = {}
    parse_warnings: list[str] = []

    with csv_path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row_num, row in enumerate(reader, start=2):
            try:
                instansi = row["instansi"].strip()
                instansi_slug = slugify(instansi)
                raw_prodi = _split_pipe(row.get("prodi"))
                prodi_kanonik, prodi_warn = normalize_prodi_list(raw_prodi, lookup)
                syarat_text = (row.get("syarat_khusus_text") or "").strip()

                alasan_dicek: list[str] = list(prodi_warn)
                lower_syarat = syarat_text.lower()
                if any(kw in lower_syarat for kw in AMBIGUOUS_KEYWORDS):
                    alasan_dicek.append(
                        "Memiliki syarat khusus di pengumuman instansi (mis. TOEFL, fisik, STR, atau berkas tambahan)."
                    )
                if not row.get("akreditasi_min", "").strip():
                    alasan_dicek.append("Syarat akreditasi minimum tidak tercantum di data ringkas.")

                item = FormasiIndexItem(
                    id=row["id"].strip(),
                    instansi=instansi,
                    instansi_slug=instansi_slug,
                    unit_kerja=row["unit_kerja"].strip(),
                    jabatan=row["jabatan"].strip(),
                    jenis_formasi=row["jenis_formasi"].strip().lower(),
                    lokasi_provinsi=row["lokasi_provinsi"].strip(),
                    lokasi_detail=row["lokasi_detail"].strip(),
                    jenjang=_split_pipe(row.get("jenjang")),
                    prodi_kanonik=prodi_kanonik,
                    kuota=int(row["kuota"].strip()),
                    pelamar=_parse_int_opt(row.get("pelamar")),
                    submit=_parse_int_opt(row.get("submit")),
                    gaji_min_juta=_parse_float_opt(row.get("gaji_min_juta")),
                    gaji_max_juta=_parse_float_opt(row.get("gaji_max_juta")),
                    tenggat_tutup=row["tenggat_tutup"].strip(),
                    updated_at=ts,
                )

                detail = FormasiDetail(
                    id=item.id,
                    instansi=instansi,
                    instansi_slug=instansi_slug,
                    prodi_mentah=raw_prodi,
                    prodi_kanonik=prodi_kanonik,
                    akreditasi_min=row.get("akreditasi_min", "").strip() or None,
                    ipk_min=_parse_float_opt(row.get("ipk_min")),
                    usia_min=int(row.get("usia_min", "18").strip() or "18"),
                    usia_max=int(row.get("usia_max", "35").strip() or "35"),
                    gender_khusus=(row.get("gender_khusus") or "semua").strip() or "semua",
                    domisili_wajib=_split_pipe(row.get("domisili_wajib")),
                    sertifikasi_wajib=_split_pipe(row.get("sertifikasi_wajib")),
                    skb_tes_khusus=(row.get("skb_tes_khusus", "").strip().lower() in {"true", "1", "ya"}),
                    syarat_khusus_text=syarat_text,
                    perlu_dicek_otomatis=bool(alasan_dicek),
                    alasan_perlu_dicek=alasan_dicek,
                    url_sscasn=(row.get("url_sscasn") or "https://sscasn.bkn.go.id/daftar-formasi").strip(),
                    url_pengumuman=(row.get("url_pengumuman") or "").strip(),
                    updated_at=ts,
                )

                index_items.append(item.to_dict())
                shards[instansi_slug].append(detail.to_dict())
                history_records[item.id] = {"pelamar": item.pelamar, "submit": item.submit}
            except Exception as exc:
                parse_warnings.append(f"Baris {row_num} gagal diparse: {exc}")

    shards_dir = output_data_dir / "shards"
    history_dir = output_data_dir / "history"
    shards_dir.mkdir(parents=True, exist_ok=True)
    history_dir.mkdir(parents=True, exist_ok=True)

    index_payload = {
        "meta": {
            "dataset_kind": dataset_kind,
            "sumber_catatan": sumber_catatan,
            "updated_at": ts,
            "total_formasi": len(index_items),
            "parse_warnings": parse_warnings,
        },
        "items": index_items,
    }
    (output_data_dir / "index.json").write_text(
        json.dumps(index_payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    for slug, details in shards.items():
        (shards_dir / f"{slug}.json").write_text(
            json.dumps({"instansi_slug": slug, "updated_at": ts, "details": details}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    history_payload = {
        "tanggal": snapshot_date,
        "updated_at": ts,
        "dataset_kind": dataset_kind,
        "records": history_records,
    }
    (history_dir / f"{snapshot_date}.json").write_text(
        json.dumps(history_payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    # Create 4-day trailing synthetic-free history index manifest so UI can render trend if multiple snapshots exist.
    snapshots = sorted(p.name for p in history_dir.glob("*.json") if p.name != "manifest.json")
    (history_dir / "manifest.json").write_text(
        json.dumps({"snapshots": snapshots}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    return index_payload["meta"]
