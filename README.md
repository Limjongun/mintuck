# MintTuck

Etalase web dengan 120 alat browser dan satu permainan memori. Seluruh pemrosesan alat berlangsung di perangkat pengguna. Katalog terbagi dalam 10 kelompok dengan 12 alat per kelompok. Pilih kategori atau ketik nomor tiga digit di pencarian.

## Menjalankan secara lokal

Gunakan server statis dari direktori proyek.

```sh
python3 -m http.server 8000 --directory dist
```

Buka [halaman lokal](http://localhost:8000/). Modul PDF.js beserta worker membutuhkan server HTTP. Pustaka PDF, QR dan ZIP dimuat saat dibutuhkan. Lisensi pihak ketiga ada di [dist/licenses.txt](dist/licenses.txt).

## Susunan kode

- [shelf.js](dist/shelf.js) memetakan katalog, nomor alat, nama dan alias.
- [main.js](dist/main.js) mengatur etalase, koleksi, pencarian, keranjang, dan simulasi transaksi.
- [studio.js](dist/studio.js) berisi 115 definisi alat, formulir, validasi, pratinjau, pencetakan, serta ekspor lokal.
- [tools.js](dist/tools.js) menyediakan utilitas CSV, XLSX, ZIP dan editor awal untuk 002, 016, 032, 037 dan 090.
- [auth.js](dist/auth.js) menyediakan simulasi akun. Tidak ada backend login, sesi terverifikasi, transaksi sungguhan, pengiriman email, atau OAuth. Jangan memakai kata sandi asli.

## Pengujian

Jalankan pemeriksaan fungsi dengan Node.js 24. Untuk pengujian browser, gunakan salinan kerja lokal dengan FFmpeg dan Bash. Jangan menerbitkan berkas uji.

```sh
node tests/smoke.cjs
bash tests/stage.sh
python3 -m http.server 8000 --directory dist
```

Buka [pengujian lokal](http://localhost:8000/qa.html). Setelah hasil FINISHED muncul, hentikan server lalu bersihkan berkas sementara dengan perintah berikut.

```sh
bash tests/stage.sh clean
```

Pengujian menjalankan contoh per alat, memeriksa formulir dan keluaran dasar, serta membuka kembali PDF dan ZIP yang dihasilkan pada alat baru. Pemeriksaan ini tidak mencakup seluruh interaksi manual, variasi format, perangkat dan konsistensi keluaran cetak.

## Cloudflare Workers

Direktori publik hanya dist. Konfigurasi Workers Static Assets ada di [wrangler.jsonc](wrangler.jsonc). Untuk rilis berikutnya dari lingkungan yang sudah masuk ke akun Cloudflare yang sesuai, setelah membersihkan berkas uji jalankan perintah berikut.

```sh
npx wrangler deploy
```

Pembaruan GitHub dan deployment manual Workers berjalan terpisah. Untuk autentikasi sungguhan, tambahkan endpoint dan penyimpanan sesi di server terlebih dahulu. Simpan rahasia hanya di konfigurasi server.

## Batas prototipe

- Harga tetap berupa simulasi pada jersey, cek motif dan perbandingan harga. Alat lainnya bisa diuji tanpa pembayaran.
- CSV memakai koma, titik koma atau tab. Ikuti contoh kolom setiap alat. Sel hasil ekspor Excel berupa teks untuk mempertahankan nol awal.
- Alat analisis memberikan indikasi awal. Tinjau kecocokan identitas, slip, nominal, jadwal dan sitasi secara manual. Pemeriksaan PDF teks tidak melakukan OCR. Rasterisasi dapat menghilangkan lapisan teks dan tanda tangan.
- Gunakan data contoh dahulu. Koleksi, riwayat dan catatan kas dapat tersimpan di browser lokal. Hasil yang tidak disimpan bisa hilang saat alat ditutup.
- Batas umum input 120 MB. Alat tertentu membatasi jumlah halaman, dimensi, klip atau ukuran arsip lebih rendah. Gunakan browser modern dan format media yang dapat dimainkan perangkat.
