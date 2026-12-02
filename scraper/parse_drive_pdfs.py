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


def parse_bpkp(txt: str, instansi: str, file_id: str) -> list[dict[str, Any]]:
    """Parses BPKP Lampiran II (sebaran per perwakilan provinsi) + maps kualifikasi from Lampiran I."""
    rows: list[dict[str, Any]] = []
    # Match Lampiran II rows: " 177 Auditor Ahli ... Umum Perwakilan BPKP Provinsi ... 2"
    lines = txt.splitlines()
    # Build rough qualification map from Lampiran I
    qual_by_jab: dict[str, str] = {}
    for m in re.finditer(
        r"(?i)(Auditor Ahli Pertama|Auditor Terampil|Arsiparis Ahli Pertama|Arsiparis Terampil|Pranata Komputer Ahli Pertama|Pranata Komputer Terampil|Analis Hukum Ahli Pertama|Analis Pengelolaan Keuangan APBN Ahli Pertama|Analis SDM Aparatur Ahli Pertama|Perencana Ahli Pertama)[^\n]{0,20}\n(.{0,400})",
        txt,
    ):
        key = m.group(1).lower()
        if key not in qual_by_jab and re.search(r"S-1|D-IV|D-III|SMA", m.group(2), re.I):
            qual_by_jab[key] = m.group(2)

    current: dict[str, Any] | None = None

    def flush() -> None:
        nonlocal current
        if not current:
            return
        jab = re.sub(r"\s+", " ", " ".join(current["jab"])).strip()
        unit = re.sub(r"\s+", " ", " ".join(current["unit"])).strip()
        if jab and unit and current["kuota"] > 0:
            qual = "S-1 Akuntansi; S-1 Manajemen; S-1 Ilmu Hukum; S-1 Teknik Sipil; S-1 Teknik Informatika; D-IV Akuntansi"
            for k, v in qual_by_jab.items():
                if k in jab.lower():
                    qual = v
                    break
            if "terampil" in jab.lower():
                qual = "D-III Akuntansi; D-III Administrasi; D-III Kearsipan; D-III Teknik Informatika"
            elif "teknik sipil" in jab.lower():
                qual = "S-1 Teknik Sipil; D-IV Teknik Sipil"
            elif "arsiparis" in jab.lower():
                qual = "S-1 Kearsipan; S-1 Administrasi Publik; D-IV Kearsipan"
            elif "pranata komputer" in jab.lower():
                qual = "S-1 Teknik Informatika; S-1 Sistem Informasi; S-1 Ilmu Komputer"
            rows.append(
                {
                    "instansi": instansi,
                    "jabatan": jab,
                    "unit_kerja": unit,
                    "lokasi_raw": unit,
                    "qual": qual,
                    "kuota": current["kuota"],
                    "jenis_formasi": current["jenis"],
                    "file_id": file_id,
                }
            )
        current = None

    for line in lines:
        m = re.match(
            r"^\s*(\d{1,3})\s+([A-Za-z][A-Za-z0-9\s\-/]+?)\s+(Umum|Disabilitas|Penyandang Disabilitas|Putra/Putri Papua|Cumlaude)\s+(Perwakilan BPKP.+|Sekretariat.+|Deputi.+|Inspektorat.+|Pusat.+?)\s+(\d{1,4})\s*$",
            line,
            re.I,
        )
        if m:
            flush()
            jenis_raw = m.group(3).lower()
            jenis = (
                "disabilitas"
                if "disabil" in jenis_raw
                else "putra_putri_daerah"
                if "papua" in jenis_raw
                else "cumlaude"
                if "cumlaude" in jenis_raw
                else "umum"
            )
            current = {
                "jab": [m.group(2).strip()],
                "unit": [m.group(4).strip()],
                "kuota": int(m.group(5)),
                "jenis": jenis,
            }
        elif current is not None and line.strip() and not re.match(r"^\s*(?:No\.|LAMPIRAN|Halaman|\d+\s*$)", line, re.I):
            # Wrapped continuation of jabatan or unit
            left = line[:24].strip()
            right = line[24:].strip()
            if left and not left.isdigit():
                current["jab"].append(left)
            if right and not right.isdigit() and len(right) < 60:
                current["unit"].append(right)
        elif not line.strip():
            flush()
    flush()
    return rows


