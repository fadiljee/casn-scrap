---
name: privasi-dan-keamanan
description: Aturan privasi pengguna, keamanan situs statis, dan perlindungan anti-phishing di seluruh proyek.
---
# privasi-dan-keamanan

Gunakan skill ini untuk setiap fitur yang menyentuh input pengguna, penyimpanan lokal, workflow CI, atau tampilan publik.

## Aturan Wajib

1. Proses seluruh data diri pengguna di browser (client-side). Penyimpanan `localStorage` bersifat opsional dengan tombol hapus permanen yang terlihat jelas.
2. Tampilkan disclaimer ketidakresmian dan peringatan anti-phishing secara jelas di antarmuka pengguna.
3. Pastikan tidak ada rahasia, token, atau API key yang disimpan di repositori publik.
4. Validasi dan sanitasi file CSV yang diunggah pengguna di browser sebelum diproses; jangan pernah mengeksekusi HTML mentah dari data formasi.

## Yang Tidak Boleh Dilakukan

- Dilarang meminta, menyimpan, atau memproses NIK, nomor KK, password SSCASN, atau kode OTP.
- Dilarang menambahkan analitik, telemetry, atau skrip pihak ketiga yang mengirim data diri pengguna ke server luar.
- Dilarang menyamarkan situs ini sebagai portal resmi BKN, Kementerian PANRB, atau SSCASN.
