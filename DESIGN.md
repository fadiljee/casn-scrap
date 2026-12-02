# DESIGN.md: CPNS Matcher

Panduan desain UI untuk web CPNS Matcher (lihat `prd.md`). Dokumen ini dipakai agent dan developer sebagai acuan tunggal untuk tampilan, komponen, dan teks antarmuka.

| | |
|---|---|
| **Versi** | 0.1 (draft) |
| **Platform** | Web statis di GitHub Pages, mobile-first |
| **Bahasa UI** | Indonesia (format angka dan tanggal `id-ID`) |
| **Referensi visual** | Gambar landing page SaaS yang diunggah pengguna (selanjutnya disebut "referensi") |

---

## 1. Arah Visual

Referensi menetapkan arah yang harus diikuti: **terang, bersih, dan ramah**, dengan latar gradasi biru langit, tombol pil biru terang, kartu putih berlengkung besar, dan satu kartu sorotan berwarna biru penuh. Dari situ kita ambil **bahasa visualnya**, bukan merek, logo, atau teksnya.

**Satu hal yang dibuat menonjol:** motif **batang kapsul vertikal** (batang bulat dengan satu batang biru menyala di antara batang abu-abu). Motif ini dipakai ulang sebagai grafik distribusi skor dan pratinjau peluang. Di luar itu, tampilan dibiarkan tenang.

**Kesan yang dituju:** terpercaya dan menenangkan. Pengguna sedang membuat keputusan penting dan cemas, jadi tampilan tidak boleh ramai, tidak memakai warna alarm berlebihan, dan angka harus mudah dibaca.

### Yang diambil dari referensi
- Latar hero gradasi biru langit ke putih, dengan "awan" lembut
- Judul besar sans-serif berbobot sedang dengan jarak huruf rapat
- Tombol pil: biru solid (utama) dan hitam-pekat/netral (sekunder)
- Navigasi mengambang berbentuk pil
- Kartu putih dengan sudut sangat bulat dan bayangan halus
- Satu kartu sorotan biru bergradasi di antara kartu putih
- Ikon dalam lingkaran biru dengan panah kecil
- Mockup produk di hero (kita ganti dengan pratinjau hasil yang nyata)
- Akordeon untuk FAQ, bagian bergradasi untuk newsletter/penutup

### Yang tidak diikuti
- Nama, logo, dan salinan teks referensi
- Label huruf kapital kecil di atas judul seksi (tidak membawa informasi)
- Bagian harga, integrasi, dan newsletter (tidak relevan untuk produk ini)
- Watermark pada gambar referensi

## 2. Prinsip Desain

1. **Angka lebih penting dari hiasan.** Peluang, kuota, dan rasio persaingan adalah isi utama; semua elemen lain mendukungnya.
2. **Jujur terhadap ketidakpastian.** Peluang selalu tampil sebagai rentang dengan penanda median dan label keyakinan, tidak pernah satu angka besar tanpa konteks.
3. **Warna tidak sendirian.** Status selalu disertai teks dan ikon, bukan hanya warna.
4. **Tenang saat kabar buruk.** Peluang rendah ditampilkan netral dan informatif (abu-biru), bukan merah menakutkan, disertai saran langkah berikutnya.
5. **Mobile dulu.** Sebagian besar pelamar memakai HP dengan koneksi tidak stabil. Tidak ada gambar berat, tidak ada animasi yang menghalangi.
6. **Satu aksi utama per layar.**

## 3. Design Tokens

### 3.1 Warna

