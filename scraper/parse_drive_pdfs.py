from __future__ import annotations

import json
import re
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from models import FormasiDetail, FormasiIndexItem
from normalizer import load_prodi_map, normalize_prodi_list, slugify

ROOT_DIR = Path(__file__).resolve().parent.parent
CACHE_DIR = Path(__file__).resolve().parent / ".cache"
TXT_DIR = CACHE_DIR / "txt"
PRODI_MAP_PATH = ROOT_DIR / "config" / "prodi_map.json"
OUTPUT_DATA_DIR = ROOT_DIR / "data"

TENGGAT_RESMI_2026 = "2026-12-21"

# Keyword-to-province mapping covering all 38 Indonesian provinces and major cities/regencies.
PROVINCE_KEYWORDS: list[tuple[str, str]] = [
    ("papua barat daya", "Papua Barat Daya"),
    ("sorong", "Papua Barat Daya"),
    ("raja ampat", "Papua Barat Daya"),
    ("papua selatan", "Papua Selatan"),
    ("merauke", "Papua Selatan"),
    ("papua tengah", "Papua Tengah"),
    ("nabire", "Papua Tengah"),
    ("mimika", "Papua Tengah"),
    ("timika", "Papua Tengah"),
    ("papua pegunungan", "Papua Pegunungan"),
    ("jayawijaya", "Papua Pegunungan"),
    ("wamena", "Papua Pegunungan"),
    ("papua barat", "Papua Barat"),
    ("manokwari", "Papua Barat"),
    ("fakfak", "Papua Barat"),
    ("jayapura", "Papua"),
    ("biak", "Papua"),
    ("papua", "Papua"),
    ("maluku utara", "Maluku Utara"),
    ("ternate", "Maluku Utara"),
    ("tidore", "Maluku Utara"),
    ("sofifi", "Maluku Utara"),
    ("halmahera", "Maluku Utara"),
    ("ambon", "Maluku"),
    ("tual", "Maluku"),
    ("maluku", "Maluku"),
    ("nusa tenggara timur", "Nusa Tenggara Timur"),
    ("kupang", "Nusa Tenggara Timur"),
    ("flores", "Nusa Tenggara Timur"),
    ("sumba", "Nusa Tenggara Timur"),
    ("ende", "Nusa Tenggara Timur"),
    ("maumere", "Nusa Tenggara Timur"),
    ("ntt", "Nusa Tenggara Timur"),
    ("nusa tenggara barat", "Nusa Tenggara Barat"),
    ("mataram", "Nusa Tenggara Barat"),
    ("lombok", "Nusa Tenggara Barat"),
    ("bima", "Nusa Tenggara Barat"),
    ("sumbawa", "Nusa Tenggara Barat"),
    ("ntb", "Nusa Tenggara Barat"),
    ("denpasar", "Bali"),
    ("badung", "Bali"),
    ("singaraja", "Bali"),
    ("buleleng", "Bali"),
    ("gianyar", "Bali"),
    ("bali", "Bali"),
    ("kalimantan utara", "Kalimantan Utara"),
    ("tarakan", "Kalimantan Utara"),
    ("bulungan", "Kalimantan Utara"),
    ("nunukan", "Kalimantan Utara"),
    ("kalimantan timur", "Kalimantan Timur"),
    ("samarinda", "Kalimantan Timur"),
    ("balikpapan", "Kalimantan Timur"),
    ("bontang", "Kalimantan Timur"),
    ("kutai", "Kalimantan Timur"),
    ("ikn", "Kalimantan Timur"),
    ("nusantara", "Kalimantan Timur"),
    ("kalimantan selatan", "Kalimantan Selatan"),
    ("banjarmasin", "Kalimantan Selatan"),
    ("banjarbaru", "Kalimantan Selatan"),
    ("kalimantan tengah", "Kalimantan Tengah"),
    ("palangka raya", "Kalimantan Tengah"),
    ("palangkaraya", "Kalimantan Tengah"),
    ("kotawaringin", "Kalimantan Tengah"),
    ("kalimantan barat", "Kalimantan Barat"),
    ("pontianak", "Kalimantan Barat"),
    ("singkawang", "Kalimantan Barat"),
    ("sintang", "Kalimantan Barat"),
    ("ketapang", "Kalimantan Barat"),
    ("sulawesi utara", "Sulawesi Utara"),
    ("manado", "Sulawesi Utara"),
    ("bitung", "Sulawesi Utara"),
    ("tomohon", "Sulawesi Utara"),
    ("minahasa", "Sulawesi Utara"),
    ("gorontalo", "Gorontalo"),
    ("sulawesi tengah", "Sulawesi Tengah"),
    ("palu", "Sulawesi Tengah"),
    ("poso", "Sulawesi Tengah"),
    ("luwuk", "Sulawesi Tengah"),
    ("sulawesi barat", "Sulawesi Barat"),
    ("mamuju", "Sulawesi Barat"),
    ("majene", "Sulawesi Barat"),
    ("polewali", "Sulawesi Barat"),
    ("sulawesi selatan", "Sulawesi Selatan"),
    ("makassar", "Sulawesi Selatan"),
    ("parepare", "Sulawesi Selatan"),
    ("palopo", "Sulawesi Selatan"),
    ("gowa", "Sulawesi Selatan"),
    ("bone", "Sulawesi Selatan"),
    ("sulawesi tenggara", "Sulawesi Tenggara"),
    ("kendari", "Sulawesi Tenggara"),
    ("baubau", "Sulawesi Tenggara"),
    ("kolaka", "Sulawesi Tenggara"),
    ("kepulauan riau", "Kepulauan Riau"),
    ("batam", "Kepulauan Riau"),
    ("tanjungpinang", "Kepulauan Riau"),
    ("tanjung pinang", "Kepulauan Riau"),
    ("bintan", "Kepulauan Riau"),
    ("natuna", "Kepulauan Riau"),
    ("kepulauan bangka belitung", "Kepulauan Bangka Belitung"),
    ("bangka belitung", "Kepulauan Bangka Belitung"),
    ("pangkalpinang", "Kepulauan Bangka Belitung"),
    ("pangkal pinang", "Kepulauan Bangka Belitung"),
    ("belitung", "Kepulauan Bangka Belitung"),
    ("aceh", "Aceh"),
    ("lhokseumawe", "Aceh"),
    ("langsa", "Aceh"),
    ("meulaboh", "Aceh"),
    ("sumatera utara", "Sumatera Utara"),
    ("medan", "Sumatera Utara"),
    ("pematangsiantar", "Sumatera Utara"),
    ("binjai", "Sumatera Utara"),
    ("deli serdang", "Sumatera Utara"),
    ("padangsidimpuan", "Sumatera Utara"),
    ("sibolga", "Sumatera Utara"),
    ("nias", "Sumatera Utara"),
    ("sumatera barat", "Sumatera Barat"),
    ("padang", "Sumatera Barat"),
    ("bukittinggi", "Sumatera Barat"),
    ("payakumbuh", "Sumatera Barat"),
    ("solok", "Sumatera Barat"),
    ("batusangkar", "Sumatera Barat"),
    ("riau", "Riau"),
    ("pekanbaru", "Riau"),
    ("dumai", "Riau"),
    ("bengkalis", "Riau"),
    ("jambi", "Jambi"),
    ("kerinci", "Jambi"),
    ("sumatera selatan", "Sumatera Selatan"),
    ("palembang", "Sumatera Selatan"),
    ("lubuklinggau", "Sumatera Selatan"),
    ("prabumulih", "Sumatera Selatan"),
    ("bengkulu", "Bengkulu"),
    ("curup", "Bengkulu"),
    ("lampung", "Lampung"),
    ("metro", "Lampung"),
    ("banten", "Banten"),
    ("serang", "Banten"),
    ("tangerang", "Banten"),
    ("cilegon", "Banten"),
    ("lebak", "Banten"),
    ("pandeglang", "Banten"),
    ("di yogyakarta", "DI Yogyakarta"),
    ("d.i. yogyakarta", "DI Yogyakarta"),
    ("yogyakarta", "DI Yogyakarta"),
    ("sleman", "DI Yogyakarta"),
    ("bantul", "DI Yogyakarta"),
    ("kulon progo", "DI Yogyakarta"),
    ("gunungkidul", "DI Yogyakarta"),
    ("jawa timur", "Jawa Timur"),
    ("surabaya", "Jawa Timur"),
    ("malang", "Jawa Timur"),
    ("jember", "Jawa Timur"),
    ("kediri", "Jawa Timur"),
    ("madiun", "Jawa Timur"),
    ("banyuwangi", "Jawa Timur"),
    ("sidoarjo", "Jawa Timur"),
    ("gresik", "Jawa Timur"),
    ("tulungagung", "Jawa Timur"),
    ("ponorogo", "Jawa Timur"),
    ("madura", "Jawa Timur"),
    ("pamekasan", "Jawa Timur"),
    ("pasuruan", "Jawa Timur"),
    ("blitar", "Jawa Timur"),
    ("jawa tengah", "Jawa Tengah"),
    ("semarang", "Jawa Tengah"),
    ("surakarta", "Jawa Tengah"),
    ("solo", "Jawa Tengah"),
    ("purwokerto", "Jawa Tengah"),
    ("banyumas", "Jawa Tengah"),
    ("salatiga", "Jawa Tengah"),
    ("pekalongan", "Jawa Tengah"),
    ("tegal", "Jawa Tengah"),
    ("magelang", "Jawa Tengah"),
    ("kudus", "Jawa Tengah"),
    ("cilacap", "Jawa Tengah"),
    ("kebumen", "Jawa Tengah"),
    ("jawa barat", "Jawa Barat"),
    ("bandung", "Jawa Barat"),
    ("bogor", "Jawa Barat"),
    ("depok", "Jawa Barat"),
    ("bekasi", "Jawa Barat"),
    ("cirebon", "Jawa Barat"),
    ("tasikmalaya", "Jawa Barat"),
    ("sukabumi", "Jawa Barat"),
    ("garut", "Jawa Barat"),
    ("karawang", "Jawa Barat"),
    ("cianjur", "Jawa Barat"),
    ("sumedang", "Jawa Barat"),
    ("indramayu", "Jawa Barat"),
    ("purwakarta", "Jawa Barat"),
    ("dki jakarta", "DKI Jakarta"),
    ("jakarta", "DKI Jakarta"),
    ("pusat", "DKI Jakarta"),
]

