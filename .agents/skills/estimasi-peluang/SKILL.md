---
name: estimasi-peluang
description: Standar implementasi model probabilistik peluang lolos CPNS dan simulasi Monte Carlo di web/src/engine/.
---
# estimasi-peluang

Gunakan skill ini saat membangun atau mengubah rumus estimasi peluang di `web/src/engine/`.

## Aturan Wajib

1. Implementasikan seluruh tahap seleksi sesuai PRD Bagian 6: `P_akhir = P_adm * P_pg * P_rank * P_akhir_given_SKB`.
2. Baca seluruh parameter model (`r_adm`, `r_hadir`, `m`, `mu`, `sigma`, `sigma_u`, faktor pertumbuhan `f(t)`, ambang label) dari `config/*.json`, bukan hardcode di logika perhitungan.
3. Jalankan simulasi Monte Carlo (minimal 5.000 iterasi) di Web Worker agar antarmuka tidak macet.
4. Keluarkan hasil dalam bentuk rentang kepercayaan persentil 10 sampai 90 (`p10` hingga `p90`), median (`p50`), rincian per tahap, asumsi aktif, dan tingkat keyakinan data (`hijau`, `kuning`, atau `merah`).
5. Sertakan unit test otomatis dengan kasus acuan numerik, termasuk contoh ilustrasi PRD 6.11 (`K=5`, pelamar=400, `f=1.5`, `s=390`).

## Yang Tidak Boleh Dilakukan

- Dilarang menampilkan angka peluang tunggal tanpa rentang ketidakpastian.
- Dilarang menyembunyikan asumsi model atau tingkat keyakinan data dari pengguna.
- Dilarang menanam parameter regulasi atau ambang skor secara hardcoded di dalam kode engine.
- Dilarang mengklaim hasil estimasi sebagai prediksi pasti atau jaminan kelulusan.
