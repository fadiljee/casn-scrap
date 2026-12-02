from __future__ import annotations

import json
import os
import tempfile
import unittest
from pathlib import Path

from normalizer import build_dataset_from_csv, load_prodi_map, normalize_prodi_list
from polite_client import PoliteHttpClient, RobotsDisallowedError, ScraperDisabledError

ROOT_DIR = Path(__file__).resolve().parent.parent
SAMPLE_CSV = Path(__file__).resolve().parent / "sample_formasi.csv"
PRODI_MAP = ROOT_DIR / "config" / "prodi_map.json"


class ScraperTests(unittest.TestCase):
    def test_robots_txt_enforces_disallow_and_allow(self) -> None:
        raw_robots = (
            "User-agent: *\n"
            "Disallow: /\n"
            "Allow: /daftar-formasi$\n"
        )
        with tempfile.TemporaryDirectory() as tmp:
            client = PoliteHttpClient(cache_dir=Path(tmp))
            self.assertTrue(client.is_allowed("https://sscasn.bkn.go.id/daftar-formasi", raw_robots=raw_robots))
            self.assertFalse(client.is_allowed("https://sscasn.bkn.go.id/daftar-formasi/extra", raw_robots=raw_robots))
            self.assertFalse(client.is_allowed("https://sscasn.bkn.go.id/api/formasi", raw_robots=raw_robots))

    def test_kill_switch_blocks_fetch(self) -> None:
        old = os.environ.get("SCRAPER_ENABLED")
        os.environ["SCRAPER_ENABLED"] = "false"
        try:
            with tempfile.TemporaryDirectory() as tmp:
                client = PoliteHttpClient(cache_dir=Path(tmp))
                with self.assertRaises(ScraperDisabledError):
                    client.fetch_text("https://sscasn.bkn.go.id/daftar-formasi")
        finally:
            if old is None:
                os.environ.pop("SCRAPER_ENABLED", None)
            else:
                os.environ["SCRAPER_ENABLED"] = old

    def test_prodi_normalization_and_unknown_warning(self) -> None:
        lookup = load_prodi_map(PRODI_MAP)
        kanonik, warnings = normalize_prodi_list(["Ilmu Komputer", "Prodi Eksperimental XYZ"], lookup)
        self.assertIn("Teknik Informatika", kanonik)
        self.assertIn("Prodi Eksperimental XYZ", kanonik)
        self.assertEqual(len(warnings), 1)

    def test_build_dataset_generates_index_shards_and_history(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp) / "data"
            meta = build_dataset_from_csv(
                csv_path=SAMPLE_CSV,
                prodi_map_path=PRODI_MAP,
                output_data_dir=out_dir,
                dataset_kind="sample_reference",
                updated_at="2026-12-02T02:00:00+00:00",
            )
            self.assertEqual(meta["total_formasi"], 18)
            self.assertEqual(meta["parse_warnings"], [])
            index_data = json.loads((out_dir / "index.json").read_text(encoding="utf-8"))
            self.assertEqual(len(index_data["items"]), 18)
            self.assertTrue((out_dir / "shards" / "kementerian-keuangan.json").exists())
            self.assertTrue((out_dir / "history" / "2026-12-02.json").exists())


if __name__ == "__main__":
    unittest.main()