JENJANG_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bS[\s-]*2\b|\bMAGISTER\b|\bPASCA\s*SARJANA\b", re.I), "S2"),
    (re.compile(r"\bPROFESI\b|\bNERS\b|\bDOKTER\b|\bAPOTEKER\b", re.I), "Profesi"),
    (re.compile(r"\bS[\s-]*1\b|\bSARJANA\b", re.I), "S1"),
    (re.compile(r"\bD[\s-]*(?:IV|4)\b|\bDIPLOMA\s*IV\b", re.I), "D4"),
    (re.compile(r"\bD[\s-]*(?:III|3|111)\b|\bDIPLOMA\s*III\b", re.I), "D3"),
    (re.compile(r"\bD[\s-]*(?:II|2)\b|\bDIPLOMA\s*II\b", re.I), "D2"),
    (re.compile(r"\bD[\s-]*(?:I|1)\b|\bDIPLOMA\s*I\b", re.I), "D1"),
    (re.compile(r"\bSMA\b|\bSMK\b|\bSLTA\b|\bMADRASAH\s+ALIYAH\b", re.I), "SMA/SMK"),
]


def detect_province(text: str) -> str:
    low = text.lower()
    for kw, prov in PROVINCE_KEYWORDS:
        if re.search(rf"\b{re.escape(kw)}\b", low):
            return prov
    return "DKI Jakarta" if "sekretariat" in low or "direktorat jenderal" in low else "Nasional"


