# PRD: CPNS Matcher — Pencocokan Formasi & Estimasi Peluang Lolos CPNS 2026

| | |
|---|---|
| **Versi** | 0.1 (draft) |
| **Tanggal** | 2 Desember 2026 |
| **Status** | Draft untuk review |
| **Bahasa produk** | Indonesia |

---

## 1. Latar Belakang

Pendaftaran CPNS 2026 dibuka melalui SSCASN (`sscasn.bkn.go.id`) sejak 27 November 2026 dengan puluhan ribu hingga ratusan ribu pilihan jabatan dari banyak instansi. Pelamar **hanya boleh memilih satu instansi dan satu jenis formasi**, dan pilihan tidak bisa diubah setelah tahap Resume. Akibatnya, keputusan memilih formasi adalah keputusan terpenting dalam seluruh proses.

Masalah yang dialami pelamar:

1. Daftar formasi sangat banyak, filter bawaan portal terbatas, dan syarat khusus tiap jabatan tersebar di pengumuman instansi.
2. Pelamar sulit tahu apakah ia **memenuhi syarat** (pendidikan, jurusan, akreditasi, usia, dsb.) tanpa membaca satu per satu.
3. Pelamar tidak punya gambaran **tingkat persaingan** dan **peluang realistis** untuk lolos, sehingga banyak yang memilih formasi populer tanpa perhitungan.

## 2. Tujuan & Non-Tujuan

### Tujuan
- **G1.** Pengguna memasukkan data diri (±10 isian) dan mendapat daftar formasi yang **memenuhi syarat**.
- **G2.** Setiap formasi diberi **skor peluang lolos** (persentase dengan rentang kepercayaan) berdasarkan kuota, jumlah pelamar, dan estimasi nilai SKD pengguna.
- **G3.** Pengguna bisa **membandingkan** 2–5 formasi dan melihat alasan di balik skor (transparan).
- **G4.** Data formasi diperbarui otomatis agar rasio persaingan tidak basi.

### Non-Tujuan
- Bukan pengganti SSCASN. Pendaftaran tetap dilakukan pengguna sendiri di portal resmi.
- **Tidak** meminta, menyimpan, atau memakai NIK, nomor KK, password SSCASN, atau OTP.
- **Tidak** melakukan login otomatis ke SSCASN atau mendaftarkan pengguna.
- **Tidak** menjamin kelulusan. Semua angka adalah estimasi.
- Bukan platform latihan soal SKD (di luar cakupan v1; hanya menerima skor tryout sebagai input).

## 3. Pengguna

| Persona | Kebutuhan | Contoh |
|---|---|---|
| **Fresh graduate S1/D3/D4** | Mencari formasi sesuai jurusan, bingung memilih dari ribuan jabatan | "Saya lulusan Akuntansi, IPK 3,4, mau tahu formasi mana yang cocok" |
| **Lulusan SMA/SMK** | Formasi untuk jenjang SMA terbatas, perlu tahu mana yang realistis | Petugas pemasyarakatan, dsb. |
| **Pelamar yang flexible lokasi** | Mencari formasi dengan persaingan rendah di daerah tertentu | "Siap ditempatkan di luar Jawa" |
| **Pelamar jalur khusus** | Disabilitas, putra/putri daerah, cumlaude, dsb. | Formasi afirmasi |

## 4. Prinsip Produk

1. **Transparan.** Setiap skor bisa dijelaskan: asumsi apa, data dari mana, kapan diambil.
2. **Jujur soal ketidakpastian.** Tampilkan rentang, bukan angka tunggal yang tampak pasti.
3. **Privasi dulu.** Data diri diproses di perangkat pengguna jika memungkinkan, tidak ada data identitas resmi yang dikumpulkan.
4. **Patuh pada sumber data.** Hanya mengambil data publik dengan cara yang sopan (lihat bagian 7).

## 5. Fitur & Kebutuhan Fungsional

### 5.1 Input Data Diri (F1)