| Token | Hex | Pemakaian |
|---|---|---|
| `--primary` | `#1D5FFF` | Tombol utama, tautan, elemen aktif, batang sorotan |
| `--primary-hover` | `#154CD6` | Hover/pressed tombol utama |
| `--primary-deep` | `#0F3AA8` | Teks di atas latar biru muda, fokus kuat |
| `--sky-300` | `#A9CBFF` | Ujung atas gradasi hero |
| `--sky-200` | `#CFE2FF` | Bagian tengah gradasi, garis aksen lembut |
| `--sky-100` | `#EAF3FF` | Latar chip terpilih, panel info |
| `--ink` | `#121A2B` | Judul dan teks utama (biru-hitam, bukan hitam murni) |
| `--ink-2` | `#4A5470` | Teks isi sekunder |
| `--muted` | `#667089` | Keterangan, placeholder (hanya teks ≥ 14 px) |
| `--line` | `#E3E8F2` | Garis tepi dan pemisah |
| `--surface` | `#F5F7FB` | Latar seksi bergantian, latar input |
| `--white` | `#FFFFFF` | Kartu |

**Warna status peluang** (selalu dipasangkan dengan teks label dan ikon):

| Label | Teks/ikon | Latar | Catatan |
|---|---|---|---|
| Tinggi | `#12805C` | `#E6F6EF` | |
| Sedang | `#8A5300` | `#FFF3DF` | |
| Rendah | `#B8501E` | `#FDEFE6` | |
| Sangat rendah | `#5B6478` | `#EDF0F6` | Sengaja netral, bukan merah |
| Perlu dicek | `#0F3AA8` | `#EAF3FF` | Untuk formasi dengan data syarat tidak lengkap |
| Error/galat | `#C0362C` | `#FDECEA` | Hanya untuk kesalahan sistem/validasi |

**Gradasi:**
```css
--grad-hero: linear-gradient(180deg, #BFD9FF 0%, #E4EFFF 45%, #FFFFFF 100%);
--grad-cloud: radial-gradient(60% 40% at 20% 8%, rgba(255,255,255,.9), transparent 70%),
              radial-gradient(50% 35% at 85% 18%, rgba(255,255,255,.7), transparent 70%);
--grad-highlight: linear-gradient(160deg, #1D5FFF 0%, #4C8BFF 100%);
```

Aturan kontras: teks isi minimal 4,5:1, teks besar dan elemen UI minimal 3:1. Teks putih di atas `--grad-highlight` hanya untuk ukuran ≥ 16 px.

### 3.2 Tipografi

**Satu keluarga huruf: Plus Jakarta Sans** (Google Fonts; bobot 400, 500, 600, 700; subset Latin). Alasannya: geometris dan ramah seperti referensi, dan terbaca baik untuk bahasa Indonesia. Siapkan *fallback* `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.

| Peran | Ukuran / tinggi baris (desktop) | Mobile | Bobot | Jarak huruf |
|---|---|---|---|---|
| Display (judul hero) | 56 / 60 | 36 / 40 | 600 | -0.02em |
| H2 (judul seksi) | 40 / 44 | 28 / 34 | 600 | -0.015em |
| H3 (judul kartu) | 24 / 30 | 20 / 26 | 600 | -0.01em |
| Body | 16 / 26 | 16 / 26 | 400 | 0 |
| Body kecil | 14 / 22 | 14 / 22 | 400–500 | 0 |
| Keterangan | 12 / 18 | 12 / 18 | 500 | 0.01em |
| Angka peluang (besar) | 44 / 48 | 36 / 40 | 700 | -0.02em |

- Angka memakai `font-variant-numeric: tabular-nums` agar sejajar.
- Panjang baris isi ≤ 70 karakter.
- Judul memakai *sentence case*. **Tidak ada teks kapital semua** dan tidak ada kata tunggal yang diwarnai/dimiringkan di tengah judul.

### 3.3 Spasi, Radius, Bayangan

```css
--space: 4px;            /* skala: 4, 8, 12, 16, 24, 32, 48, 64, 96 */
--radius-card: 24px;     /* kartu utama */
--radius-panel: 16px;    /* panel di dalam kartu */
--radius-input: 14px;
--radius-pill: 999px;    /* tombol, chip, navigasi, kapsul */
--shadow-card: 0 1px 2px rgba(18,26,43,.04), 0 12px 32px -12px rgba(29,95,255,.18);
--shadow-float: 0 8px 24px -8px rgba(18,26,43,.18);
--container: 1120px;
```

Radius **bertingkat** (24 → 16 → pil), tidak disamaratakan. Bayangan hanya pada kartu yang bisa diklik atau naik di atas latar.

### 3.4 Mode Gelap (opsional, v1.1)

Referensi hanya terang, jadi v1 terang saja. Bila ditambahkan: latar `#0E1424`, kartu `#151D33`, teks `#E8ECF7`, `--primary` naik ke `#5B8DFF`; status memakai latar transparan 14% dari warna teksnya.