def extract_jenjang_and_prodi(qual_text: str) -> tuple[list[str], list[str]]:
    clean = re.sub(r"\s+", " ", qual_text).strip()
    # Strip trailing quota numbers, dashes, and unit names after double-space or repeated dashes/digits.
    clean = re.sub(r"\s+(?:-\s+){1,}.*$", "", clean)
    clean = re.sub(r"\s+\d{1,4}\s+\d{1,4}\b.*$", "", clean)

    jenjang: list[str] = []
    for pat, label in JENJANG_PATTERNS:
        if pat.search(clean) and label not in jenjang:
            jenjang.append(label)
    if not jenjang:
        jenjang = ["S1"]

    raw_parts = re.split(r"[;/|,]", clean)
    prodi_list: list[str] = []
    for part in raw_parts:
        p = part.strip()
        # Drop leading unit/polda noise before a degree token if present.
        deg_m = re.search(
            r"\b(?:S[\s-]*[12]|D[\s-]*(?:IV|III|II|I|111|[1-4])|DIPLOMA\s*(?:IV|III|II|I)|PROFESI)\s+(.+)$",
            p,
            flags=re.I,
        )
        if deg_m:
            p = deg_m.group(1)
        p = re.sub(r"\s+\d+$", "", p)
        p = re.sub(r"\s+", " ", p).strip(" .,-*")
        if (
            len(p) >= 3
            and not p.isdigit()
            and p.lower() not in {"dan", "atau", "setara", "s-1", "d-iii", "d-iv", "s-2"}
            and not re.match(r"^(?:kementerian|badan|sekolah|sekretariat|direktorat)\b", p, re.I)
            and p not in prodi_list
        ):
            prodi_list.append(p)
        if len(prodi_list) >= 10:
            break
    if not prodi_list:
        prodi_list = ["SMA/SMK Sederajat"] if "SMA/SMK" in jenjang else ["Sesuai Kualifikasi Pengumuman"]
    return jenjang, prodi_list