| Field | Tipe | Wajib | Catatan |
|---|---|---|---|
| Jenjang pendidikan | enum (SMA/SMK, D1–D4, S1, S2, Profesi) | ✓ | |
| Jurusan / program studi | pencarian bebas + autocomplete | ✓ | Dinormalisasi ke daftar nama prodi |
| Akreditasi prodi | enum (Unggul, A, B, C, Baik Sekali, Baik, dll.) | ✓ | |
| Tahun lulus | angka | ✓ | |
| IPK + skala | angka | ✓ | Sebagian formasi mensyaratkan IPK minimum |
| Tanggal lahir | tanggal | ✓ | Dipakai hanya untuk hitung usia; tidak disimpan di server |
| Jenis kelamin | enum | – | Sebagian formasi khusus gender |
| Status disabilitas | boolean | – | Untuk formasi disabilitas |
| Domisili / asal daerah | provinsi/kab | – | Untuk formasi putra/putri daerah |
| Preferensi lokasi penempatan | multi-pilih provinsi + "bersedia di mana saja" | – | |
| Preferensi instansi / bidang | multi-pilih | – | |
| Sertifikasi / STR / kompetensi | daftar | – | Untuk jabatan yang mensyaratkannya |
| Estimasi skor SKD | TWK, TIU, TKP (atau total) | – | Dari tryout. Jika kosong, pakai asumsi rata-rata dengan label "asumsi" |

### 5.2 Pengumpulan & Normalisasi Data Formasi (F2)

Lihat bagian 7 dan 8. Data inti per formasi:

- Instansi, unit kerja, lokasi penempatan
- Jabatan, jenis formasi (umum, disabilitas, putra/putri daerah, cumlaude, lulusan terbaik, dsb.)
- Kualifikasi pendidikan (jenjang + daftar prodi yang diterima), akreditasi minimum, IPK minimum
- Kuota, rentang usia, persyaratan khusus
- **Jumlah pelamar** dan **jumlah submit** per formasi bila tersedia (lihat risiko R1)
- Timestamp pengambilan data (untuk menampilkan "data per …")

### 5.3 Mesin Kecocokan (F3) — Hard Filter

Formasi hanya lolos filter jika **semua** syarat objektif terpenuhi:

1. Jenjang pendidikan sesuai
2. Prodi pengguna ada dalam daftar prodi formasi (cocokkan dengan nama ter-normalisasi + sinonim/mapping, tampilkan "kecocokan prodi: persis / mirip / perlu dicek")
3. Akreditasi ≥ minimum
4. IPK ≥ minimum (jika ada)
5. Usia pada tanggal penutupan pendaftaran dalam rentang
6. Syarat gender / disabilitas / domisili sesuai jenis formasi
7. Sertifikasi wajib dimiliki (jika ada)

Hasil: `LOLOS`, `TIDAK LOLOS (alasan)`, atau `PERLU DICEK` (data syarat tidak lengkap/ambigu). Formasi `PERLU DICEK` selalu menampilkan tautan ke pengumuman instansi.

### 5.4 Skor Kecocokan Preferensi (F4) — Soft Score

Untuk mengurutkan formasi yang lolos filter, hitung skor preferensi 0–100:

```
preferensi = w_lokasi * s_lokasi + w_instansi * s_instansi + w_prodi * s_prodi + w_gaji * s_gaji
```

- `s_lokasi`: 1 jika sesuai preferensi, 0,5 jika "bersedia di mana saja", 0 jika di luar preferensi
- `s_prodi`: 1 persis, 0,7 mirip, 0,4 perlu dicek
- Bobot default: lokasi 0,35; instansi 0,25; prodi 0,3; gaji/tunjangan 0,1 (bisa diatur pengguna)

### 5.5 Estimasi Peluang Lolos (F5)

Lihat bagian 6 untuk rumus lengkap. Output per formasi:

- **Peluang akhir** (mis. "12% – 25%") dan label (Tinggi / Sedang / Rendah / Sangat rendah)
- Rincian per tahap: administrasi → passing grade SKD → peringkat SKD → SKB/akhir
- Rasio persaingan (pelamar ÷ kuota) dan tren harian
- Asumsi yang dipakai dan tingkat keyakinan data (hijau/kuning/merah)

### 5.6 Hasil & Perbandingan (F6)

- Daftar terurut dengan dua mode: **"Paling cocok"** (skor preferensi) dan **"Peluang tertinggi"**
- Tab **"Strategis"**: kombinasi cocok + peluang lumayan (skor gabungan, lihat 6.6)
- Bandingkan 2–5 formasi berdampingan
- Filter: instansi, provinsi, jenis formasi, rentang kuota
- Tautan langsung ke halaman formasi di SSCASN dan pengumuman instansi
- Ekspor shortlist (PDF/CSV) untuk dibawa saat mengisi SSCASN

