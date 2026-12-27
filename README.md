# Bubu Belajar / Bubu Kids — Aplikasi Calistung Anak (Web-First, Siap Android)

Aplikasi belajar membaca (suku kata / phonics), menulis (*smart tracing*), berhitung konkret, dan mini-game **Tebak Seru** untuk anak usia dini (3–7 tahun).
- **Warm Vibrant / Toybox Bright**: latar krem hangat yang tenang dipadukan tombol & aksen cerah empuk.
- **Bilingual (🇮🇩 Indonesia & 🇬🇧 English)**: ganti bahasa instan 1 ketuk, siap pasar Indonesia & Global!
- **100% Offline-First & Bebas Iklan**: semua progres tersimpan lokal (`localStorage`).
- **Cetak Lembar Kerja PDF (A4)**: pratinjau langsung di menu Orang Tua untuk latihan menulis & berhitung di kertas.
- **Siap Monetisasi**: selama fase Beta semua fitur gratis 100% (`unlockAll: true` di `js/config.js`).

## Struktur Proyek
- `index.html` — kerangka utama (mobile-first, preload maskot, overlay cetak A4)
- `styles.css` — sistem desain Warm Vibrant + `@media print` untuk PDF A4
- `manifest.json` — konfigurasi PWA (bisa dipasang di layar utama HP)
- `assets/` — ilustrasi maskot Bubu (`milo-happy.jpg`, `milo-celebrate.jpg`, `milo-sleepy.jpg`)
- `data/content-id.js` & `data/content-en.js` — data kurikulum modular bilingual
- `js/config.js` — sakelar fitur & monetisasi (`unlockAll`, `freeLimits`, `timerOptions`)
- `js/state.js` — penyimpanan progres lokal
- `js/audio.js` — mesin SFX & BGM (Web Audio API) + narasi suara bilingual
- `js/tracing.js` — mesin menulis *Smart Tracing* (HTML5 Canvas)
- `js/app.js` — pengatur navigasi, seluruh modul belajar, kuis, dan cetak lembar kerja

## Cara Menjalankan Lokal
```bash
npx serve .
# atau
python3 -m http.server 8080
```
Buka `http://localhost:8080` di browser.

## Nanti Saat Siap ke Android (Google Play)
```bash
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Bubu Belajar" "com.namamu.bububelajar" --web-dir .
npx cap add android && npx cap open android
```

## Nanti Saat Siap Monetisasi
Ubah di `js/config.js`:
```js
unlockAll: false,
```
dan sesuaikan batas gratis di `freeLimits`.