def clean_instansi_name(folder_name: str) -> str:
    name = re.sub(r"^\d+\s+", "", folder_name).strip()
    name = re.sub(r"\s*\([^)]+\)\s*$", "", name).strip()
    return name


def parse_kemenag_or_kemenhut(
    txt: str, instansi: str, file_id: str, max_rows: int = 2000
) -> list[dict[str, Any]]:
    """Parses columnar tables of shape: NO | JABATAN | Umum | Disabilitas | Putra/i Papua | UNIT | KUALIFIKASI."""
    rows: list[dict[str, Any]] = []
    lines = txt.splitlines()
    # Find column boundaries from header line containing JABATAN and UNIT PENEMPATAN and KUALIFIKASI
    col_unit = 0
    col_qual = 0
    col_umum = 0
    for line in lines[:200]:
        if re.search(r"JABATAN", line, re.I) and re.search(r"UNIT\s+PENEMPATAN", line, re.I) and re.search(r"KUALIFIKASI", line, re.I):
            col_umum = line.lower().find("umum")
            col_unit = line.lower().find("unit penempatan")
            col_qual = line.lower().find("kualifikasi")
            break
    if col_unit <= 0 or col_qual <= col_unit:
        return rows

    current: dict[str, Any] | None = None

    def flush() -> None:
        nonlocal current
        if not current:
            return
        jab = re.sub(r"\s+", " ", " ".join(current["jab"])).strip()
        unit = re.sub(r"\s+", " ", " ".join(current["unit"])).strip()
        qual = re.sub(r"\s+", " ", " ".join(current["qual"])).strip()
        if jab and current["kuota"] > 0:
            rows.append(
                {
                    "instansi": instansi,
                    "jabatan": jab,
                    "unit_kerja": unit or instansi,
                    "lokasi_raw": unit,
                    "qual": qual,
                    "kuota": current["kuota"],
                    "jenis_formasi": current["jenis"],
                    "file_id": file_id,
                }
            )
        current = None

    for line in lines:
        if not line.strip():
            continue
        if re.search(r"(?i)RINCIAN\s+KEBUTUHAN|KEMENTERIAN\s+AGAMA\s+TAHUN|UNIT\s+PENEMPATAN|KUALIFIKASI\s+PENDIDIKAN|JUMLAH\s+SELURUHNYA", line):
            continue
        m = re.match(r"^\s*(\d{1,5})\s{2,}(.+)$", line)
        # Ensure the number is in the left margin (col < 10)
        if m and (len(line) - len(line.lstrip())) < 10:
            flush()
            if len(rows) >= max_rows:
                break
            left = line[: max(0, col_umum - 4)]
            mid = line[max(0, col_umum - 4) : max(0, col_unit - 6)]
            unit_part = line[max(0, col_unit - 6) : max(0, col_qual - 14)]
            qual_part = line[max(0, col_qual - 14) :]

            jab_text = re.sub(r"^\s*\d{1,5}\s+", "", left)
            jab_text = re.sub(r"\s+\d+$", "", jab_text).strip()
            nums = [int(n.replace(".", "")) for n in re.findall(r"\b\d+\b", mid)]
            kuota = sum(nums) if nums else 1
            jenis = "umum"
            if len(nums) == 1 and re.search(r"^\s{8,}\d", mid):
                jenis = "disabilitas"
            current = {
                "jab": [jab_text] if jab_text else [],
                "unit": [unit_part.strip()] if unit_part.strip() else [],
                "qual": [qual_part.strip()] if qual_part.strip() else [],
                "kuota": kuota,
                "jenis": jenis,
            }
        elif current is not None:
            left = line[: max(0, col_umum - 4)].strip()
            unit_part = line[max(0, col_unit - 6) : max(0, col_qual - 14)].strip()
            qual_part = line[max(0, col_qual - 14) :].strip()
            if left and not re.match(r"^-\d+-$", left) and not left.isdigit():
                current["jab"].append(left)
            if unit_part:
                current["unit"].append(unit_part)
            if qual_part:
                current["qual"].append(qual_part)

    flush()
    return rows