def parse_bssn(txt: str, instansi: str, file_id: str) -> list[dict[str, Any]]:
    """Parses BSSN Lampiran I table."""
    rows: list[dict[str, Any]] = []
    idx = txt.find("LOKASI")
    if idx < 0:
        return rows
    section = txt[idx:]
    current: dict[str, Any] | None = None

    def flush() -> None:
        nonlocal current
        if not current:
            return
        jab = re.sub(r"\s+", " ", " ".join(current["jab"])).strip()
        qual = re.sub(r"\s+", " ", " ".join(current["qual"])).strip()
        loc = re.sub(r"\s+", " ", " ".join(current["loc"])).strip()
        if jab and current["kuota"] > 0:
            rows.append(
                {
                    "instansi": instansi,
                    "jabatan": jab,
                    "unit_kerja": f"BSSN ({loc})" if loc else "BSSN",
                    "lokasi_raw": loc or "DKI Jakarta",
                    "qual": qual,
                    "kuota": current["kuota"],
                    "jenis_formasi": "umum",
                    "file_id": file_id,
                }
            )
        current = None

    for line in section.splitlines():
        if re.search(r"(?i)JUMLAH\s+FORMASI|FORMASI\s+UMUM|KUALIFIKASI\s+PENDIDIKAN|Catatan\s*:", line):
            continue
        m = re.match(r"^\s*(\d{1,3})\s{2,}([A-Za-z][A-Za-z\s]+?)\s{2,}(.+?)\s{2,}(BSSN|PoltekSSN|Balai[^\s]*)\s+(.+?)\s+(\d{1,4})\s+(\d{1,4}|-)\s+(\d{1,4})\s*$", line)
        if m:
            flush()
            current = {
                "jab": [m.group(2).strip()],
                "qual": [m.group(3).strip()],
                "loc": [m.group(5).strip()],
                "kuota": int(m.group(8)),
            }
        elif current is not None and line.strip():
            if re.match(r"^\s*\d+\s*$", line):
                continue
            jab_t = line[:20].strip()
            qual_t = line[20:62].strip()
            loc_t = line[75:105].strip()
            if jab_t and not jab_t.isdigit():
                current["jab"].append(jab_t)
            if qual_t:
                current["qual"].append(qual_t)
            if loc_t and not loc_t.isdigit():
                current["loc"].append(loc_t)
    flush()
    return rows


def parse_kejaksaan(txt: str, instansi: str, file_id: str) -> list[dict[str, Any]]:
    """Parses Kejaksaan Agung Section I formation table."""
    rows: list[dict[str, Any]] = []
    start = txt.find("TENAGA TEKNIS")
    if start < 0:
        return rows
    end = txt.find("II. PERSYARATAN", start)
    section = txt[start : end if end > start else start + 25000]
    current: dict[str, Any] | None = None

    def flush() -> None:
        nonlocal current
        if not current:
            return
        jab = re.sub(r"\s+", " ", " ".join(current["jab"])).strip()
        qual = re.sub(r"\s+", " ", " ".join(current["qual"])).strip()
        if jab and current["kuota"] > 0:
            rows.append(
                {
                    "instansi": instansi,
                    "jabatan": jab,
                    "unit_kerja": "Kejaksaan Agung RI (Seluruh Satker)",
                    "lokasi_raw": "Nasional",
                    "qual": qual or "S-1 Hukum",
                    "kuota": current["kuota"],
                    "jenis_formasi": "umum",
                    "file_id": file_id,
                }
            )
        current = None

    pending_qual: list[str] = []
    for line in section.splitlines():
        if not line.strip() or re.search(r"(?i)TENAGA\s+TEKNIS|TENAGA\s+KESEHATAN|Jumlah\s+Formasi|Jenis\s+Kebutuhan|Kualifikasi\s+Pendidikan", line):
            continue
        m = re.match(r"^\s*(\d{1,3})\.\s+(.+?)\s+(\d{1,4})\s+(\d{1,4}|-)\s+(\d{1,4}|-)\s+(\d{1,4}|-)\s+(\d{1,4})\s*$", line)
        if m:
            flush()
            left = m.group(2)
            parts = re.split(r"\s{3,}", left.strip())
            jab = parts[0] if parts else left.strip()
            qual = parts[1] if len(parts) > 1 else ""
            current = {
                "jab": [jab],
                "qual": pending_qual + ([qual] if qual else []),
                "kuota": int(m.group(7)),
            }
            pending_qual = []
        else:
            stripped = line.strip()
            if re.match(r"^(?:S-1|S-2|D-IV|D-III|SMA|SMK|SLTA|Profesi|Dokter|Apoteker|Ners)\b", stripped, re.I):
                if current is not None and not pending_qual:
                    current["qual"].append(stripped)
                else:
                    pending_qual.append(stripped)
            elif current is not None and len(line) - len(line.lstrip()) < 18 and not stripped.isdigit():
                left_jab = line[:30].strip()
                right_q = line[30:65].strip()
                if left_jab and not re.match(r"^(?:Jumlah|Total)\b", left_jab, re.I):
                    current["jab"].append(left_jab)
                if right_q:
                    current["qual"].append(right_q)
    flush()
    return rows


