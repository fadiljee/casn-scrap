---
name: verifikasi-regulasi
description: Standar pengelolaan konfigurasi passing grade, pengali SKB, dan aturan seleksi CPNS di config/.
---
# verifikasi-regulasi

Gunakan skill ini saat membuat atau mengubah berkas regulasi di `config/`.

## Aturan Wajib

1. Setiap parameter seleksi (passing grade TWK/TIU/TKP, pengali peserta SKB `m`, batas usia, aturan jalur khusus) harus mengacu pada sumber resmi: Permen PANRB, Kepmen PANRB, buku panduan SSCASN, atau pengumuman instansi.
2. Setiap berkas di `config/` wajib menyertakan field `sumber_regulasi`, `berlaku_dari`, dan `status_verifikasi` (`terverifikasi` atau `perlu_verifikasi_cpns_2026`).
3. Jika aturan resmi CPNS 2026 belum terbit atau belum diverifikasi terhadap dokumen asli, tandai `status_verifikasi: "perlu_verifikasi_cpns_2026"` agar UI menampilkan peringatan terbuka.
4. Simpan nilai historis dengan jelas (misalnya Kepmen PANRB sebelumnya) beserta catatan bahwa angka masih menunggu konfirmasi regulasi terbaru.

## Yang Tidak Boleh Dilakukan

- Dilarang memakai angka passing grade atau aturan seleksi dari ingatan tanpa mencantumkan sumber resmi.
- Dilarang menjadikan artikel berita atau blog tidak resmi sebagai sumber tunggal regulasi.
- Dilarang menyembunyikan status "belum diverifikasi" di antarmuka pengguna.