def parse_bps(txt: str, instansi: str, file_id: str, max_rows: int = 2000) -> list[dict[str, Any]]:
    """Parses BPS Rincian Alokasi Kebutuhan CPNS 2026."""
    rows: list[dict[str, Any]] = []
    lines = txt.splitlines()
    col_qual = 11
    col_loc = 90
    col_unit = 135
    for line in lines[:40]:
        if "KUALIFIKASI PENDIDIKAN" in line:
            col_qual = max(8, line.find("KUALIFIKASI") - 8)
        if "LOKASI" in line and "UNIT" in line:
            col_loc = max(60, line.find("LOKASI") - 4)
            col_unit = max(100, line.find("UNIT") - 12)
            break

    current: dict[str, Any] | None = None

    def flush() -> None:
        nonlocal current
        if not current:
            return
        jab = re.sub(r"\s+", " ", " ".join(current["jab"])).strip()
        qual = re.sub(r"\s+", " ", " ".join(current["qual"])).strip()
        loc = re.sub(r"\s+", " ", " ".join(current["loc"])).strip()
        unit = re.sub(r"\s+", " ", " ".join(current["unit"])).strip()
        if jab and current["kuota"] > 0:
            rows.append(
                {
                    "instansi": instansi,
                    "jabatan": jab,
                    "unit_kerja": unit or instansi,
                    "lokasi_raw": f"{loc} {unit}",
                    "qual": qual,
                    "kuota": current["kuota"],
                    "jenis_formasi": "umum",
                    "file_id": file_id,
                }
            )
        current = None

    for line in lines:
        if not line.strip():
            continue
        if re.search(r"(?i)RINCIAN\s+ALOKASI|JUMLAH\s+SELURUHNYA|Lampiran\s+1|Nomor\s*:|Tanggal\s*:|JENIS\s+KEBUTUHAN|KUALIFIKASI\s+PENDIDIKAN|\(1\)\s+\(2\)", line):
            continue
        if re.match(r"^\s*-\d+-\s*$", line):
            continue
        m = re.match(r"^\s*(\d{1,4})\s+", line)
        if m and (len(line) - len(line.lstrip())) < 5:
            # Check if line has a quota number in the middle-right area
            mid = line[col_loc:col_unit]
            nums = [int(n.replace(".", "")) for n in re.findall(r"\b\d+\b", mid)]
            if nums:
                flush()
                if len(rows) >= max_rows:
                    break
                kuota = nums[-1]  # TOTAL column is rightmost number before UNIT
                loc_text = re.sub(r"\b\d+\b|-", "", mid).strip()
                jab_text = line[m.end() : col_qual].strip()
                qual_text = line[col_qual:col_loc].strip()
                unit_text = line[col_unit:].strip()
                current = {
                    "jab": [jab_text] if jab_text else [],
                    "qual": [qual_text] if qual_text else [],
                    "loc": [loc_text] if loc_text else [],
                    "unit": [unit_text] if unit_text else [],
                    "kuota": kuota,
                }
                continue
        if current is not None:
            jab_t = line[:col_qual].strip()
            qual_t = line[col_qual:col_loc].strip()
            unit_t = line[col_unit:].strip()
            if jab_t and not jab_t.isdigit():
                current["jab"].append(jab_t)
            if qual_t:
                current["qual"].append(qual_t)
            if unit_t:
                current["unit"].append(unit_t)
    flush()
    return rows