def parse_ma(txt: str, instansi: str, file_id: str) -> list[dict[str, Any]]:
    """Parses Mahkamah Agung Section II formation table."""
    rows: list[dict[str, Any]] = []
    start = txt.find("Analis Perkara")
    if start < 0:
        return rows
    end = txt.find("III.", start)
    section = txt[max(0, start - 100) : end if end > start else start + 18000]
    for m in re.finditer(
        r"(?m)^\s*(\d{1,2})\s+([A-Z]{2,5})\s+(.{0,55}?)\s+(\d{1,4}|-)\s+(\d{1,4}|-)\s+(\d{1,4}|-)\s+(\d{1,4})\s*$",
        section,
    ):
        idx_pos = m.start()
        ctx_before = section[max(0, idx_pos - 260) : idx_pos]
        ctx_after = section[m.end() : min(len(section), m.end() + 260)]
        # Extract jabatan words from left column around the row
        jab_lines = [l[:38].strip() for l in (ctx_before.splitlines()[-2:] + ctx_after.splitlines()[:2]) if l[:38].strip() and not l[:38].strip().isdigit()]
        jab = re.sub(r"\s+", " ", " ".join(jab_lines)).strip() or f"Formasi MA ({m.group(2)})"
        qual_lines = [l[42:82].strip() for l in (ctx_before.splitlines()[-2:] + [m.group(3)] + ctx_after.splitlines()[:3]) if l[42:82].strip()]
        qual = " ; ".join(qual_lines) or "S-1 Ilmu Hukum"
        rows.append(
            {
                "instansi": instansi,
                "jabatan": jab[:100],
                "unit_kerja": "Mahkamah Agung RI dan Badan Peradilan di Bawahnya",
                "lokasi_raw": "Nasional",
                "qual": qual,
                "kuota": int(m.group(7)),
                "jenis_formasi": "umum",
                "file_id": file_id,
            }
        )
    return rows


def parse_kemenkum_or_ham(txt: str, instansi: str, file_id: str) -> list[dict[str, Any]]:
    """Parses Kemenkum / Kementerian HAM Lampiran I numbered rows with trailing quota counts."""
    rows: list[dict[str, Any]] = []
    for m in re.finditer(
        r"(?m)^\s*(\d{1,3})\.?\s+([A-Z][A-Za-z0-9/(),\-\s]{3,42}?)\s{2,}(.+?)\s{2,}(Unit Pusat|Kantor Wilayah[^\d]{0,40}|Sekretariat[^\d]{0,40}|Direktorat[^\d]{0,40}|Balai[^\d]{0,40}|Badan[^\d]{0,40})\s+(\d{1,4})\s+(\d{1,4}|-)\s+(\d{1,4}|-)\s+(\d{1,4}|-)\s*(\d{1,4})?\s*$",
        txt,
    ):
        jab = re.sub(r"\s+", " ", m.group(2)).strip()
        qual = m.group(3).strip()
        unit = m.group(4).strip()
        total = int(m.group(9)) if m.group(9) else int(m.group(5))
        rows.append(
            {
                "instansi": instansi,
                "jabatan": jab,
                "unit_kerja": unit,
                "lokasi_raw": unit,
                "qual": qual,
                "kuota": max(1, total),
                "jenis_formasi": "umum",
                "file_id": file_id,
            }
        )
    return rows