### 5.7 Skenario "Bagaimana kalau…" (F7)

Slider skor SKD: pengguna melihat bagaimana peluang berubah jika skor naik/turun. Berguna untuk memutuskan apakah layak mengganti formasi atau menambah latihan.

### 5.8 Pengingat Tenggat (F8, opsional v1.1)

Karena situs statis (tanpa server), tidak ada notifikasi push. Sebagai gantinya: tenggat penutupan formasi yang dishortlist ditampilkan menonjol di UI, dan pengguna dapat mengunduh file kalender (`.ics`) untuk pengingat di HP.

## 6. Model Estimasi Peluang

> **Catatan penting:** model ini adalah **estimasi probabilistik**, bukan prediksi pasti. Aturan seleksi (batas peserta ke SKB, definisi passing grade, perangkingan) harus diverifikasi terhadap Permen PANRB/Kepmen yang berlaku dan pengumuman tiap instansi. Parameter yang ditandai ⚙️ adalah konfigurasi yang harus dikalibrasi.

### 6.1 Alur Seleksi yang Dimodelkan

```
Pelamar ──► Seleksi Administrasi ──► SKD ──► (passing grade + peringkat) ──► SKB ──► Pengumuman akhir
```

Peluang akhir:

```
P_akhir = P_adm × P_pg × P_rank × P_akhir|SKB
```

### 6.2 Notasi

| Simbol | Arti |
|---|---|
| `K` | Kuota formasi |
| `A` | Jumlah pelamar (submit) pada formasi, estimasi **pada saat penutupan** |
| `r_adm` | Proporsi pelamar yang lolos administrasi ⚙️ (default 0,7; kalibrasi dari data historis) |
| `N` | Peserta SKD yang bersaing = `A × r_adm × r_hadir` (⚙️ `r_hadir` default 0,95) |
| `s` | Skor SKD pengguna (maks. 550: TWK 150, TIU 175, TKP 225) |
| `μ, σ` | Rata-rata dan simpangan baku skor SKD peserta di formasi itu ⚙️ |
| `m` | Pengali peserta lolos ke tahap berikutnya ⚙️ (praktik umum: 3 × kuota; **verifikasi per pengadaan**) |

### 6.3 Tahap 1 — Administrasi (`P_adm`)

```
P_adm = 0,95  jika LOLOS (hard filter) dan data lengkap
P_adm = 0,80  jika PERLU DICEK
P_adm = 0     jika TIDAK LOLOS
```

(Sisa 5%–20% mewakili risiko kesalahan unggah dokumen, foto ditolak, dsb.)

### 6.4 Tahap 2 — Passing Grade SKD (`P_pg`)

Passing grade bersifat **per komponen** (TWK, TIU, TKP) dan berbeda untuk formasi umum vs. khusus. Ambil nilai ambang dari konfigurasi terbaru ⚙️.

Jika pengguna memberi skor per komponen `(s_TWK, s_TIU, s_TKP)` dengan simpangan estimasi `σ_u` (default 8% dari nilai maksimum komponen, mencerminkan variasi performa hari-H):

```
P_pg = Π_komponen  Φ( (s_k − PG_k) / σ_u,k )
```

dengan `Φ` fungsi distribusi normal baku. Jika pengguna hanya memberi total, pakai total dan batas total sebagai pendekatan, serta beri label keyakinan rendah.

### 6.5 Tahap 3 — Peringkat SKD (`P_rank`)

Pengguna lolos ke SKB bila skornya masuk `m × K` terbaik di formasinya.

1. Hitung posisi persentil pengguna di antara pesaing:
   ```
   z = (s − μ) / σ
   q = 1 − Φ(z)        # peluang satu pesaing acak memiliki skor lebih tinggi
   ```
2. Jumlah pesaing yang mengungguli pengguna `X ~ Binomial(N − 1, q)`. Pengguna lolos jika `X < m × K`:
   ```
   P_rank = P( X ≤ m×K − 1 )
   ```
   Untuk `N` besar, pakai aproksimasi normal: `X ≈ Normal(Nq, Nq(1−q))`.
3. Jika `N ≤ m × K` (pelamar sedikit), `P_rank ≈ 1` selama lolos passing grade.