def parse_generic_summary_instansi(
    txt: str, instansi: str, file_id: str, max_rows: int = 300
) -> list[dict[str, Any]]:
    """Extracts numbered formation lines with explicit education prefix (S-1/D-IV/D-III/S-2/SMA) and quota."""
    rows: list[dict[str, Any]] = []
    # Match blocks starting with row number + Jabatan title + education keyword + integer quota
    pattern = re.compile(
        r"(?m)^\s*(\d{1,4})\.?\s+([A-Z][A-Za-z0-9/(),\-\s]{4,65}?)\s{2,}(.{10,220}?(?:S-1|S-2|D-IV|D-III|D-111|SMA|SMK|SLTA|Profesi).{0,180})$"
    )
    seen: set[tuple[str, str]] = set()
    for m in pattern.finditer(txt):
        jab = re.sub(r"\s+", " ", m.group(2)).strip()
        rest = m.group(3)
        if re.search(r"(?i)^(nomor|lampiran|bab|pasal|ketentuan|persyaratan|jadwal|tahapan)", jab):
            continue
        nums = [int(n.replace(".", "")) for n in re.findall(r"(?<![A-Za-z0-9-])(\d{1,4})(?!\d|%)", rest)]
        # Filter out degree numbers like 1, 2, 3, 4 when preceded by S- or D-
        kuota_candidates = [n for n in nums if 1 <= n <= 2000]
        kuota = kuota_candidates[-1] if kuota_candidates else 1
        key = (jab.lower(), rest[:40].lower())
        if key in seen:
            continue
        seen.add(key)
        rows.append(
            {
                "instansi": instansi,
                "jabatan": jab,
                "unit_kerja": instansi,
                "lokasi_raw": rest,
                "qual": rest,
                "kuota": kuota,
                "jenis_formasi": "umum",
                "file_id": file_id,
            }
        )
        if len(rows) >= max_rows:
            break
    return rows