def parse_bkkbn(files: list[dict[str, Any]], instansi: str) -> list[dict[str, Any]]:
    """Joins BKKBN Lampiran I (Jabatan -> Kualifikasi) and Lampiran II (Lokasi + Jabatan + Kuota)."""
    l1_txt = ""
    l2_txt = ""
    l2_fid = ""
    for f in files:
        tp = TXT_DIR / f"{f['file_id']}.txt"
        if not tp.exists():
            continue
        if "Lampiran I -" in f["name"] or "Lampiran I " in f["name"]:
            l1_txt = tp.read_text(encoding="utf-8", errors="replace")
        elif "Lampiran II -" in f["name"] or "Lampiran II " in f["name"]:
            l2_txt = tp.read_text(encoding="utf-8", errors="replace")
            l2_fid = f["file_id"]
    if not l2_txt:
        return []

    qual_map: dict[str, str] = {}
    for line in l1_txt.splitlines():
        m = re.search(r"([A-Z][A-Za-z0-9\s\-/]+?(?:Ahli Pertama|Terampil|Pemula|Mahir|Penyelia))\s{2,}((?:S-1|S-2|D-IV|D-III|SMA|SMK|Profesi).+)$", line)
        if m:
            qual_map[m.group(1).strip().lower()] = m.group(2).strip()

    rows: list[dict[str, Any]] = []
    current_loc = "Pusat"
    loc_buf: list[str] = []
    for line in l2_txt.splitlines():
        if re.search(r"(?i)Lampiran\s+II|Rincian\s+Formasi|Penyandang|Cum\s+Laude|Total\s*$|JUMLAH", line):
            continue
        left = line[:48].strip()
        right = line[48:].strip()
        if left:
            clean_left = re.sub(r"^\d{1,3}\s*", "", left).strip()
            if clean_left:
                if "Pusat" in clean_left or "Provinsi" in clean_left:
                    loc_buf.append(clean_left)
                    current_loc = " ".join(loc_buf)
                    loc_buf = []
                elif "Perwakilan" in clean_left:
                    loc_buf = [clean_left]
        m = re.search(
            r"([A-Z][A-Za-z0-9\s\-/()]{5,}?)\s{2,}(\d{1,4})\s+(\d{1,4})\s+(\d{1,4})\s+(\d{1,4})\s+(\d{1,4})\s*$",
            line[42:],
        )
        if m:
            jab = m.group(1).strip()
            kuota = int(m.group(6))
            if kuota <= 0:
                continue
            qual = qual_map.get(jab.lower(), "S-1 / D-IV / D-III Sesuai Lampiran I BKKBN")
            rows.append(
                {
                    "instansi": instansi,
                    "jabatan": jab,
                    "unit_kerja": current_loc,
                    "lokasi_raw": current_loc,
                    "qual": qual,
                    "kuota": kuota,
                    "jenis_formasi": "umum",
                    "file_id": l2_fid,
                }
            )
    return rows