**Kalibrasi `μ` dan `σ`:** ambil dari data hasil SKD tahun-tahun sebelumnya bila ada (per jenjang pendidikan / jenis formasi). Bila tidak ada data per formasi, gunakan distribusi nasional per jenjang dan beri label keyakinan rendah. ⚙️

### 6.6 Tahap 4 — SKB dan Hasil Akhir (`P_akhir|SKB`)

Dengan `m` kali kuota peserta SKB bersaing untuk `K` kursi, baseline tanpa informasi tambahan:

```
P_akhir|SKB ≈ 1 / m          (mis. 1/3 jika m = 3)
```

Pengguna dapat memasukkan keyakinan terhadap SKB (Lemah / Rata-rata / Kuat), yang menggeser baseline:

| Kekuatan SKB | Pengali |
|---|---|
| Lemah | 0,6 |
| Rata-rata | 1,0 |
| Kuat (berpengalaman/sertifikasi relevan) | 1,5 (dipotong maksimum 1,0 setelah perkalian) |

Catatan: untuk instansi yang memakai SKB berbasis tes khusus (praktik, wawancara, dsb.), tampilkan peringatan bahwa model ini kasar.

### 6.7 Proyeksi Jumlah Pelamar Saat Penutupan

`A` yang tersedia saat ini bukan angka akhir; pelamar biasanya menumpuk menjelang tenggat. Estimasi:

```
A_final = A_sekarang × f(t)     # f(t) = faktor pertumbuhan menuju penutupan
```

- v1: `f(t)` dari kurva historis nasional/per instansi bila ada, jika tidak pakai rentang konservatif (mis. 1,3× – 3× tergantung sisa hari) dan tampilkan sebagai **rentang**
- v1.1: fit kurva dari snapshot harian data yang dikumpulkan sendiri

### 6.8 Rentang & Monte Carlo

Untuk menghasilkan rentang kepercayaan, jalankan simulasi Monte Carlo (≥ 5.000 iterasi) dengan sampel acak dari: `A_final`, `r_adm`, `μ`, `σ`, dan `σ_u`. Tampilkan persentil 10–90 sebagai rentang ("12% – 25%") dan median sebagai angka utama.

### 6.9 Skor "Strategis"

Untuk menyaring formasi yang cocok **dan** realistis:

```
strategis = 0,5 × preferensi/100 + 0,5 × P_akhir_median_ternormalisasi
```

`P_akhir_median_ternormalisasi` = persentil `P_akhir` di antara formasi yang lolos filter (agar tidak semua formasi berskor sangat kecil).

### 6.10 Label Peluang

| Median `P_akhir` | Label |
|---|---|
| ≥ 40% | Tinggi |
| 15% – 40% | Sedang |
| 5% – 15% | Rendah |
| < 5% | Sangat rendah |

(Ambang adalah ⚙️ dan perlu disesuaikan karena persaingan CPNS umumnya ketat.)

### 6.11 Contoh Ilustrasi (angka fiktif, hanya untuk memperjelas rumus)

Formasi: kuota `K = 5`, pelamar sekarang 400, `f = 1,5` → `A_final = 600`.
`N = 600 × 0,7 × 0,95 ≈ 399`. Misal `μ = 330, σ = 45`, skor pengguna `s = 390` → `z ≈ 1,33`, `q ≈ 0,092`. Rata-rata pesaing lebih tinggi ≈ `399 × 0,092 ≈ 37`. Batas lolos `m×K = 15`. `P_rank` kecil (~0,0002 untuk aproksimasi normal) karena 37 ≫ 15. Artinya skor 390 pun belum cukup di formasi dengan persaingan setinggi itu, dan tool harus menampilkan ini secara jelas serta menyarankan formasi dengan rasio lebih rendah.

## 7. Sumber Data & Pendekatan Scraping

### 7.1 Sumber

| Sumber | Data | Catatan |
|---|---|---|
| Halaman Daftar Formasi SSCASN (publik, tanpa login) | Instansi, jabatan, kuota, kualifikasi, syarat khusus, lokasi | Sumber utama |
| Statistik/rekapitulasi pendaftaran yang dirilis BKN | Jumlah pelamar dan submit per instansi/formasi | Sebagian periode BKN merilis rekap statistik. **Perlu diverifikasi** apakah tersedia per formasi untuk CPNS 2026 |
| Pengumuman instansi (PDF/web) | Syarat khusus, format surat lamaran, jadwal | Perlu parsing semi-manual / ekstraksi teks |
| Regulasi (Permen/Kepmen PANRB, buku panduan SSCASN) | Passing grade, aturan seleksi, batas peserta SKB | Dimasukkan sebagai konfigurasi, bukan scraping |
| Data historis SKD (jika ada) | Distribusi skor untuk kalibrasi `μ, σ` | Kontribusi pengguna opsional dan agregat |

