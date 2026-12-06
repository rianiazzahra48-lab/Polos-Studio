# Toko Online – Pertemuan 2 (RPS 12–13)

Aplikasi toko online (Node.js, **tanpa dependensi**) yang menerapkan ketentuan PPT:
sitemap 8 halaman, alur pesanan 6 langkah, sheet Produk (8 produk + HPP, Margin = Harga−HPP, Margin % = Margin/Harga, terkunci),
kupon, dropdown status & metode bayar (validasi), hak akses editor/penampil, dashboard, GA4, tabel infrastruktur,
menu "Toko Online" (Gemini placeholder, aktif di pertemuan 3), backup.

## Jalankan lokal
    node server.js        # http://localhost:3000
Login pengelola (`#/admin`): editor `admin123`, penampil (dosen) `dosen123`.

## Deploy ke Render
1. Push folder ini ke repo GitHub.
2. Render → New → **Blueprint** (otomatis baca `render.yaml`) atau New → Web Service: Build `echo ok`, Start `node server.js`, Health Check `/healthz`.
3. Environment: `ADMIN_PASSWORD`, `VIEWER_PASSWORD`, `TOKO_NAMA`, `WA_NUMBER` (62812…), `REKENING`, `ALAMAT`, `GA_ID` (G-XXXXXXX).
4. Buka URL `*.onrender.com`, lalu jalankan PageSpeed Insights.

Catatan: disk paket gratis Render bersifat sementara; data (data/db.json) hilang saat redeploy/restart.
Unduh backup dari Area Pengelola → Infrastruktur, atau tambahkan Persistent Disk (mount ke `/var/data`, set `DATA_DIR=/var/data`).