## 4. Layout & Wireframe

Rata kiri untuk isi dan formulir. Rata tengah hanya untuk judul hero dan judul seksi. Grid 12 kolom di desktop, 4 kolom di mobile; jarak antarseksi 96 px (mobile 56 px).

### 4.1 Halaman Awal (hero + isi formulir singkat)

```
┌──────────────────────────────────────────────┐
│ [logo]   ( Beranda  Cara kerja  Tanya jawab )   [Mulai cocokkan] │  ← nav pil mengambang
│                                                │
│        Temukan formasi CPNS yang                │
│        cocok untukmu                            │  ← Display, tengah
│   Masukkan data dirimu, lihat formasi yang      │
│   memenuhi syarat dan peluang lolosnya.         │
│        [ Mulai cocokkan ]  [ Cara kerja ]       │
│                                                │
│   ┌────────────── pratinjau hasil ───────────┐ │  ← kartu hasil nyata (bukan gambar)
│   │ Formasi cocok: 38     ▮▮▮█▮▮▮▮▮           │ │     + batang kapsul
│   └──────────────────────────────────────────┘ │
├──────────────────────────────────────────────┤
│ Cara kerjanya                [Lihat contoh]    │
│ ┌────────┐ ┌══════════┐ ┌────────┐            │  ← 3 kartu, tengah = sorotan biru
│ │ Syarat │ │ Peluang  │ │ Bandingkan │         │
│ └────────┘ └══════════┘ └────────┘            │
├──────────────────────────────────────────────┤
│ Tanya jawab (akordeon)                         │
├──────────────────────────────────────────────┤
│ Catatan penting (disclaimer) + footer          │
└──────────────────────────────────────────────┘
```

Tiga kartu "cara kerja" memakai pola referensi (kartu tengah berwarna biru). Isi tiga kartu itu memang berurutan (isi data, lihat formasi, bandingkan), jadi penomoran diperbolehkan di sini.

### 4.2 Wizard Data Diri (3 langkah)

```
┌─────────────── kartu putih, maks 640 px ───────────────┐
│ Langkah 1 dari 3 · Pendidikan         ●━━━○━━━○         │
│                                                         │
│ Jenjang pendidikan   [ S1                          ▾ ]  │
│ Program studi        [ Cari prodi…                   ]  │
│ Akreditasi prodi     [ Unggul / A / B …            ▾ ]  │
│ Tahun lulus   [ 2025 ]     IPK  [ 3,45 ]  skala [ 4 ]   │
│                                                         │
│ [ Kembali ]                              [ Lanjut ]      │
└─────────────────────────────────────────────────────────┘
```

Langkah 2: preferensi (lokasi, instansi, bidang). Langkah 3: estimasi skor SKD (opsional; ada tautan "Lewati, pakai asumsi rata-rata"). Data tersimpan di memori browser dan bisa dihapus lewat tombol "Hapus data saya".

### 4.3 Hasil

```
┌ Ringkasan ─────────────────────────────────────────────┐
│ 38 formasi memenuhi syarat · data per 2 Des 2026, 14.00 │
│ [Paling cocok] [Peluang tertinggi] [Strategis]    Filter │
├────────────────────────────────────────────────────────┤
│ ┌ Kartu formasi ──────────────────────────────────────┐ │
│ │ Analis Keuangan · Kementerian X · Palembang         │ │
│ │ Kuota 6 · Pelamar 412 · Rasio 69 : 1                │ │
│ │ Peluang  ▭▭▭▭▭▭▭▬▬▬▬▭▭▭▭  12% – 25%   [Sedang]      │ │
│ │ Keyakinan data: ●●○  [Lihat alasan] [Bandingkan]    │ │
│ └─────────────────────────────────────────────────────┘ │
│ ┌ Kartu formasi … ┐                                      │
└────────────────────────────────────────────────────────┘
```