### 7.2 Aturan Scraping (wajib)

1. **Hanya data publik** tanpa login. Tidak ada otomasi akun SSCASN, tidak menembus CAPTCHA atau proteksi apa pun.
2. **Periksa `robots.txt` dan syarat layanan** SSCASN/BKN sebelum membangun. Jika scraping dilarang atau tidak diizinkan, hentikan dan pilih alternatif: meminta akses data resmi ke BKN, atau mode input manual/CSV.
3. **Sopan:** rate limit rendah (mis. ≤ 1 permintaan/detik), jam non-puncak, cache agresif, `User-Agent` yang jelas dengan kontak, backoff bila ada error 429/5xx.
4. **Prioritaskan endpoint JSON publik** yang dipakai halaman daftar formasi daripada merender seluruh halaman. Jangan meniru endpoint terautentikasi.
5. **Tidak menyimpan data pribadi** apa pun dari portal (hanya data formasi yang agregat).
6. **Tampilkan atribusi** dan tautan ke SSCASN; nyatakan bahwa tool ini tidak resmi dan tidak berafiliasi dengan BKN.
7. **Kill switch:** kemampuan menghentikan pengambilan data seketika jika diminta pemilik data.

### 7.3 Frekuensi Pembaruan

| Data | Frekuensi |
|---|---|
| Daftar formasi & kuota | 1× per hari (lebih sering bila ada pengumuman) |
| Jumlah pelamar/submit | Tiap beberapa jam selama masa pendaftaran lewat GitHub Actions (jika tersedia), simpan **snapshot** untuk tren |
| Konfigurasi regulasi | Manual saat ada perubahan |

## 8. Arsitektur Teknis (revisi: web statis di GitHub Pages)

GitHub Pages hanya melayani file statis, jadi **tidak ada backend dan tidak ada database**. Pekerjaan berat dibagi dua: scraping berjalan terjadwal di **GitHub Actions** dan menghasilkan file JSON, sedangkan pencocokan dan perhitungan peluang berjalan di **browser pengguna**. Ini juga bagus untuk privasi karena data diri pengguna tidak pernah dikirim ke server.

```
[GitHub Actions: cron tiap beberapa jam]
        │
        ▼
[Scraper (Python)] → [Normalizer + validasi] → data/*.json
        │                                          │
        └──────────── build & deploy ──────────────┤
                                                   ▼
                                       [GitHub Pages (statis)]
                                                   │
                                                   ▼
        [Browser: muat JSON → Matching Engine (TS) → Monte Carlo (Web Worker) → UI]
```

### 8.1 Tech Stack

| Lapisan | Pilihan | Catatan |
|---|---|---|
| Hosting | **GitHub Pages** | Repo publik pada paket gratis. Tidak boleh ada rahasia/API key di repo |
| Frontend | Vite + TypeScript + React (atau Svelte), Tailwind CSS | Build menjadi file statis. Pakai **hash routing** (`/#/hasil`) karena Pages tidak mendukung rewrite SPA, atau sediakan `404.html` fallback |
| Matching & probabilitas | TypeScript di browser | Fungsi normal CDF (Φ) ditulis sendiri atau pakai `jstat`. Monte Carlo dijalankan di **Web Worker** agar UI tidak macet |
| Pencarian prodi | `fuse.js` (fuzzy search) + tabel mapping sinonim | |
| Data | File JSON statis hasil scraper | Dipecah: `index.json` ringan (ringkasan formasi) + shard per instansi untuk detail. Pages mengompres gzip otomatis |
| Scraper | Python: `httpx`, `selectolax`/`BeautifulSoup`, `pydantic` untuk validasi skema | Playwright hanya sebagai fallback jika benar-benar perlu render JS |
| Otomasi | GitHub Actions: `schedule` (cron) + `workflow_dispatch` (manual) | Deploy dengan `actions/configure-pages` + `actions/deploy-pages` |
| Riwayat snapshot pelamar | File time-series ringkas (CSV/JSON per hari) di branch `data` terpisah | Jangan commit tiap jam ke `main` agar riwayat repo tidak membengkak. Squash/force-push branch `data` secara berkala |
| Penyimpanan input pengguna | Hanya memori browser; opsional `localStorage` dengan tombol hapus | Tanpa akun, tanpa server |
| Ekspor shortlist | Client-side: CSV via Blob, PDF via `window.print()` | |
| Tes | `vitest` (engine TS), `pytest` (scraper & normalizer) | |

