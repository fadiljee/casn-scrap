# DESIGN.md: CPNS Matcher

## Identity & Purpose
- **Product**: CPNS Matcher (pencocokan formasi dan estimasi peluang lolos CPNS 2026, tidak resmi, berjalan penuh di browser).
- **Audience**: Pelamar CPNS Indonesia (lulusan SMA/SMK, D3/D4, S1, S2, jalur umum dan afirmasi) yang butuh keputusan berbasis data di HP maupun desktop.
- **Visual Language**: Layanan publik modern yang tenang, terpercaya, dan jernih membaca angka.
- **Dial**: `ENERGY 1 / RHYTHM 2 / MOTION 1`

## Palette (WCAG AA Verified via contrast-check.py)
- **Core neutral (Light)**: `#F7F6F2` (canvas kertas resmi hangat), `#FFFFFF` (permukaan kartu), `#EFECE4` (permukaan sekunder), `#172121` (tinta utama, 15.22:1), `#4A5555` (tinta sekunder, 7.72:1), `#C9C5B9` (garis tepi).
- **Core neutral (Dark)**: `#111615` (canvas gelap), `#192120` (permukaan kartu), `#222C2B` (permukaan sekunder), `#F1F3F2` (tinta utama, 16.39:1), `#B0BCBA` (tinta sekunder, 8.40:1), `#394846` (garis tepi).
- **One deliberate accent**: `#0F5C4C` (hijau zamrud tenang, 7.91:1 dengan putih) di terang; `#3DB89C` (7.10:1 dengan `#0A1D18`) di gelap. Dipakai hanya pada aksi utama, langkah aktif, dan fokus.
- **Semantic status (paired with text/symbol, never color-only)**:
  - Peringatan: `#8A4B08` / `#FEF6E7` (terang), `#F0B45A` / `#2D2212` (gelap).
  - Risiko/Gugur: `#9E1F1F` / `#FDF0F0` (terang), `#F28B82` / `#2E1616` (gelap).

## Typography
- **Display & UI**: `Plus Jakarta Sans`, fallback `system-ui, sans-serif`. Dipilih karena karakter geometris bersih dengan keterbacaan tinggi untuk teks bahasa Indonesia dan label formulir panjang.
- **Numeric & Data**: `IBM Plex Mono`, fallback `ui-monospace, monospace` dengan `font-variant-numeric: tabular-nums` khusus untuk rasio persaingan, kuota, rentang persen peluang, dan skor SKD agar angka sejajar vertikal saat dibandingkan.

## Identity Motif & Layout Rules
- **Motif**: Garis tepi atas tipis berwarna aksen pada lembar keputusan (dossier/arsip seleksi) dan angka tabular dengan rentang kepercayaan visual (bar p10 hingga p90 + titik median).
- **Radius**: Terukur dan konsisten (`6px` input/tombol, `10px` kartu/dialog), tanpa gaya serba pil.
- **Elevation**: Permukaan datar dengan batas jelas; bayangan tipis hanya pada dialog modal dan bilah bandingkan melayang.
- **Motion (Dial 1)**: Hanya transisi status hover/focus dan buka dialog, berhenti penuh saat `prefers-reduced-motion: reduce`.
