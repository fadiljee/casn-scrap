---
name: scraping-sopan
description: Aturan pengambilan data formasi CPNS dari sumber publik secara patuh, sopan, dan berbatas laju.
---
# scraping-sopan

Gunakan skill ini untuk setiap perubahan di `scraper/` dan alur pengambilan data formasi.

## Aturan Wajib

1. Periksa `robots.txt` dan syarat layanan sumber sebelum mengakses path apa pun menggunakan `urllib.robotparser`.
2. Hanya ambil data publik tanpa login (contoh pada `sscasn.bkn.go.id`: path yang eksplisit `Allow` di `robots.txt` seperti `/daftar-formasi`).
3. Terapkan rate limit rendah (maksimal 1 permintaan per detik), cache respons lokal, dan exponential backoff untuk HTTP `429` dan `5xx`.
4. Gunakan `User-Agent` yang jelas dengan nama proyek dan kontak repositori.
5. Simpan respons mentah beserta timestamp ISO-8601 (`updated_at`) agar setiap data punya jejak audit.
6. Sediakan kill switch lewat environment variable (`SCRAPER_ENABLED=false`) untuk menghentikan pengambilan data seketika.
7. Sediakan jalur fallback impor CSV/JSON resmi jika akses otomatis dilarang atau diblokir.

## Yang Tidak Boleh Dilakukan

- Dilarang melakukan login otomatis ke akun SSCASN atau meniru endpoint terautentikasi.
- Dilarang menembus CAPTCHA, WAF, atau proteksi anti-bot apa pun.
- Dilarang mengabaikan aturan `Disallow` pada `robots.txt`.
- Dilarang mengambil atau menyimpan data pribadi pelamar (NIK, nomor KK, nama pelamar, atau kredensial).