### 8.2 Struktur Repo (usulan)

```
cpns-matcher/
├─ .github/workflows/
│   ├─ scrape.yml        # cron: scrape → validasi → commit data → deploy
│   └─ deploy.yml        # build frontend → Pages
├─ scraper/              # kode Python
├─ data/                 # JSON hasil scrape (index.json, shards/)
├─ config/               # passing_grade.json, parameter model, prodi_map.json
├─ web/                  # frontend (Vite + TS)
│   └─ src/engine/       # match.ts, probability.ts, worker.ts
└─ README.md
```

### 8.3 Model Data (JSON, pengganti database)

- `data/index.json`: daftar ringkas formasi (`id`, `instansi`, `jabatan`, `lokasi`, `kuota`, `jenjang`, `pelamar`, `submit`, `updated_at`)
- `data/shards/{instansi}.json`: detail formasi (`prodi[]`, `akreditasi_min`, `ipk_min`, `usia_min/max`, `syarat_khusus_text`, `url_sumber`)
- `data/history/YYYY-MM-DD.json`: snapshot pelamar per formasi untuk tren
- `config/*.json`: passing grade, parameter model (`m`, `r_adm`, `r_hadir`, `f(t)`), bobot preferensi, dengan field `sumber_regulasi` dan `berlaku_dari`
- `config/prodi_map.json`: nama mentah → prodi ternormalisasi + tingkat keyakinan

### 8.4 Batasan GitHub Pages yang perlu diperhatikan

1. **Statis dan tidak real-time.** Cron GitHub Actions bisa tertunda dan tidak cocok untuk pembaruan menit per menit. Targetkan pembaruan tiap beberapa jam dan selalu tampilkan "data per [waktu]".
2. **Repo publik (paket gratis).** Data hasil scrape ikut publik. Pastikan hanya data formasi publik dan tidak ada data pribadi.
3. **Batas ukuran.** Situs Pages dibatasi sekitar 1 GB dan satu file maksimal 100 MB. Pecah data menjadi shard dan hindari memuat semuanya sekaligus di browser.
4. **Scraping dari runner GitHub.** IP runner bisa saja diblokir oleh sumber data. Siapkan penanganan gagal (pakai data terakhir yang valid, tandai "belum terbarui").
5. **Tidak ada notifikasi push.** Fitur F8 diganti dengan tenggat yang tampil di UI dan tombol "Tambah ke kalender" (file `.ics` dibuat di browser).
6. **Tidak ada perhitungan server-side.** Semua rumus bagian 6 harus diimplementasi di TypeScript. Simpan tes dengan hasil acuan agar mudah diverifikasi.

## 9. Kebutuhan Non-Fungsional

| Area | Target |
|---|---|
| Performa | Muat awal < 3 detik di 4G; hasil rekomendasi < 3 detik; simulasi Monte Carlo < 2 detik (di Web Worker, per formasi yang ditampilkan) |
| Ketersediaan | Mengikuti SLA GitHub Pages; data cadangan terakhir yang valid tetap disajikan bila scraping gagal |
| Privasi | Tidak ada server penampung: seluruh input diproses di browser; tanpa login; tidak ada pelacakan atau analitik yang mengirim data diri |
| Keamanan | HTTPS (disediakan Pages); tidak ada kredensial atau rahasia di repo; tidak ada penyimpanan kredensial SSCASN |
| Akurasi data | Tampilkan "data per [waktu]" dan peringatan bila data > 24 jam |
| Aksesibilitas | Dapat dipakai di HP berlayar kecil dan koneksi lambat |
| Kepatuhan | Sesuai UU PDP; disclaimer jelas |

## 10. UX Singkat

