from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from normalizer import build_dataset_from_csv
from polite_client import PoliteHttpClient, RobotsDisallowedError, ScraperDisabledError

ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_CSV = Path(__file__).resolve().parent / "sample_formasi.csv"
DEFAULT_PRODI_MAP = ROOT_DIR / "config" / "prodi_map.json"
DEFAULT_DATA_DIR = ROOT_DIR / "data"
SSCASN_FORMASI_URL = "https://sscasn.bkn.go.id/daftar-formasi"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Scraper sopan dan normalizer data formasi CPNS Matcher")
    parser.add_argument("--check-robots", action="store_true", help="Periksa status robots.txt sscasn.bkn.go.id")
    parser.add_argument("--input-csv", type=Path, default=DEFAULT_CSV, help="Path file CSV formasi untuk dinormalisasi")
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_DATA_DIR, help="Direktori output JSON")
    parser.add_argument(
        "--dataset-kind",
        default="sample_reference",
        choices=["sample_reference", "imported_csv", "public_scrape"],
        help="Jenis sumber dataset yang ditampilkan secara transparan di UI",
    )
    args = parser.parse_args(argv)

    if args.check_robots:
        client = PoliteHttpClient(cache_dir=ROOT_DIR / "scraper" / ".cache")
        try:
            allowed_page = client.is_allowed(SSCASN_FORMASI_URL)
            allowed_api = client.is_allowed("https://sscasn.bkn.go.id/api/formasi")
            print(
                json.dumps(
                    {
                        "daftar_formasi_allowed": allowed_page,
                        "api_path_allowed": allowed_api,
                        "catatan": "Hanya path yang diizinkan robots.txt yang boleh diakses.",
                    },
                    ensure_ascii=False,
                    indent=2,
                )
            )
        except (ScraperDisabledError, RobotsDisallowedError, Exception) as exc:
            print(f"Peringatan pemeriksaan robots.txt: {exc}", file=sys.stderr)
            return 1
        return 0

    catatan = (
        "Dataset sampel tervalidasi untuk verifikasi alur CPNS Matcher. "
        "robots.txt sscasn.bkn.go.id (diperiksa 2026-12-02) menetapkan Disallow: / kecuali halaman publik tertentu; "
        "impor CSV resmi atau jalankan normalizer dengan data pengumuman instansi untuk data produksi."
        if args.dataset_kind == "sample_reference"
        else f"Data dinormalisasi dari {args.input_csv.name}."
    )

    meta = build_dataset_from_csv(
        csv_path=args.input_csv,
        prodi_map_path=DEFAULT_PRODI_MAP,
        output_data_dir=args.output_dir,
        dataset_kind=args.dataset_kind,
        sumber_catatan=catatan,
    )
    print(json.dumps(meta, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