def parse_kemenkes_perubahan(files: list[dict[str, Any]], instansi: str) -> list[dict[str, Any]]:
    """Extracts listed formations from Kemenkes Pengumuman Perubahan Kualifikasi Pendidikan."""
    rows: list[dict[str, Any]] = []
    for f in files:
        if "Perubahan Kualifikasi" not in f["name"]:
            continue
        tp = TXT_DIR / f"{f['file_id']}.txt"
        if not tp.exists():
            continue
        txt = tp.read_text(encoding="utf-8", errors="replace")
        current: dict[str, Any] | None = None

        def flush() -> None:
            nonlocal current
            if not current:
                return
            jab = re.sub(r"\s+", " ", " ".join(current["jab"])).strip()
            qual = re.sub(r"\s+", " ", " ".join(current["qual"])).strip()
            unit = re.sub(r"\s+", " ", " ".join(current["unit"])).strip()
            if jab and current["kuota"] > 0:
                rows.append(
                    {
                        "instansi": instansi,
                        "jabatan": jab,
                        "unit_kerja": unit or instansi,
                        "lokasi_raw": unit or "Nasional",
                        "qual": qual or "D-IV / S-1 Kesehatan",
                        "kuota": current["kuota"],
                        "jenis_formasi": "umum",
                        "file_id": f["file_id"],
                    }
                )
            current = None

        for line in txt.splitlines():
            m = re.match(r"^\s*(\d{1,3})\s{2,}([A-Z][A-Z\s\-]+?)\s+(\d{1,3})\s+((?:D-IV|D-III|S-1|S-2|PROFESI).+?)\s{2,}(DIREKTORAT.+|RUMAH SAKIT.+|BALAI.+|POLTEKKES.+?)(?:\s{2,}(?:Tetap|Berubah|Dihapus).*)?$", line)
            if m:
                flush()
                current = {
                    "jab": [m.group(2).strip()],
                    "kuota": int(m.group(3)),
                    "qual": [m.group(4).strip()],
                    "unit": [m.group(5).strip()],
                }
            elif current is not None and line.strip() and not re.search(r"(?i)Dokumen ini telah|Alokasi\s+Kualifikasi", line):
                j_t = line[:32].strip()
                q_t = line[42:68].strip()
                u_t = line[68:108].strip()
                if j_t and not j_t.isdigit():
                    current["jab"].append(j_t)
                if q_t:
                    current["qual"].append(q_t)
                if u_t and u_t.lower() not in {"tetap", "berubah"}:
                    current["unit"].append(u_t)
        flush()
    return rows


def parse_kemenkes_portal(instansi: str) -> list[dict[str, Any]]:
    """Extracts full Kemenkes CPNS 2026 formations from cached casn.kemkes.go.id HTML tables (12,612 total quota)."""
    portals_dir = CACHE_DIR / "portals"
    rows: list[dict[str, Any]] = []
    for fname in ("kemenkes_teknis.html", "kemenkes_nakes.html"):
        fpath = portals_dir / fname
        if not fpath.exists():
            continue
        html_text = fpath.read_text(encoding="utf-8", errors="replace")
        for tr in re.findall(r"<tr[^>]*>([\s\S]*?)</tr>", html_text, re.I)[1:]:
            cells = [
                re.sub(r"<[^>]+>|\s+", " ", c).strip()
                for c in re.findall(r"<td[^>]*>([\s\S]*?)</td>", tr, re.I)
            ]
            if len(cells) < 4:
                continue
            jab, qual, kuota_raw, unit = cells[0], cells[1], cells[2], cells[3]
            kuota_digits = re.sub(r"\D", "", kuota_raw)
            kuota = int(kuota_digits) if kuota_digits else 1
            if not jab or kuota <= 0:
                continue
            # Use the tail segment of SATUAN KERJA (often Puskesmas/RS + Kab/Kota) for province detection
            unit_clean = re.sub(r"\s*\|\s*", " - ", unit)
            rows.append(
                {
                    "instansi": instansi,
                    "jabatan": jab,
                    "unit_kerja": unit_clean,
                    "lokasi_raw": unit_clean,
                    "qual": qual.replace("|", "/"),
                    "kuota": kuota,
                    "jenis_formasi": "umum",
                    "file_id": "",
                }
            )
    return rows


