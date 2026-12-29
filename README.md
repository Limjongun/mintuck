# MintTuck

Navigasi utama membagi etalase menjadi dua segmen.

- [Tools](https://minttuck.ekoalem55.workers.dev/#tools) berisi 120 alat browser dalam 10 kelompok, masing-masing 12 alat, serta satu permainan memori. Pemrosesan alat berlangsung di perangkat pengguna.
- [Produk Digital](https://minttuck.ekoalem55.workers.dev/#produk-digital) memuat 100 jenis produk dalam 11 kategori. [Print & Fashion](https://minttuck.ekoalem55.workers.dev/#produk-digital/print-fashion) tampil pertama dengan 49 jenis produk dalam tujuh subkategori. Empat contoh SVG dapat diunduh terpisah di bagian atas daftar kaos, jersey, banner, dan undangan pernikahan. Jersey berupa mockup depan dan belakang tanpa pola potong. Jenis tanpa produk terbit menampilkan kartu demo.

Setiap segmen memiliki pencarian dan filter sendiri. Nomor alat menggunakan tiga digit. Pencarian produk menerima nama Indonesia, nama Inggris atau nomor D01 sampai D100. Tautan kategori dapat dibagikan, misalnya [Produk Digital · Karier](https://minttuck.ekoalem55.workers.dev/#produk-digital/karier). Favorit produk terbit mengikuti akun Google yang masuk.

## Dashboard dan pengiriman Google Drive

- [Admin](https://minttuck.ekoalem55.workers.dev/admin/) mengelola kategori, subkategori, produk, dan pesanan. Hak akses mengikuti kolom `users.role` di D1. Akun baru mendapat peran `user`. Hanya pengelola D1 yang dapat mengangkat admin setelah memeriksa identitas Google yang terdaftar. Tidak ada mekanisme admin pertama otomatis.
- [Dashboard pengguna](https://minttuck.ekoalem55.workers.dev/dashboard/) menampilkan koleksi dan status pesanan untuk akun Google aktif. Akses produk terbit tersimpan di server dan bisa digunakan di perangkat lain. Favorit produk terbit tersinkron. Favorit alat, simulasi dan keranjang tetap di perangkat. Profil, notifikasi, riwayat unduhan dan tiket bantuan terhubung ke akun.
- Data katalog berasal dari D1, diawali dengan 11 kategori dan 100 subkategori. Ketika suatu subkategori memiliki produk terbit, etalase hanya menampilkan produk tersebut, diurutkan berdasarkan nomor kartu. Kartu simulasi lama memiliki ID terpisah. Perubahan terlihat setelah halaman dimuat ulang.

### Menerbitkan produk

1. Di halaman Admin, pilih Tambah produk. Pilih kategori dan subkategori. Isi nama, format, lisensi, harga, diskon bulat 0–100%, maksimal 15 tag dan nomor kartu yang unik di subkategori itu. Worker menghitung harga akhir dan membulatkan ke rupiah terdekat.
2. Pilih sampul publik dan hingga empat pratinjau tambahan. Saat ada tagihan aktif, editor menahan perubahan produk hingga tagihan selesai. Browser mengompres JPG, PNG atau WebP menjadi JPEG sebelum menyimpannya di D1. Jangan unggah file jualan sebagai sampul.
3. Tempel tautan berbagi satu file dari drive.google.com. Untuk beberapa file, unggah sebagai ZIP. Tautan tersimpan di D1. File produk tetap di Drive milik pengelola.
4. Pilih Terbit lalu Simpan. Draf tidak tampil di katalog dan menonaktifkan unduhan. Arsip menyembunyikan produk sambil mempertahankan akses pesanan yang sudah disetujui. Produk yang pernah dipesan tidak bisa dihapus.
5. Harga Rp0 memberikan akses MintTuck otomatis setelah pengguna mengajukan pesanan. Saat Paymenku nonaktif, periksa pembayaran secara manual dan setujui pesanan di Admin. Saat live, pembelian otomatis memakai Paymenku atau saldo kredit. Lihat [arsitektur dan aktivasi pembayaran](PAYMENKU.md).

### Riwayat dan koleksi

[Riwayat pesanan](https://minttuck.ekoalem55.workers.dev/dashboard/#history) mengelompokkan produk berdasarkan nomor transaksi dan menyertakan pembayaran langsung, kredit, pengambilan gratis, pesanan manual serta isi ulang. Filter status dan pencarian juga mencakup pesanan yang belum selesai. Transaksi sandbox dan simulasi lokal tidak masuk ke riwayat pembelian asli.

[Koleksi saya](https://minttuck.ekoalem55.workers.dev/dashboard/) menampilkan setiap produk yang disetujui. Pembeli bisa mencari nama, memilih format, mengunduh atau menyalin tautan MintTuck yang tetap terhubung ke hak akses di D1. Saat dibuka dari perangkat lain, masuk dengan akun Google pembeli agar produk ditampilkan. Tautan mengikuti file terbaru yang ditetapkan admin. Akses yang dicabut atau dikembalikan tidak bisa dipakai untuk mengunduh lagi melalui MintTuck.

### Pengiriman dan pencabutan

Tombol Unduh dan Salin memakai alamat MintTuck. Worker memeriksa akun pemilik dan status akses melalui `/api/download/{id}`, lalu mengirim isi berkas tanpa meneruskan URL, cookie, atau redirect dari Drive. Riwayat mencatat penyerahan respons, tanpa memastikan penyimpanan selesai di perangkat. Batas per akun dan produk adalah 10 permintaan dalam satu jam. Jika koneksi ke Drive terputus sebelum pengiriman dimulai atau Drive mengembalikan 502, 503 atau 504, Worker mencoba satu kali lagi dalam jatah permintaan yang sama. Akses dan revisi produk diperiksa kembali sebelum file dikirim. Admin dapat mencabut dan memulihkan akses lewat Pesanan. Refund penuh mencegah pemulihan akses transaksi tersebut.

Untuk berkas berbayar, aktifkan Google Drive API, buat akun layanan khusus, lalu simpan JSON lengkap sebagai secret Worker `DRIVE_SERVICE_ACCOUNT_JSON`. Bagikan file berizin terbatas sebagai Viewer ke `client_email` akun layanan. Uji menggunakan akun pembeli. Gunakan file biner, ekspor dokumen Google terlebih dahulu. Tanpa konfigurasi ini hanya file publik yang dapat diambil langsung dan CSV bawaan yang dapat dilayani. Hapus izin lama yang tidak diperlukan. MintTuck tidak dapat membatalkan salinan file yang sudah diunduh atau mengendalikan tautan publik di luar aplikasi.

### Impor CSV

Di Admin → Produk → Impor CSV, unduh template. Pakai ID subkategori dan posisi unik per subkategori. Isi harga sebelum diskon tanpa pemisah, tag dipisahkan koma dalam tanda kutip dan status `draft`, `published`, atau `archived`. Kategori mengikuti subkategori. Satu berkas maksimum 700 KB dan 100 baris produk. Tinjau pratinjau dan konfirmasi. Baris yang bermasalah menghalangi seluruh impor. Impor hanya menambah produk. Unggah galeri melalui editor produk.

### Ringkasan, invoice dan notifikasi

Terapkan semua migrasi sampai [0005](migrations/0005_reliability.sql) sebelum deploy. Migrasi membuat invoice transaksi lama tanpa mengirim email. Dashboard admin menampilkan data live dengan batas hari WIB. Penjualan produk mencakup belanja kredit. Penerimaan bersih menghitung pembayaran langsung dan isi ulang sekali saja, dikurangi biaya penyedia dan pembalikan penerimaan awal saat refund. Nilai ini belum memperhitungkan biaya operasional atau pajak. Kredit beredar hanya menjumlah saldo positif. Saldo negatif disajikan terpisah.

Pembeli dapat melihat [notifikasi](https://minttuck.ekoalem55.workers.dev/dashboard/#notifications) dan mencetak invoice melalui Riwayat pesanan. Email opsional berisi tautan terautentikasi ke invoice dan koleksi. Tambahkan secret Worker `RESEND_API_KEY` serta variabel `RESEND_FROM` berisi alamat pengirim dari domain terverifikasi. Gunakan Settings → Variables and Secrets pada Worker. Jangan simpan kunci di repositori. Setelah konfigurasi, uji satu transaksi dan periksa status pengiriman di Ringkasan serta kotak masuk. Status terkirim menunjukkan penerimaan oleh API Resend.

Cron setiap 10 menit memeriksa tagihan tertahan, data biaya yang belum lengkap, dan pengiriman email tertunda. Admin dapat memantau hasil dan waktu eksekusi di Ringkasan. Lihat [panduan pemulihan](PAYMENKU.md#pemulihan-tagihan). Email mempunyai kunci unik per referensi dan peristiwa dengan maksimal lima percobaan dalam 24 jam. Saat Resend diaktifkan, pesan yang masih dalam jendela ini dapat terkirim. Konfigurasi Drive dan email di Ringkasan menunjukkan keberadaan variabel. Uji akses dan pengiriman asli tetap diperlukan.

## Kartu produk digital

Contoh alurnya adalah Produk Digital → Print & Fashion → [Desain kaos](https://minttuck.ekoalem55.workers.dev/#produk-digital/print-fashion/desain-kaos) → Desain kaos 01. Pencarian mendukung kode kartu seperti `D40-01`.

Ada 2.120 kartu kosong. Desain kaos, template jersey, desain banner, dan undangan pernikahan masing-masing memiliki 50 kartu. Setiap jenis lainnya memiliki 20 kartu. Tombol Tampilkan lagi memuat kartu berikutnya. Kode kartu menggabungkan nomor jenis dengan nomor urut, sehingga mengubah urutan kategori tidak mengubah keranjang.

Setiap kartu memiliki pratinjau kosong, format, kode dan harga simulasi Rp3.000. Keranjang, koleksi dan riwayat pesanan memakai penyimpanan lokal. Bayar sekarang hanya memproses kartu yang dipilih. Checkout keranjang memproses seluruh isinya. Keduanya merupakan simulasi tanpa penagihan atau pengiriman file. Hak akses demo alat dan kuota Paket Hemat terpisah dari kartu digital.

## Menjalankan secara lokal

Untuk pratinjau tanpa Google, gunakan server statis dari direktori proyek.

```sh
python3 -m http.server 8000 --directory dist
```

Buka [halaman lokal](http://localhost:8000/). Modul PDF.js beserta worker membutuhkan server HTTP. Pustaka PDF, QR dan ZIP dimuat saat dibutuhkan. Lisensi pihak ketiga ada di [dist/licenses.txt](dist/licenses.txt).

## Susunan kode

- [shelf.js](dist/shelf.js) memetakan katalog, nomor alat, nama dan alias.
- [print.js](dist/print.js) mengatur urutan, subkategori, dan tautan ke [contoh SVG](dist/print). ID lama D31, D38 dan D40 tetap dipakai saat berpindah kategori.
- [products.js](dist/products.js) memetakan jenis produk, alias pencarian, format dan sampul SVG.
- [slots.js](dist/slots.js) mengatur jumlah kartu per jenis, kode, harga demo, gambar kosong dan tampilan pratinjau besar.
- [store.mjs](worker/store.mjs) memvalidasi peran, perubahan data, pesanan dan akses unduhan. [panel.js](dist/panel.js) menangani dashboard dan [store.js](dist/store.js) menghubungkan etalase ke katalog terbit.
- [main.js](dist/main.js) mengatur etalase, koleksi, pencarian, keranjang, dan simulasi transaksi.
- [studio.js](dist/studio.js) berisi 115 definisi alat, formulir, validasi, pratinjau, pencetakan, serta ekspor lokal.
- [tools.js](dist/tools.js) menyediakan utilitas CSV, XLSX, ZIP dan editor awal untuk 002, 016, 032, 037 dan 090.
- [auth.js](dist/auth.js) menghubungkan tombol masuk dan daftar ke Google. Form email, OTP dan pembayaran alat masih berupa simulasi. Gunakan data fiktif di form email.
- [worker/index.mjs](worker/index.mjs) mengelola callback OpenID Connect dan sesi D1. Browser hanya menerima cookie sesi HttpOnly. Koleksi dan catatan kas disimpan lokal per akun tanpa sinkronisasi antarperangkat.

## Pengujian

Jalankan pemeriksaan fungsi dengan Node.js 24. Untuk pengujian browser, gunakan salinan kerja lokal dengan FFmpeg dan Bash. Jangan menerbitkan berkas uji.

```sh
npm ci
node --test tests/auth.mjs
node tests/smoke.cjs
bash tests/stage.sh
python3 -m http.server 8000 --directory dist
```

Buka [pengujian lokal](http://localhost:8000/qa.html). Setelah hasil FINISHED muncul, hentikan server lalu bersihkan berkas sementara dengan perintah berikut.

```sh
bash tests/stage.sh clean
```

Pengujian menjalankan contoh per alat, memeriksa formulir dan keluaran dasar, serta membuka kembali PDF dan ZIP yang dihasilkan pada alat baru. Pemeriksaan ini tidak mencakup seluruh interaksi manual, variasi format, perangkat dan konsistensi keluaran cetak.

### Menguji login di runtime Workers

Tes tambahan ini menjalankan Worker dengan tanggal kompatibilitas dari wrangler.jsonc, D1 lokal sementara, dan respons Google simulasi. Tidak perlu kredensial Google atau akses Cloudflare. Gunakan Node.js 24 setelah menjalankan npm ci.

```sh
npm install --no-save --package-lock=false miniflare@5.20261217.1 esbuild@0.28.2
node --test tests/worker-auth.cjs tests/billing.cjs
```

## Cloudflare Workers

Situs produksi ada di [MintTuck](https://minttuck.ekoalem55.workers.dev/). Daftarkan alamat berikut sebagai Authorized redirect URI untuk klien Google bertipe aplikasi web.

`https://minttuck.ekoalem55.workers.dev/api/auth/google/callback`

Masuk dan daftar menggunakan `GET /api/auth/google`. Worker menukar kode dengan PKCE dan memverifikasi ID token Google sebelum membuat atau memperbarui akun berdasarkan subjek Google. Sesi berlaku tujuh hari. D1 menyimpan hash pengenal sesi. Status tersedia melalui `GET /api/auth/session` dan sesi dicabut melalui `POST /api/auth/logout` dari origin aplikasi.

Konfigurasi publik dan binding DB ada di [wrangler.jsonc](wrangler.jsonc). Saat mengganti domain, perbarui APP_ORIGIN, daftar origin di dist/auth.js dan URI di Google Console. Simpan GOOGLE_CLIENT_SECRET di Workers Secrets. Saat mengganti secret, jalankan `npx wrangler secret put GOOGLE_CLIENT_SECRET` lalu masukkan nilai melalui prompt. Jangan simpan nilainya di Git atau di dist.

Untuk rilis berikutnya, bersihkan berkas uji dari dist, pastikan Wrangler sudah terhubung ke akun Cloudflare yang sesuai, kemudian jalankan perintah berikut.

```sh
npm ci
node --test tests/auth.mjs
npx wrangler d1 migrations apply minttuck-auth --remote
npx wrangler deploy --keep-vars
```

Pembaruan GitHub dan deployment Workers berjalan terpisah. Tes autentikasi, produk, dan pemeriksaan hak akses memakai kunci sementara, respons Google simulasi dan SQLite di memori. Untuk uji lengkap, gunakan akun Google melalui halaman masuk produksi.

## Batas prototipe

- Harga tetap berupa simulasi pada jersey, cek motif dan perbandingan harga. Alat lainnya bisa diuji tanpa pembayaran.
- CSV memakai koma, titik koma atau tab. Ikuti contoh kolom setiap alat. Sel hasil ekspor Excel berupa teks untuk mempertahankan nol awal.
- Alat analisis memberikan indikasi awal. Tinjau kecocokan identitas, slip, nominal, jadwal dan sitasi secara manual. Pemeriksaan PDF teks tidak melakukan OCR. Rasterisasi dapat menghilangkan lapisan teks dan tanda tangan.
- Gunakan data contoh dahulu. Koleksi, riwayat dan catatan kas dapat tersimpan di browser lokal. Hasil yang tidak disimpan bisa hilang saat alat ditutup.
- Batas umum input 120 MB. Alat tertentu membatasi jumlah halaman, dimensi, klip atau ukuran arsip lebih rendah. Gunakan browser modern dan format media yang dapat dimainkan perangkat.