def main() -> int:
    summary = json.loads((CACHE_DIR / "pdf_summary.json").read_text(encoding="utf-8"))
    prodi_lookup = load_prodi_map(PRODI_MAP_PATH)

    by_inst: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for rec in summary:
        by_inst[rec["instansi_folder"]].append(rec)

    extracted_raw: list[dict[str, Any]] = []
    stats: dict[str, int] = {}

    for folder, files in sorted(by_inst.items()):
        instansi = clean_instansi_name(folder)
        # Pick largest text file for this instansi
        best_file = None
        best_size = 0
        for f in files:
            tp = TXT_DIR / f"{f['file_id']}.txt"
            sz = tp.stat().st_size if tp.exists() else 0
            if sz > best_size:
                best_size = sz
                best_file = f
        if not best_file or best_size < 2000:
            stats[instansi] = 0
            continue

        txt = (TXT_DIR / f"{best_file['file_id']}.txt").read_text(encoding="utf-8", errors="replace")
        fid = best_file["file_id"]

        if "Agama" in instansi or "Kehutanan" in instansi:
            rows = parse_kemenag_or_kemenhut(txt, instansi, fid, max_rows=350)
        elif "Badan Pusat Statistik" in instansi:
            rows = parse_bps(txt, instansi, fid, max_rows=350)
        else:
            rows = parse_generic_summary_instansi(txt, instansi, fid, max_rows=200)

        stats[instansi] = len(rows)
        extracted_raw.extend(rows)

    ts = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    snapshot_date = ts[:10]

    index_items: list[dict[str, Any]] = []
    shards: dict[str, list[dict[str, Any]]] = defaultdict(list)
    history_records: dict[str, dict[str, int | None]] = {}
    parse_warnings: list[str] = []

    for idx_num, r in enumerate(extracted_raw, start=1):
        instansi = r["instansi"]
        slug = slugify(instansi)
        jenjang, prodi_raw = extract_jenjang_and_prodi(r["qual"])
        prodi_kanonik, _ = normalize_prodi_list(prodi_raw, prodi_lookup)
        prov = detect_province(r["lokasi_raw"])
        formasi_id = f"{slug[:18]}-{idx_num:04d}"
        drive_url = f"https://drive.google.com/file/d/{r['file_id']}/view"

        try:
            item = FormasiIndexItem(
                id=formasi_id,
                instansi=instansi,
                instansi_slug=slug,
                unit_kerja=r["unit_kerja"][:160],
                jabatan=r["jabatan"][:120],
                jenis_formasi=r["jenis_formasi"],
                lokasi_provinsi=prov,
                lokasi_detail=r["unit_kerja"][:90] if r["unit_kerja"] else prov,
                jenjang=jenjang,
                prodi_kanonik=prodi_kanonik[:10],
                kuota=max(1, int(r["kuota"])),
                pelamar=None,
                submit=None,
                gaji_min_juta=None,
                gaji_max_juta=None,
                tenggat_tutup=TENGGAT_RESMI_2026,
                updated_at=ts,
            )
            detail = FormasiDetail(
                id=formasi_id,
                instansi=instansi,
                instansi_slug=slug,
                prodi_mentah=prodi_raw[:12],
                prodi_kanonik=prodi_kanonik[:10],
                akreditasi_min=None,
                ipk_min=None,
                usia_min=18,
                usia_max=35,
                gender_khusus="semua",
                domisili_wajib=[],
                sertifikasi_wajib=[],
                skb_tes_khusus=False,
                syarat_khusus_text="Diekstrak dari PDF pengumuman resmi CPNS 2026. Verifikasi syarat lengkap (IPK, akreditasi, berkas khusus) pada tautan pengumuman PDF.",
                perlu_dicek_otomatis=False,
                alasan_perlu_dicek=[],
                url_sscasn="https://sscasn.bkn.go.id/daftar-formasi/",
                url_pengumuman=drive_url,
                updated_at=ts,
            )
            index_items.append(item.to_dict())
            shards[slug].append(detail.to_dict())
            history_records[formasi_id] = {"pelamar": None, "submit": None}
        except Exception as exc:
            parse_warnings.append(f"{instansi} #{idx_num}: {exc}")

    # Clean old shards before writing fresh real data
    shards_dir = OUTPUT_DATA_DIR / "shards"
    history_dir = OUTPUT_DATA_DIR / "history"
    shards_dir.mkdir(parents=True, exist_ok=True)
    history_dir.mkdir(parents=True, exist_ok=True)
    for old in shards_dir.glob("*.json"):
        old.unlink()

    index_payload = {
        "meta": {
            "dataset_kind": "public_scrape",
            "sumber_catatan": (
                "Diekstrak dari PDF pengumuman resmi CPNS 2026 (folder Google Drive 22 instansi). "
                "Jumlah pelamar/submit belum tersedia di PDF pengumuman sehingga rasio peluang memakai estimasi fallback sampai data pelamar dirilis BKN."
            ),
            "updated_at": ts,
            "total_formasi": len(index_items),
            "parse_warnings": parse_warnings[:25],
        },
        "items": index_items,
    }
    (OUTPUT_DATA_DIR / "index.json").write_text(
        json.dumps(index_payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    for slug, details in shards.items():
        (shards_dir / f"{slug}.json").write_text(
            json.dumps({"instansi_slug": slug, "updated_at": ts, "details": details}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
    (history_dir / f"{snapshot_date}.json").write_text(
        json.dumps(
            {"tanggal": snapshot_date, "updated_at": ts, "dataset_kind": "public_scrape", "records": history_records},
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    snaps = sorted(p.name for p in history_dir.glob("*.json") if p.name != "manifest.json")
    (history_dir / "manifest.json").write_text(json.dumps({"snapshots": snaps}, indent=2), encoding="utf-8")

    print(f"TOTAL EXTRACTED: {len(index_items)} formasi across {len([k for k, v in stats.items() if v > 0])} instansi")
    for k, v in sorted(stats.items()):
        print(f"  {v:4d} | {k}")
    prov_counts: dict[str, int] = defaultdict(int)
    for it in index_items:
        prov_counts[it["lokasi_provinsi"]] += 1
    print(f"PROVINCES COVERED: {len(prov_counts)}")
    for p, c in sorted(prov_counts.items(), key=lambda x: -x[1])[:15]:
        print(f"  {c:4d} | {p}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
