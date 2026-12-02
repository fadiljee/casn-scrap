---
name: normalisasi-formasi
description: Standar normalisasi data formasi, pemetaan sinonim program studi, dan validasi skema JSON.
---
# normalisasi-formasi

Gunakan skill ini saat mengubah normalizer di `scraper/` atau kamus `config/prodi_map.json`.

## Aturan Wajib

1. Normalisasikan nama program studi dari teks mentah menggunakan `config/prodi_map.json` dengan mencatat tingkat keyakinan (`persis`, `mirip`, atau `perlu_dicek`).
2. Validasi seluruh struktur data formasi (`index.json`, `shards/{instansi}.json`, `history/YYYY-MM-DD.json`) menggunakan skema ketat sebelum menulis output.
3. Pertahankan teks syarat khusus asli (`syarat_khusus_text`) dan tautan sumber (`url_sumber`) pada setiap detail formasi.
4. Jika syarat pendidikan, usia, IPK, akreditasi, atau syarat khusus tidak lengkap atau ambigu, tandai formasi sebagai `PERLU_DICEK` dan tampilkan alasannya.

## Yang Tidak Boleh Dilakukan

- Dilarang menebak syarat yang ambigu seolah-olah pasti memenuhi atau pasti gugur.
- Dilarang membuang formasi yang gagal diparse secara diam-diam tanpa menandai atau melaporkannya.
- Dilarang mengubah teks syarat resmi instansi sehingga menghilangkan ketentuan penting.