1. **Layar 1 — Data diri** (wizard 3 langkah: pendidikan → preferensi → skor SKD opsional)
2. **Layar 2 — Hasil:** kartu formasi berisi jabatan, instansi, lokasi, kuota, rasio persaingan, **peluang (rentang)**, label, tombol "Lihat alasan" dan "Bandingkan"
3. **Layar 3 — Detail formasi:** syarat vs. profil pengguna (✓/✗/?), rincian peluang per tahap, grafik tren pelamar, tautan ke SSCASN
4. **Layar 4 — Bandingkan & ekspor shortlist**

Copy wajib di layar hasil: *"Estimasi, bukan jaminan. Verifikasi syarat di pengumuman resmi instansi dan SSCASN sebelum memilih; pilihan formasi tidak bisa diubah setelah tahap Resume."*

## 11. Metrik Keberhasilan

| Metrik | Target v1 |
|---|---|
| Pengguna menyelesaikan input sampai melihat hasil | ≥ 60% |
| Pengguna yang menyimpan/ekspor shortlist | ≥ 35% |
| Kepuasan ("membantu memilih formasi") | ≥ 4/5 |
| Akurasi hard filter (sampel audit manual 200 formasi) | ≥ 95% |
| Kesalahan data kritis (kuota/syarat salah) | < 1% |
| Kalibrasi model (setelah hasil SKD keluar): peluang prediksi vs. hasil aktual | Brier score membaik dibanding baseline 1/(rasio) |

## 12. Risiko & Mitigasi

| # | Risiko | Dampak | Mitigasi |
|---|---|---|---|
| R1 | **Jumlah pelamar per formasi tidak tersedia publik** | Peluang tidak bisa dihitung presisi | Gunakan statistik BKN bila ada; fallback: rasio historis per jenis jabatan + input pengguna; tampilkan keyakinan rendah |
| R2 | **Scraping dilarang/diblokir** | Pipeline data mati | Cek ToS & robots.txt; minta akses resmi; fallback impor CSV/manual; desain agar sumber data bisa diganti |
| R3 | Parsing syarat khusus tidak akurat (teks bebas) | Rekomendasi keliru | Tandai `PERLU DICEK`, selalu tautkan sumber asli, review manual formasi berisiko tinggi |
| R4 | Pengguna menganggap peluang = jaminan | Keputusan buruk | Rentang, label keyakinan, disclaimer menonjol, penjelasan asumsi |
| R5 | Aturan seleksi berubah (passing grade, `m`) | Model usang | Konfigurasi terversi; peringatan bila aturan belum diverifikasi |
| R6 | Distribusi skor SKD tidak tersedia | `μ, σ` tidak akurat | Pakai distribusi nasional historis + kontribusi data agregat pengguna; label keyakinan |
| R7 | Beban server saat tenggat | Layanan lambat | Cache hasil, hitung Monte Carlo di klien atau antrean |
| R8 | Penipuan/tiruan situs (phishing mengatasnamakan CPNS) | Pengguna tertipu | Jangan pernah meminta data sensitif; peringatan anti-phishing di setiap halaman |
| R9 | **Tenggat sempit** (beberapa formasi tutup pertengahan Desember) | Tool selesai setelah banyak pelamar sudah memutuskan | MVP sangat ringkas dulu (lihat Fase 0), jalur manual untuk pengguna yang mendesak |
| R10 | Batasan GitHub Pages (statis, repo publik, cron tidak real-time, IP runner diblokir) | Data kurang segar atau pipeline gagal | Pembaruan tiap beberapa jam + label waktu data; fallback ke data valid terakhir; shard data; bila perlu pindah ke hosting dengan backend ringan |

## 13. Rencana Rilis

| Fase | Isi | Perkiraan |
|---|---|---|
| **Fase 0 — Proof of concept (1–3 hari)** | Ambil data formasi dari halaman publik (jika diizinkan), simpan ke CSV/SQLite, hard filter berdasarkan jenjang + jurusan + usia lewat skrip/CLI atau web sederhana | Segera |
| **Fase 1 — MVP (±1–2 minggu)** | Situs statis di GitHub Pages: form data diri, hard filter + skor preferensi di browser, rasio persaingan sederhana (pelamar÷kuota bila tersedia), hasil terurut, ekspor shortlist; workflow Actions untuk scrape terjadwal | |
| **Fase 2 — Model peluang** | Model 6.2–6.8 dengan Monte Carlo, skenario "bagaimana kalau", label keyakinan | |
| **Fase 3 — Penyempurnaan** | Snapshot harian + proyeksi pelamar, notifikasi tenggat, kalibrasi dari hasil SKD | |