Desktop: filter di panel kiri (280 px), daftar di kanan. Mobile: filter masuk *bottom sheet*, tab hasil bisa digeser horizontal.

### 4.4 Detail Formasi

Dua kolom di desktop (kiri: syarat vs profil; kanan: peluang). Mobile: satu kolom bersusun dengan ringkasan peluang di atas.

```
Judul formasi + instansi                              [Buka di SSCASN]
┌ Syarat vs profilmu ─────────┐ ┌ Peluang lolos ─────────────────────┐
│ ✓ Pendidikan  S1            │ │  12% – 25%   [Sedang]               │
│ ✓ Prodi       Akuntansi     │ │  Rentang = persentil 10 sampai 90   │
│ ✓ Akreditasi  A             │ │  Tahap: Administrasi ▸ SKD ▸ SKB    │
│ ? Sertifikat  perlu dicek   │ │  Distribusi skor [batang kapsul]    │
└─────────────────────────────┘ │  Skenario: skor SKD [──●────]       │
                                └─────────────────────────────────────┘
Tren pelamar (garis sederhana) · Asumsi yang dipakai (akordeon)
```

### 4.5 Perbandingan

Tabel dengan kolom lengket untuk label baris; 2–5 formasi berdampingan, bisa digeser horizontal di mobile. Baris yang berbeda antar formasi diberi latar `--sky-100` tipis.

## 5. Komponen

| Komponen | Spesifikasi |
|---|---|
| **Navigasi** | Pil putih mengambang (tinggi 56 px, `--shadow-float`), menempel di atas. Di mobile berubah menjadi bar atas dengan menu *drawer*. Item aktif memakai latar putih bertepi `--line` di dalam pil abu muda. |
| **Tombol utama** | Pil, `--primary`, teks putih 15 px/600, tinggi 44 px (mobile 48), padding horizontal 24 px. Hover `--primary-hover`. |
| **Tombol sekunder** | Pil, latar `--ink`, teks putih (mengacu tombol "Schedule a Demo" pada referensi). Dipakai sekali per layar. |
| **Tombol tersier** | Pil, latar putih, tepi `--line`, teks `--ink`. Untuk "Kembali", "Lihat alasan". |
| **Input** | Tinggi 48 px, radius 14 px, latar `--surface`, tepi `--line`; fokus: tepi `--primary` + cincin 3 px `rgba(29,95,255,.25)`. Label di atas, bantuan di bawah (14 px, `--ink-2`). |
| **Chip** | Pil tinggi 36 px untuk pilihan ganda (provinsi, bidang). Terpilih: latar `--sky-100`, tepi `--primary`, ikon centang. |
| **Stepper wizard** | Tiga titik tersambung garis; langkah aktif biru, selesai biru dengan centang. |
| **Kartu** | Putih, radius 24, `--shadow-card`, padding 24 (mobile 20). Kartu sorotan: `--grad-highlight`, teks putih. Maksimal satu kartu sorotan per baris. |
| **Ikon lingkaran** | Lingkaran 36 px `--primary` berisi ikon putih (panah, centang), mengikuti referensi. |
| **Meter peluang** | Trek horizontal setinggi 12 px, radius pil, latar `#E6ECF7`. Rentang p10–p90 diisi `--primary`; penanda median berupa titik putih bertepi biru 16 px. Angka rentang di kanan, label status di bawah/samping. |
| **Grafik distribusi skor** | Batang kapsul vertikal (lebar 14 px, radius pil) abu `#E6ECF7`; batang yang memuat skor pengguna berwarna `--grad-highlight` dengan *tooltip* "Skormu". Ini motif utama produk. |
| **Lencana status** | Pil kecil (tinggi 26 px) memakai pasangan warna di 3.1 + ikon (lingkaran terisi, segitiga, titik, tanda tanya). |
| **Indikator keyakinan data** | Tiga titik (●●○). Tiap tingkat punya teks: "Data lengkap", "Sebagian diperkirakan", "Banyak asumsi". |
| **Tab hasil** | Pil dalam wadah abu muda; tab aktif putih dengan bayangan kecil. |
| **Akordeon (FAQ, asumsi)** | Kartu putih, radius 16, ikon plus/minus di kanan, animasi buka 200 ms. |
| **Tabel perbandingan** | Header lengket, sel 56 px, garis pemisah `--line`, angka rata kanan. |
| **Bottom sheet** (mobile) | Radius atas 24, pegangan 36×4 px, *backdrop* `rgba(18,26,43,.4)`. |
| **Toast** | Pil gelap di bawah layar, 3 detik, memakai kata kerja yang sama dengan tombolnya ("Disimpan"). |
| **Skeleton** | Blok `--surface` dengan kilau lembut; dipakai saat data JSON dimuat dan saat Web Worker menghitung. |