def parse_kementan_portal(instansi: str) -> list[dict[str, Any]]:
    """Extracts full Kementan CPNS 2026 formations from cached casn.pertanian.go.id JSON (2,364 total quota)."""
    fpath = CACHE_DIR / "portals" / "kementan_cpns.json"
    if not fpath.exists():
        return []
    raw_items = json.loads(fpath.read_text(encoding="utf-8"))
    jenis_map = {
        "UMUM": "umum",
        "DISABILITAS": "disabilitas",
        "CUMLAUDE": "cumlaude",
        "PAPUA": "putra_putri_daerah",
        "DIASPORA": "diaspora",
    }
    rows: list[dict[str, Any]] = []
    for item in raw_items:
        jab = str(item.get("jabatan") or "").strip()
        kuota = int(item.get("kuota") or 1)
        if not jab or kuota <= 0:
            continue
        unit = str(item.get("unit") or instansi).strip()
        induk = item.get("induk") or []
        unit_full = f"{unit} ({induk[0]})" if induk else unit
        gaji = item.get("gaji") or {}
        gaji_min = round(float(gaji["min"]) / 1_000_000, 2) if gaji.get("min") else None
        gaji_max = round(float(gaji["maks"]) / 1_000_000, 2) if gaji.get("maks") else None
        jenis = jenis_map.get(str(item.get("jenis") or "UMUM").upper(), "umum")
        rows.append(
            {
                "instansi": instansi,
                "jabatan": jab,
                "unit_kerja": unit_full,
                "lokasi_raw": unit_full,
                "qual": str(item.get("kualifikasi") or ""),
                "kuota": kuota,
                "jenis_formasi": jenis,
                "gaji_min_juta": gaji_min,
                "gaji_max_juta": gaji_max,
                "file_id": "",
            }
        )
    return rows