## 14. Pertanyaan Terbuka

1. Apakah SSCASN/BKN mengizinkan pengambilan data otomatis, dan adakah API/data terbuka resmi?
2. Apakah jumlah pelamar/submit per formasi ditampilkan publik untuk CPNS 2026? Dalam format apa?
3. Aturan resmi terbaru: passing grade per jenis formasi, jumlah peserta yang maju ke SKB (`m`), dan mekanisme perangkingan SKD.
4. Adakah data historis distribusi skor SKD (atau hasil per instansi) yang boleh dipakai untuk kalibrasi?
5. Cakupan awal: semua instansi pusat + daerah, atau mulai dari instansi pusat saja (formasi pemda belum seluruhnya diumumkan)?
6. Apakah pengguna perlu akun untuk menyimpan shortlist, atau cukup penyimpanan lokal di perangkat?
7. Cakupan jalur: CPNS saja, atau juga PPPK dan sekolah kedinasan?

## 15. Skill untuk Agent Pengembang

Daftar skill (instruksi reusable) yang disarankan untuk agent yang membangun dan memelihara proyek ini. Katalog skill yang ada belum memiliki skill yang relevan, jadi kelimanya perlu dibuat sendiri. Setiap skill wajib memuat bagian **"Yang tidak boleh dilakukan"**.

| # | Skill | Dipakai untuk | Isi inti | Yang tidak boleh dilakukan |
|---|---|---|---|---|
| S1 | `scraping-sopan` | Bagian 7 dan `scraper/` | Cek `robots.txt` dan syarat layanan sebelum membangun; rate limit rendah (≤ 1 req/detik); cache; backoff untuk 429/5xx; `User-Agent` jelas; simpan respons mentah + timestamp; hanya data publik | Login otomatis ke SSCASN, menembus CAPTCHA/proteksi, meniru endpoint terautentikasi, mengambil data pribadi |
| S2 | `normalisasi-formasi` | Normalizer dan `config/prodi_map.json` | Parsing syarat pendidikan/jurusan dari teks bebas; pemetaan prodi ke sinonim; skema JSON tervalidasi (`pydantic`); tandai `PERLU DICEK` bila ambigu | Menebak syarat yang tidak jelas; membuang formasi yang gagal diparse tanpa tanda |
| S3 | `estimasi-peluang` | Bagian 6 dan `web/src/engine/` | Implementasi rumus 6.2–6.8 di TypeScript; parameter hanya dari `config/`; Monte Carlo di Web Worker; keluaran berupa rentang + label keyakinan; tes dengan kasus acuan (termasuk contoh 6.11) | Menampilkan angka tunggal tanpa rentang; menyembunyikan asumsi; menanam parameter di kode |
| S4 | `verifikasi-regulasi` | `config/passing_grade.json` dan parameter seleksi | Passing grade, batas peserta SKB (`m`), dan aturan seleksi hanya dari sumber resmi (Permen/Kepmen PANRB, buku panduan SSCASN, pengumuman instansi); catat `sumber_regulasi` dan `berlaku_dari` | Memakai angka dari ingatan atau artikel berita sebagai sumber tunggal |
| S5 | `privasi-dan-keamanan` | Seluruh proyek | Input pengguna diproses di browser; tidak ada rahasia/API key di repo; disclaimer dan peringatan anti-phishing di UI; tinjau setiap perubahan yang menyentuh input pengguna | Meminta atau menyimpan NIK, nomor KK, password SSCASN, atau OTP; menambah analitik yang mengirim data diri |

**Urutan pembuatan yang disarankan:** S1 → S4 → S3 → S2 → S5. S1 dan S4 dahulu karena menentukan apakah data dan parameter boleh dan benar dipakai; sisanya mengikuti.

## 16. Disclaimer Produk (untuk ditampilkan ke pengguna)

> Aplikasi ini tidak resmi dan tidak berafiliasi dengan BKN, Kementerian PANRB, atau instansi mana pun. Data diambil dari sumber publik dan dapat tertinggal atau keliru. Peluang lolos adalah estimasi statistik berdasarkan asumsi yang ditampilkan, bukan jaminan. Selalu verifikasi persyaratan di pengumuman resmi instansi dan portal SSCASN (`sscasn.bkn.go.id`). Jangan pernah membagikan NIK, nomor KK, password, atau kode OTP kepada pihak mana pun, termasuk aplikasi ini.