## 6. Gaya Konten (Bahasa Indonesia)

- Nada: jelas, sopan, tidak menggurui. *Sentence case*, kata kerja aktif, tanpa tanda seru berlebihan.
- Sapaan: "kamu".
- Tombol menyebut hasilnya: "Cocokkan formasi", "Simpan ke daftar", "Unduh daftar (CSV)". Nama aksi konsisten di seluruh alur (tombol "Simpan ke daftar" menghasilkan toast "Disimpan ke daftar").
- Hindari istilah teknis: pakai "peluang lolos", bukan "probabilitas posterior"; "perkiraan jumlah pelamar", bukan "proyeksi A_final".

**Contoh teks inti**

| Tempat | Teks |
|---|---|
| Judul hero | Temukan formasi CPNS yang cocok untukmu |
| Subjudul | Masukkan data dirimu, lihat formasi yang memenuhi syarat dan perkiraan peluang lolosnya. |
| Peluang | "Perkiraan peluang lolos: 12% sampai 25%" |
| Penjelasan rentang | "Angka ini perkiraan, bukan jaminan. Rentangnya menunjukkan ketidakpastian jumlah pelamar dan skor." |
| Status perlu dicek | "Syarat formasi ini belum terbaca lengkap. Cek pengumuman instansi sebelum memilih." |
| Peluang sangat rendah | "Persaingan di formasi ini sangat ketat untuk skormu. Lihat 3 formasi serupa dengan persaingan lebih longgar." |
| Data lama | "Data terakhir diperbarui 2 Des 2026, 14.00. Jumlah pelamar bisa sudah berubah." |
| Skor SKD kosong | "Tanpa skor SKD, kami memakai rata-rata nasional. Hasilnya kurang akurat." |
| Galat muat data | "Data formasi belum bisa dimuat. Periksa koneksi, lalu coba lagi." + tombol "Coba lagi" |
| Hasil kosong | "Belum ada formasi yang cocok. Coba longgarkan lokasi atau tambah pilihan instansi." |
| Peringatan hari-H | "Pilihan formasi di SSCASN tidak bisa diubah setelah tahap Resume. Pastikan syaratnya di pengumuman resmi." |
| Anti-phishing | "Kami tidak pernah meminta NIK, nomor KK, kata sandi, atau kode OTP." |

Disclaimer lengkap (bagian 16 `prd.md`) tampil di footer setiap halaman, dan versi satu kalimat tampil tepat di atas daftar hasil.

## 7. Gerak (Motion)