def parse_kemenlu_verified(instansi: str, file_id: str) -> list[dict[str, Any]]:
    """Verified extraction from scanned Kemenlu CPNS 2026 announcement (pages 2-9, 285 total quota)."""
    entries: list[tuple[str, str, str, int, str]] = [
        ("Diplomat Ahli Pertama (Hubungan Internasional)", "Sekretariat Jenderal & Unit Eselon I Kemenlu", "S-1 Hubungan Internasional", 30, "umum"),
        ("Diplomat Ahli Pertama (Hubungan Internasional - Putra/Putri Papua)", "Sekretariat Jenderal & Unit Eselon I Kemenlu", "S-1 Hubungan Internasional", 6, "putra_putri_daerah"),
        ("Diplomat Ahli Pertama (Hukum)", "Sekretariat Jenderal & Unit Eselon I Kemenlu", "S-1 Hukum / S-1 Hukum Bisnis / S-1 Hukum Internasional", 32, "umum"),
        ("Diplomat Ahli Pertama (Ekonomi)", "Ditjen Asia Pasifik, Amerika Eropa, Multilateral, Ekonomi & BSKLN", "S-1 Ekonomi / S-1 Ekonomi Pembangunan / S-1 Manajemen Bisnis Internasional / S-1 Ekonomi Sumber Daya / S-1 Perdagangan Internasional", 26, "umum"),
        ("Diplomat Ahli Pertama (Komunikasi & Bahasa Inggris)", "Ditjen Amerika Eropa & Ditjen Informasi dan Diplomasi Publik", "S-1 Hubungan Masyarakat / S-1 Manajemen Komunikasi / S-1 Komunikasi / S-1 Jurnalistik / S-1 Sastra Inggris / S-1 Bahasa Inggris", 7, "umum"),
        ("Diplomat Ahli Pertama (Ilmu Politik & Administrasi)", "Sekretariat Jenderal & Unit Eselon I Kemenlu", "S-1 Ilmu Politik / S-1 Administrasi Publik / S-1 Manajemen dan Kebijakan Publik / S-1 Kesejahteraan Sosial / S-1 Ilmu Pemerintahan", 10, "umum"),
        ("Diplomat Ahli Pertama (Bahasa Mandarin)", "Direktorat Jenderal Asia Pasifik dan Afrika", "S-1 Bahasa Mandarin dan Kebudayaan Tiongkok / S-1 Bahasa Mandarin", 2, "umum"),
        ("Diplomat Ahli Pertama (Bahasa Rusia)", "Direktorat Jenderal Amerika dan Eropa", "S-1 Sastra Rusia / S-1 Bahasa Rusia", 2, "umum"),
        ("Diplomat Ahli Pertama (Bahasa Arab)", "Direktorat Jenderal Asia Pasifik dan Afrika", "S-1 Sastra Arab / S-1 Bahasa Arab / S-1 Bahasa dan Kebudayaan Arab", 3, "umum"),
        ("Diplomat Ahli Pertama (Bahasa Prancis)", "Direktorat Jenderal Amerika dan Eropa", "S-1 Sastra Prancis / S-1 Bahasa Prancis / S-1 Bahasa dan Kebudayaan Prancis", 2, "umum"),
        ("Penata Kanselerai Ahli Pertama", "Sekretariat Jenderal & Unit Eselon I Kemenlu", "S-1 Manajemen / S-1 Akuntansi / S-1 Ekonomi / S-1 Administrasi Bisnis / S-1 Administrasi Niaga / S-1 Administrasi Fiskal / S-1 Administrasi Perpajakan / S-1 Administrasi Publik / S-1 Administrasi Negara", 40, "umum"),
        ("Pranata Informasi Diplomatik Ahli Pertama", "Sekretariat Jenderal", "S-1 Ilmu Komputer / S-1 Teknik Komputer / S-1 Teknik Informatika / S-1 Sistem Informasi / S-1 Rekayasa Perangkat Lunak / S-1 Ilmu Statistik / S-1 Matematika", 40, "umum"),
        ("Auditor Ahli Pertama", "Inspektorat Jenderal", "S-1 Akuntansi / S-1 Manajemen / S-1 Administrasi Bisnis", 16, "umum"),
        ("Analis Sumber Daya Manusia Aparatur Ahli Pertama", "Sekretariat Jenderal, Multilateral, Ekonomi & Inspektorat Jenderal", "S-1 Administrasi Publik / S-1 Manajemen / S-1 Ilmu Pemerintahan / S-1 Ilmu Administrasi Negara", 10, "umum"),
        ("Perencana Ahli Pertama", "Sekretariat Jenderal & Unit Eselon I Kemenlu", "S-1 Ilmu Administrasi Negara / S-1 Administrasi Publik / S-1 Manajemen / S-1 Ilmu Pemerintahan / S-1 Statistika", 10, "umum"),
        ("Arsiparis Ahli Pertama", "Sekretariat Jenderal, Ditjen HPI & Ditjen Ekonomi", "S-1 Kearsipan / D-IV Kearsipan / D-IV Pengelolaan Arsip dan Rekaman Informasi / D-IV Kearsipan Digital / D-IV Perpustakaan dan Sains Informasi", 5, "umum"),
        ("Analis Pengembangan Kompetensi ASN Ahli Pertama", "Sekretariat Jenderal", "S-1 Manajemen / S-1 Psikologi / S-1 Teknologi Pendidikan", 8, "umum"),
        ("Pengelola Pengadaan Barang/Jasa Ahli Pertama", "Sekretariat Jenderal", "S-1 Akuntansi / S-1 Manajemen / S-1 Administrasi Bisnis / S-1 Administrasi Publik / S-1 Administrasi Negara", 5, "umum"),
        ("Perancang Peraturan Perundang-Undangan Ahli Pertama", "Sekretariat Jenderal", "S-1 Hukum", 2, "umum"),
        ("Dokter Ahli Pertama", "Sekretariat Jenderal", "Profesi Dokter", 2, "umum"),
        ("Terapis Gigi dan Mulut Ahli Pertama", "Sekretariat Jenderal", "D-IV Terapis Gigi dan Mulut / D-IV Keperawatan Gigi / D-IV Kesehatan Gigi / D-IV Terapi Gigi", 1, "umum"),
        ("Asisten Apoteker Terampil", "Sekretariat Jenderal", "D-III Farmasi", 1, "umum"),
        ("Pengolah Data dan Informasi", "Sekretariat Jenderal & Unit Eselon I Kemenlu", "D-III Akuntansi / D-III Manajemen / D-III Administrasi Perkantoran / D-III Kearsipan", 19, "umum"),
        ("Pengolah Data dan Informasi (Penyandang Disabilitas)", "Sekretariat Jenderal & Unit Eselon I Kemenlu", "D-III Akuntansi / D-III Manajemen / D-III Administrasi Perkantoran / D-III Kearsipan", 6, "disabilitas"),
    ]
    return [
        {
            "instansi": instansi,
            "jabatan": jab,
            "unit_kerja": unit,
            "lokasi_raw": "DKI Jakarta",
            "qual": qual,
            "kuota": kuota,
            "jenis_formasi": jenis,
            "file_id": file_id,
        }
        for jab, unit, qual, kuota, jenis in entries
    ]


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
        if "Luar Negeri" in instansi:
            rows = parse_kemenlu_verified(instansi, files[0]["file_id"] if files else "")
            stats[instansi] = len(rows)
            extracted_raw.extend(rows)
            continue

        if "Pertanian" in instansi:
            rows = parse_kementan_portal(instansi)
            stats[instansi] = len(rows)
            extracted_raw.extend(rows)
            continue

        if "Kesehatan" in instansi:
            rows = parse_kemenkes_portal(instansi)
            if not rows:
                rows = parse_kemenkes_perubahan(files, instansi)
            stats[instansi] = len(rows)
            extracted_raw.extend(rows)
            continue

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
            rows = parse_kemenag_or_kemenhut(txt, instansi, fid, max_rows=100000)
        elif "Badan Pusat Statistik" in instansi:
            rows = parse_bps(txt, instansi, fid, max_rows=100000)
        elif "Pengawasan Keuangan dan Pembangunan" in instansi:
            rows = parse_bpkp(txt, instansi, fid)
        elif "Siber dan Sandi Negara" in instansi:
            rows = parse_bssn(txt, instansi, fid)
        elif "Kejaksaan Agung" in instansi:
            rows = parse_kejaksaan(txt, instansi, fid)
        elif "Mahkamah Agung" in instansi:
            rows = parse_ma(txt, instansi, fid)
        elif "Kementerian Hukum" in instansi or "Hak Asasi Manusia" in instansi:
            rows = parse_kemenkum_or_ham(txt, instansi, fid)
            if not rows:
                rows = parse_generic_summary_instansi(txt, instansi, fid, max_rows=100000)
        elif "BKKBN" in instansi or "Kependudukan" in instansi:
            rows = parse_bkkbn(files, instansi)
        elif "Kesehatan" in instansi:
            rows = parse_kemenkes_perubahan(files, instansi)
        else:
            rows = parse_generic_summary_instansi(txt, instansi, fid, max_rows=100000)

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
                gaji_min_juta=r.get("gaji_min_juta"),
                gaji_max_juta=r.get("gaji_max_juta"),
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
                syarat_khusus_text="Diekstrak dari dokumen pengumuman resmi CPNS 2026. Verifikasi syarat lengkap (IPK, akreditasi, berkas khusus) di portal SSCASN dan pengumuman resmi instansi.",
                perlu_dicek_otomatis=False,
                alasan_perlu_dicek=[],
                url_sscasn="https://sscasn.bkn.go.id/daftar-formasi/",
                url_pengumuman="",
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

    active_instansi_count = len([k for k, v in stats.items() if v > 0])
    index_payload = {
        "meta": {
            "dataset_kind": "public_scrape",
            "sumber_catatan": (
                f"Diekstrak dari dokumen pengumuman dan portal resmi CPNS 2026 ({active_instansi_count} instansi). "
                "Jumlah pelamar/submit belum tersedia di pengumuman sehingga rasio peluang memakai estimasi fallback sampai data pelamar dirilis BKN."
            ),
            "updated_at": ts,
            "total_formasi": len(index_items),
            "parse_warnings": parse_warnings[:25],
        },
        "items": index_items,
    }
    (OUTPUT_DATA_DIR / "index.json").write_text(
        json.dumps(index_payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    for slug, details in shards.items():
        (shards_dir / f"{slug}.json").write_text(
            json.dumps({"instansi_slug": slug, "updated_at": ts, "details": details}, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
    (history_dir / f"{snapshot_date}.json").write_text(
        json.dumps(
            {"tanggal": snapshot_date, "updated_at": ts, "dataset_kind": "public_scrape", "records": history_records},
            ensure_ascii=False,
            separators=(",", ":"),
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
