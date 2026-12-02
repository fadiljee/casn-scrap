# CPNS Matcher

Alat bantu statis (berjalan penuh di browser, tanpa backend) untuk pencocokan formasi dan estimasi peluang lolos CPNS 2026 berdasarkan [prd.md](prd.md).

## Privasi dan Kepatuhan Sumber Data

- Seluruh input data diri diproses lokal di browser. Aplikasi tidak pernah meminta NIK, nomor KK, password SSCASN, atau kode OTP.
- Pemeriksaan `https://sscasn.bkn.go.id/robots.txt` pada 2 Desember 2026 menunjukkan `Disallow: /` kecuali beberapa halaman publik (`/daftar-formasi`, `/faq`, `/dasar-hukum`, `/buku-petunjuk`). Karena itu, pipeline ini tidak mengakses endpoint terlarang dan menyediakan dataset sampel tervalidasi serta fitur impor CSV langsung di browser.
- Kill switch scraper tersedia melalui environment variable `SCRAPER_ENABLED=false`.

## Struktur Proyek

- `.agents/skills/`: 5 skill pengembang proyek (`scraping-sopan`, `verifikasi-regulasi`, `estimasi-peluang`, `normalisasi-formasi`, `privasi-dan-keamanan`).
- `config/`: konfigurasi regulasi (`passing_grade.json`, `model_params.json`, `prodi_map.json`).
- `scraper/`: klien HTTP patuh `robots.txt`, normalizer CSV ke JSON shard, dan test `unittest`.
- `data/`: output JSON statis (`index.json`, `shards/*.json`, `history/*.json`).
- `web/`: frontend Vite + React + TypeScript + Tailwind CSS dengan matching engine, Monte Carlo Web Worker, dan test `vitest`.
- `.github/workflows/`: `deploy.yml` (GitHub Pages) dan `scrape.yml` (update snapshot terjadwal ke branch `data`).

## Perintah Lokal

```bash
# Test dan jalankan normalizer Python
python3 -m unittest discover -s scraper -p "test_*.py" -v
python3 scraper/run_scrape.py

# Test dan build frontend
cd web
npm install
npm test
npm run build
npm run dev
```