- **Satu momen terencana:** di hero, batang kapsul pada pratinjau naik berurutan sekali saat halaman dimuat (±900 ms), lalu diam.
- **Gerak yang menjawab aksi pengguna:** akordeon dan *bottom sheet* terbuka (200–250 ms), meter peluang bergeser halus saat slider skenario diubah (150 ms), toast muncul.
- Tidak ada animasi masuk di tiap seksi dan tidak ada efek hover di setiap kartu. Kartu yang bisa diklik cukup naik 2 px dan bayangannya menguat.
- Hormati `prefers-reduced-motion`: semua animasi dimatikan dan nilai langsung tampil.

## 8. Aksesibilitas

- Target sentuh minimal 44×44 px; jarak antar target 8 px.
- Fokus keyboard selalu terlihat (cincin 3 px `--primary`, jarak 2 px) dan urutan tab mengikuti urutan visual.
- Status tidak hanya lewat warna; meter peluang punya teks alternatif ("Perkiraan peluang 12 sampai 25 persen, median 18 persen").
- Grafik batang kapsul memiliki tabel data tersembunyi untuk pembaca layar dan tombol "Tampilkan sebagai tabel".
- Formulir: label terhubung ke input, pesan galat spesifik dan ditempatkan dekat kolomnya (mis. "IPK harus antara 0 dan 4").
- Tidak ada konten yang hanya muncul saat hover.
- Mendukung zoom teks 200% tanpa kehilangan fungsi. Bahasa dokumen `lang="id"`.

## 9. Responsif

| Breakpoint | Perilaku |
|---|---|
| < 640 px | Satu kolom; nav jadi bar atas; filter di bottom sheet; tabel perbandingan menggulir horizontal |
| 640–1023 px | Kartu formasi satu kolom lebar penuh; filter di panel yang bisa dilipat |
| ≥ 1024 px | Panel filter 280 px di kiri, daftar di kanan; detail formasi dua kolom |

Wadah isi maksimal `--container` (1120 px). Tabel dan diagram lebar menggulir di dalam wadahnya sendiri, halaman tidak boleh menggulir ke samping.

## 10. Catatan Implementasi (GitHub Pages)

- **Tanpa gambar berat.** Awan, gradasi, dan mockup dibuat dengan CSS/SVG inline. Pratinjau hero adalah komponen nyata dengan data contoh, bukan tangkapan layar.
- **Font:** muat dari Google Fonts dengan `display=swap`, atau *self-host* subset Latin agar cepat di koneksi lambat.
- **Tailwind:** daftarkan token di `tailwind.config` (warna, radius, bayangan di atas) agar tidak ada nilai sembarang di komponen.
- **Routing:** hash routing (`/#/hasil`, `/#/formasi/{id}`) karena Pages tidak mendukung *rewrite*.
- **Perhitungan peluang** berjalan di Web Worker; tampilkan *skeleton* pada meter selama menghitung dan jangan memblokir UI.
- **Ikon:** satu set ikon garis seragam (mis. Lucide) dengan tebal garis 1,75 px, dipasang inline (SVG).
- **Performa:** target *Largest Contentful Paint* < 2,5 detik di 4G; data dimuat bertahap (`index.json` dahulu, detail per instansi saat dibutuhkan).
- **Ekspor:** CSV lewat Blob, PDF lewat `window.print()` dengan stylesheet cetak yang menghapus nav dan bayangan.

## 11. Daftar Periksa Sebelum Rilis

- [ ] Semua teks isi memenuhi kontras 4,5:1
- [ ] Peluang selalu tampil sebagai rentang + label keyakinan data
- [ ] Peringatan "pilihan formasi tidak bisa diubah" tampil sebelum pengguna menyimpan shortlist
- [ ] Disclaimer dan peringatan anti-phishing ada di footer
- [ ] Tidak ada elemen yang meminta NIK/KK/kata sandi/OTP
- [ ] Mobile 360 px: tidak ada gulir horizontal pada halaman
- [ ] `prefers-reduced-motion` dihormati
- [ ] Keyboard-only: seluruh alur bisa diselesaikan
- [ ] Data lama (> 24 jam) menampilkan peringatan