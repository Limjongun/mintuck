# MintTuck

Navigasi utama membagi etalase menjadi empat segmen.

- [Tools](https://minttuck.ekoalem55.workers.dev/#tools) berisi 134 alat browser dalam 10 kelompok, serta satu permainan memori. Pemrosesan alat berlangsung di perangkat pengguna.
- [AI Tools](https://minttuck.ekoalem55.workers.dev/#ai-tools) berisi 47 alat termasuk [sensor wajah foto dan video](https://minttuck.ekoalem55.workers.dev/#ai-tools/privasi/sensor). Unduhan model hanya dimulai saat pengguna memilih proses. Lihat [rincian model](AI-TOOLS.md).
- [Advance AI](https://minttuck.ekoalem55.workers.dev/#advance-ai) memuat tujuh generator vektor DeepSeek dan GPT-6 Luna khusus uji admin dan delapan alat gambar dengan perbandingan hasil, ekspor, dan analisis DeepSeek opsional untuk admin.
- [Produk Digital](https://minttuck.ekoalem55.workers.dev/#produk-digital) memuat 100 jenis produk dalam 11 kategori. [Print & Fashion](https://minttuck.ekoalem55.workers.dev/#produk-digital/print-fashion) tampil pertama dengan 49 jenis produk dalam tujuh subkategori. Empat contoh SVG dapat diunduh terpisah di bagian atas daftar kaos, jersey, banner, dan undangan pernikahan. Jersey berupa mockup depan dan belakang tanpa pola potong. Jenis tanpa produk terbit menampilkan kartu demo.

Setiap segmen memiliki pencarian dan filter sendiri. Nomor alat menggunakan tiga digit. Pencarian produk menerima nama Indonesia, nama Inggris atau nomor D01 sampai D100. Tautan kategori dapat dibagikan, misalnya [Produk Digital · Karier](https://minttuck.ekoalem55.workers.dev/#produk-digital/karier). Favorit produk terbit mengikuti akun Google yang masuk.

## Advance AI

### Generator vektor melalui OpenCode Go

Buka [Generator](https://minttuck.ekoalem55.workers.dev/#advance-ai/generator) sebagai admin. Pilih DeepSeek V4.1 Flash (Nalar atau Cepat) atau GPT-6 Luna. Mode Cepat dipilih saat membuka alat dan menonaktifkan penalaran tambahan. Tidak ada batas token buatan aplikasi di ketiga pilihan. Gunakan prompt, gambar referensi, atau keduanya. Tombol **Isi contoh** mengisi teks. Gambar pada kartu hanya ilustrasi. Saat **Buat desain** ditekan, browser mengirim pengaturan dan masukan ke OpenCode Go melalui Worker. Tidak ada pemotongan kredit MintTuck. Pemakaian Go mengikuti kuota akun. Baca [kebijakan penyimpanan Go](https://opencode.ai/docs/console/go/) sebelum mengirim materi sensitif. Prompt hingga 5.000 karakter. Warna bebas mendukung gradasi internal SVG, sedangkan pilihan angka meminta palet solid.

| Alat | Kegunaan |
| --- | --- |
| [AI Jersey Pattern Generator](https://minttuck.ekoalem55.workers.dev/#advance-ai/generator/jersey-pattern) | Satu lembar pola kain. **Ulang 3 × 3** membantu memeriksa sambungan sebelum mencetak. |
| [AI Logo Redraw](https://minttuck.ekoalem55.workers.dev/#advance-ai/generator/logo-redraw) | Gambar ulang bentuk dan tulisan merek. |
| [AI Vectorizer](https://minttuck.ekoalem55.workers.dev/#advance-ai/generator/vectorizer) | Interpretasi objek dalam bidang warna dan kurva. |
| [AI Typography Generator](https://minttuck.ekoalem55.workers.dev/#advance-ai/generator/typography) | Komposisi huruf dengan teks SVG. |
| [AI Sticker Generator](https://minttuck.ekoalem55.workers.dev/#advance-ai/generator/sticker) | Stiker dengan kontur putih. |
| [AI Banner Generator](https://minttuck.ekoalem55.workers.dev/#advance-ai/generator/banner) | Judul, pesan promosi, dan ilustrasi banner. |
| [AI DTF Design Generator](https://minttuck.ekoalem55.workers.dev/#advance-ai/generator/dtf-design) | Grafis sablon dengan tepi solid dan opsi transparansi. |

- `dist/advance/design.mjs` menerima JPG, PNG, dan WebP hingga 12 MB dan 40 MP. Browser menggambar salinan JPEG hingga 768 px dengan latar putih. Hanya salinan ini yang dikirim bila pengguna memilih referensi. File asli dan nama file tidak ikut dikirim.
- `POST /api/advance/design` memeriksa sesi admin, origin, ukuran, dan parameter. Ketiga endpoint Advance AI berbagi batas 5 permintaan per menit per pengguna. Durasi maksimum panggilan model untuk desain adalah 270 detik. Tidak ada parameter pembatas token keluaran atau jumlah bentuk. Batas penyedia tetap berlaku. Untuk menjaga memori, validasi menolak respons desain di atas 2 juta karakter. Tidak ada penyimpanan ke D1 atau Google Drive oleh generator.
- Model pilihan menghasilkan geometri, warna, dan tulisan SVG sebagai JSON. `worker/svg.mjs` memvalidasi bentuk dan atribut yang diizinkan, mengamankan teks, dan menyusun XML. Hasil ditampilkan sebagai gambar melalui URL blob. PNG 2× dibuat dari SVG asli, termasuk ketika pratinjau 3 × 3 aktif. Unduh sebelum mengubah masukan atau menutup panel.
- Rasio kanvas ditentukan aplikasi. Kesesuaian kontur, sambungan pola, jumlah warna, ejaan, dan transparansi mengikuti hasil model dan perlu diperiksa sebelum produksi. Font teks dapat berbeda antarperangkat.

### Delapan alat gambar


Jalankan dari [studio](https://minttuck.ekoalem55.workers.dev/#advance-ai) dengan contoh atau JPG, PNG, WebP hingga 20 MB dan 50 MP. Pilih pengaturan, tekan tombol proses, geser pembanding dan unduh hasil. Pratinjau pembanding dibatasi 1.536 px, unduhan mengikuti ukuran target. Hasil raster dibatasi 16 MP dan 8.192 px per sisi. Ganti gambar atau pengaturan untuk membatalkan pekerjaan aktif dan menghapus hasil dari dialog.

| Alat | Pemrosesan dan batas |
|---|---|
| [Image Upscale](https://minttuck.ekoalem55.workers.dev/#advance-ai/foto/image-upscale) | Real-ESRGAN General x4v3 untuk foto atau Anime 6B untuk ilustrasi dan logo. Sisi masukan hingga 1.248 px. Model menghasilkan 4×, kemudian gambar disesuaikan untuk pilihan 2× atau 8×. |
| Image Restoration | Real-ESRGAN dan koreksi warna atau goresan tipis. Detail diproses pada sisi hingga 1.040 px lalu dipadukan dengan sumber. Kerusakan berat mungkin tetap ada. |
| [DTF Enhance](https://minttuck.ekoalem55.workers.dev/#advance-ai/desain-cetak/dtf-enhance) | Detail hingga 832 px, perbaikan tepi dan penghapusan latar terhubung atau U²-NetP. PNG dengan metadata pHYs, lebar piksel = cm × DPI ÷ 2,54. Periksa tepi, transparansi, dan tinta putih sebelum produksi. |
| Product Studio | U²-NetP untuk objek buram atau gunakan alfa yang ada. Latar studio dan bayangan. |
| Logo Rebuild | VTracer pada sisi hingga 1.440 px. Jalur SVG dan PDF vektor atau PNG. Periksa tulisan kecil. |
| Image Extend | Mengisi tepi lewat pantulan dan pemburaman. Bagian tengah dipertahankan. Tidak membuat objek baru. |
| Background Replace | Pemisahan objek seperti Product Studio, lalu penerapan latar bertema. |
| Portrait Retouch | Deteksi wajah BlazeFace dan penghalusan selektif. Foto dengan wajah sulit dikenali bisa gagal diproses. |

### Mode lokal dan analisis opsional

- `dist/advance/studio.mjs` mengelola pilihan, pembatalan, dan unduhan. `dist/advance/engine.mjs` menjalankan pemrosesan lokal memakai Canvas serta worker di `dist/art` dan `dist/ai`. Model diunduh sesuai kebutuhan dan diperiksa integritasnya. Pengguna biasa dapat memproses dan mengunduh tanpa permintaan ke OpenCode.
- Khusus uji admin, centang **Analisis dengan DeepSeek** sebelum menekan tombol proses. Browser menggambar ulang pratinjau menjadi JPEG dengan sisi maksimal 384 px. `POST /api/advance/analyze` meneruskan pratinjau, pengaturan dan catatan untuk mendapat parameter terbatas berupa jenis gambar, masalah, koreksi warna, ketajaman tepi, jumlah warna dan arah cahaya. Jika layanan gagal, nonaktifkan centang dan proses ulang secara lokal. Tidak ada percobaan ulang otomatis.
- **Opsi instruksi teks** tetap menyediakan salinan manual dan `POST /api/advance/prompt` untuk teks saja. Catatan memandu analisis opsional dan instruksi teks. Render mengikuti parameter yang didukung. Kedua endpoint memeriksa sesi admin dan origin, berbagi batas 5 permintaan per menit per admin per lokasi Cloudflare, dan memakai UUID terpisah dari sesi login. Worker tidak menyimpan gambar di D1.
- `worker/advance.mjs` mengakses `deepseek-v4.1-flash` untuk analisis gambar dan instruksi. Generator juga menerima `gpt-6-luna`. Permintaan diteruskan melalui `https://opencode.ai/inference/go/openai/v1/chat/completions` dengan secret `OPENCODE_API_KEY`. Penggunaan saldo tambahan mengikuti pengaturan **Use balance** di OpenCode. Periksa ketentuan penyedia sebelum membuka API bagi publik. MintTuck tidak memotong kredit untuk alur ini.

Jalankan `npm run build`, `node --test tests/advance.mjs`, `node tests/advance.cjs`, `node tests/design.cjs`, lalu `node tests/advance-images.cjs`. Tiga tes terakhir menggunakan Playwright dan Chromium (`CHROMIUM_PATH` bila perlu). Tes unduhan memakai mesin gambar asli dengan tiruan API analisis. Gunakan `ART_MODELS` untuk direktori aset lokal sesuai nama di manifest, atau biarkan tes mengambil model dari CDN.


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

Terapkan semua migrasi sampai [0006](migrations/0006_alerts.sql) sebelum deploy. Migrasi membuat invoice transaksi lama tanpa mengirim email. Dashboard admin menampilkan data live dengan batas hari WIB. Penjualan produk mencakup belanja kredit. Penerimaan bersih menghitung pembayaran langsung dan isi ulang sekali saja, dikurangi biaya penyedia dan pembalikan penerimaan awal saat refund. Nilai ini belum memperhitungkan biaya operasional atau pajak. Kredit beredar hanya menjumlah saldo positif. Saldo negatif disajikan terpisah.

Pembeli dapat melihat [notifikasi](https://minttuck.ekoalem55.workers.dev/dashboard/#notifications) dan mencetak invoice melalui Riwayat pesanan. Email opsional berisi tautan terautentikasi ke invoice dan koleksi. Tambahkan secret Worker `RESEND_API_KEY` serta variabel `RESEND_FROM` berisi alamat pengirim dari domain terverifikasi. Gunakan Settings → Variables and Secrets pada Worker. Jangan simpan kunci di repositori. Setelah konfigurasi, uji satu transaksi dan periksa status pengiriman di Ringkasan serta kotak masuk. Status terkirim menunjukkan penerimaan oleh API Resend.

Cron setiap 10 menit memeriksa tagihan tertahan, data biaya yang belum lengkap, dan pengiriman email tertunda. Admin dapat memantau hasil dan waktu eksekusi di Ringkasan. Lihat [panduan pemulihan](PAYMENKU.md#pemulihan-tagihan). Email mempunyai kunci unik per referensi dan peristiwa dengan maksimal lima percobaan dalam 24 jam. Saat Resend diaktifkan, pesan yang masih dalam jendela ini dapat terkirim. Konfigurasi Drive dan email di Ringkasan menunjukkan keberadaan variabel. Uji akses dan pengiriman asli tetap diperlukan.

## Kartu produk digital

Contoh alurnya adalah Produk Digital → Print & Fashion → [Desain kaos](https://minttuck.ekoalem55.workers.dev/#produk-digital/print-fashion/desain-kaos) → Desain kaos 01. Pencarian mendukung kode kartu seperti `D40-01`.

Ada 2.120 kartu kosong. Desain kaos, template jersey, desain banner, dan undangan pernikahan masing-masing memiliki 50 kartu. Setiap jenis lainnya memiliki 20 kartu. Tombol Tampilkan lagi memuat kartu berikutnya. Kode kartu menggabungkan nomor jenis dengan nomor urut, sehingga mengubah urutan kategori tidak mengubah keranjang.

Setiap kartu memiliki pratinjau kosong, format, kode dan harga simulasi Rp3.000. Keranjang, koleksi dan riwayat pesanan memakai penyimpanan lokal. Bayar sekarang hanya memproses kartu yang dipilih. Checkout keranjang memproses seluruh isinya. Keduanya merupakan simulasi tanpa penagihan atau pengiriman file. Hak akses demo alat dan kuota Paket Hemat terpisah dari kartu digital.

## Menjalankan secara lokal

Untuk pratinjau tanpa Google, gunakan server statis dari direktori proyek.

```sh
npm ci
npm run build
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
npm run build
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

### Menguji login, transaksi dan ketahanan Worker

Tes tambahan ini menjalankan Worker dengan tanggal kompatibilitas dari wrangler.jsonc, D1 lokal sementara, dan respons Google simulasi. Tidak perlu kredensial Google atau akses Cloudflare. Gunakan Node.js 24 setelah menjalankan npm ci.

```sh
npm install --no-save --package-lock=false miniflare@5.20261217.1 esbuild@0.28.2
node --test tests/auth.mjs tests/worker-auth.cjs tests/billing.cjs tests/resilience.cjs
node tests/load.cjs
python3 -B -m unittest discover -s tests -p "test_backup.py" -v
```

## Cloudflare Workers

Situs produksi ada di [MintTuck](https://minttuck.ekoalem55.workers.dev/). Daftarkan alamat berikut sebagai Authorized redirect URI untuk klien Google bertipe aplikasi web.

`https://minttuck.ekoalem55.workers.dev/api/auth/google/callback`

Masuk dan daftar menggunakan `GET /api/auth/google`. Worker menukar kode dengan PKCE dan memverifikasi ID token Google sebelum membuat atau memperbarui akun berdasarkan subjek Google. Sesi berlaku tujuh hari. D1 menyimpan hash pengenal sesi. Status tersedia melalui `GET /api/auth/session` dan sesi dicabut melalui `POST /api/auth/logout` dari origin aplikasi.

Konfigurasi publik dan binding DB ada di [wrangler.jsonc](wrangler.jsonc). Saat mengganti domain, perbarui APP_ORIGIN, daftar origin di dist/auth.js dan URI di Google Console. Simpan GOOGLE_CLIENT_SECRET di Workers Secrets. Saat mengganti secret, jalankan `npx wrangler secret put GOOGLE_CLIENT_SECRET` lalu masukkan nilai melalui prompt. Jangan simpan nilainya di Git atau di dist.

Untuk rilis berikutnya, bersihkan berkas uji dari dist, pastikan Wrangler sudah terhubung ke akun Cloudflare yang sesuai, kemudian jalankan perintah berikut.

```sh
npm ci
npm run build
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

## Operasional dan pemulihan

### Pemantauan

Worker memeriksa transaksi, kredit, hak akses, kegagalan unduhan, kategori dan kondisi konfigurasi setiap 10 menit. Audit email hanya aktif bila `RESEND_API_KEY` dan `RESEND_FROM` tersedia. Tiga kegagalan unduh dalam 15 menit memicu insiden. Panel [admin](https://minttuck.ekoalem55.workers.dev/admin/) memeriksa peringatan setiap menit saat terlihat. Riwayat di D1 mencatat waktu pembukaan dan pemulihan untuk setiap jenis gangguan.

[Status publik](https://minttuck.ekoalem55.workers.dev/api/health) mengembalikan HTTP 200 dengan `{"status":"ok"}` jika pemeriksaan lolos. HTTP 503 dapat berarti D1 tidak dapat dibaca, ada insiden aktif, konfigurasi tidak lengkap, atau cron gagal maupun belum selesai dalam 25 menit terakhir. Periksa dahulu panel admin, riwayat eksekusi cron, log Worker dan D1. Jika ada selisih, cocokkan referensi dengan merchant sebelum mencoba pemulihan pembayaran. Jangan menambah saldo secara manual berdasarkan tangkapan layar.

Pemantauan eksternal berjalan terpisah dari Worker. Setiap jam, monitor meminta status, halaman utama dan katalog publik tanpa cache. Hanya pemeriksaan yang gagal yang diulang setelah 30 detik. Monitor menghindari peringatan identik selama enam jam bila riwayat tersedia dan mengirim satu kabar pulih setelah peringatan. Saat memindahkan proyek, atur kembali monitor tersebut. Deploy Worker saja tidak membuatnya.

### Batas permintaan

| Lingkup | Jenis permintaan | Batas per 60 detik |
| --- | --- | ---: |
| IP | Mulai login Google | 20 |
| IP | Status publik | 30 |
| IP | Gambar sampul | 900 |
| IP | API umum | 360 |
| IP | Webhook tidak valid | 60 |
| Akun | Sinkronisasi admin | 4 |
| Akun | Checkout dan melanjutkan tagihan, digabung | 10 |
| Akun | Unduh | 30 |
| Akun | Perubahan lain dan daftar kanal pembayaran | 60 |

Batas Worker berlaku per lokasi Cloudflare. Saat kuota habis, tunggu sesuai `Retry-After` pada HTTP 429. Sebelum mengulang pembayaran, cek riwayat dan gunakan kunci permintaan semula. Pengiriman webhook bertanda tangan valid tetap diproses ketika kuota webhook tidak valid habis. D1 juga membatasi unduhan yang dimulai atau disajikan hingga 10 per akun per produk dalam satu jam berjalan.

### Uji beban lokal

Jalankan perintah di bagian [pengujian Worker](#menguji-login-transaksi-dan-ketahanan-worker) dari direktori proyek. Skrip [load.cjs](tests/load.cjs) memakai Miniflare, D1 sementara, 100 akun sintetis dan 100 produk. Permintaan keluar diblokir. Setiap pembeli mengirim dua checkout berkunci sama. Tes mensyaratkan tepat 100 pemotongan, 100 bukti transaksi kredit, 100 akses, 100 unduhan dan saldo akhir 50 kredit untuk masing-masing pembeli.

Contoh hasil lokal pada 30 Desember 2026. Seluruh 3.800 respons berstatus 200. Waktu ini dipengaruhi mesin pengujian dan belum mengukur kapasitas produksi, jaringan atau penyedia pembayaran.

| Skenario | Permintaan | Serentak | p95 (ms) |
| --- | ---: | ---: | ---: |
| Baca campuran | 1.000 | 10 | 78 |
| Baca campuran | 1.000 | 40 | 241 |
| Baca campuran | 1.000 | 100 | 466 |
| Favorit | 500 | 40 | 173 |
| Checkout termasuk pengulangan | 200 | 40 | 270 |
| Unduhan | 100 | 25 | 110 |

### Mencadangkan D1 dan menguji pemulihan

Gunakan Python 3, Wrangler dan akun Cloudflare yang memiliki akses ke kedua database. [Skrip cadangan](scripts/backup.py) hanya membaca `minttuck-auth` saat membuat snapshot. Perintah `snapshot` menulis arsip terkompresi ke D1 privat `minttuck-backups`, lalu membacanya kembali dan melakukan simulasi. Perintah `list` dan `drill` hanya membaca arsip dari Cloudflare. Waktu daftar snapshot dalam UTC.

```sh
python3 scripts/backup.py snapshot
python3 scripts/backup.py list
```

Pilih SHA-256 lengkap dari daftar. Gunakan direktori sementara baru untuk setiap simulasi. Jalankan blok berikut di shell terpisah agar berkas sensitif dibersihkan saat selesai.

```sh
(
  set -eu
  umask 077
  printf 'SHA-256 snapshot yang akan diuji > '
  read -r SHA
  scratch=$(mktemp -d)
  trap 'rm -rf -- "$scratch"' EXIT
  python3 scripts/backup.py drill --sha "$SHA" --output "$scratch/restore.sql"
  npx wrangler d1 execute minttuck-auth --local --persist-to "$scratch/d1" --file="$scratch/restore.sql"
  npx wrangler d1 execute minttuck-auth --local --persist-to "$scratch/d1" --command="PRAGMA foreign_key_check; PRAGMA quick_check;"
)
```

- Pastikan checksum, struktur, isi tabel, relasi, bukti transaksi dan kredit lolos. Hasil `foreign_key_check` harus kosong dan `quick_check` harus `ok`. Skrip mendefinisikan seluruh tabel sebelum mengisi data dan memasang pemicu setelahnya agar impor tidak memproses pembayaran dua kali.
- Simulasi memakai D1 lokal. Jangan ganti `--local` dengan `--remote`. Untuk insiden nyata, pertahankan salinan produksi saat ini, pulihkan ke target baru yang terisolasi, matikan pengiriman email di target, cocokkan transaksi setelah waktu snapshot dengan merchant, cabut sesi lama dan tinjau saldo serta hak akses sebelum mengalihkan trafik. Simpan target lama untuk pembatalan perpindahan.
- Snapshot dibuat sesuai kebutuhan. Kedua D1 berada di satu akun Cloudflare. Belum ada penyalinan terjadwal ke penyimpanan independen. Arsip memuat data sensitif termasuk riwayat transaksi dan tautan berkas. Kompresi tidak mengenkripsi arsip. Batasi akses ke D1 cadangan, jangan hubungkan ke Worker publik, dan jangan unggah ekspor ke Git. Cadangkan berkas Drive dan rahasia Worker secara terpisah.

## Dokumen lokal · 121–127

Jalankan `npm ci` dan `npm run build` sebelum menjalankan server statis dan sebelum deploy. Build menyiapkan modul Word dan font lokal di `dist/docs/generated/`. Tidak ada pengiriman berkas ke server konversi. Uji dengan `node tests/documents.cjs` dan Chromium dari Playwright atau variabel `CHROMIUM_PATH`.

- [PDF ke JPG/PNG](https://minttuck.ekoalem55.workers.dev/#tools/pdf-surat/pdf-ke-jpg) — Ekspor halaman pilihan pada 72–300 DPI. Unduh gambar atau ZIP.
- [Ekstrak gambar PDF](https://minttuck.ekoalem55.workers.dev/#tools/pdf-surat/ekstrak-gambar) — Ambil gambar tertanam pada resolusi aslinya. Pilih gambar sebelum mengunduh.
- [Crop PDF](https://minttuck.ekoalem55.workers.dev/#tools/pdf-surat/crop-pdf) — Pangkas margin secara visual atau atur persentase setiap sisi. Terapkan ke halaman pilihan.
- [Edit dan anotasi PDF](https://minttuck.ekoalem55.workers.dev/#tools/pdf-surat/edit-pdf) — Tambahkan teks, gambar, bentuk, sorotan atau coretan ke halaman PDF.
- [Formulir PDF interaktif](https://minttuck.ekoalem55.workers.dev/#tools/pdf-surat/formulir-pdf) — Isi formulir atau buat kolom teks, centang dan pilihan yang bisa diisi di pembaca PDF.
- [PDF ke Word](https://minttuck.ekoalem55.workers.dev/#tools/pdf-surat/pdf-ke-word) — Ubah PDF menjadi DOCX untuk disunting. Tinjau kembali tata letak dokumen kompleks.
- [Word ke PDF](https://minttuck.ekoalem55.workers.dev/#tools/pdf-surat/word-ke-pdf) — Konversi DOC atau DOCX dan tinjau halaman sebelum mengunduh PDF.

## MD Reader · 128

[Buka MD Reader](https://minttuck.ekoalem55.workers.dev/#tools/teks-belajar/md-reader) di Teks & Belajar. Gunakan `npm ci` lalu `npm run build` untuk menyiapkan parser Markdown dan pewarnaan kode lokal. Jalankan `node tests/reader.cjs` dengan Playwright dan Chromium.

Satu file teks UTF-8 berukuran maksimal 2 MB per sesi. Markdown diproses di Web Worker. Elemen HTML mentah tampil sebagai teks, tautan eksternal perlu tindakan pengguna, gambar HTTPS perlu persetujuan per gambar. Isi dokumen tidak disimpan di akun atau penyimpanan browser oleh aplikasi. Unduh salinan sebelum menutup perubahan.

## Foto dan desain · 129–134

Buka [Foto dan desain](https://minttuck.ekoalem55.workers.dev/#tools/foto-desain). Tambahkan slug setelah kategori untuk membuka editor langsung.

| Slug | Pemrosesan lokal | Batas |
| --- | --- | --- |
| `vektor-svg`, `vektor-pdf`, `eps-dxf` | VTracer WASM di worker. Kontur yang sama menjadi SVG grup warna, PDF dengan path, EPS atau DXF dalam mm | PNG/JPG ≤20 MB, sisi analisis 480–1.600 px, 2–32 warna. Untuk DXF, tinjau garis batas bersama sebelum memotong. |
| `editor-psd` | ag-psd membaca dan menulis layer piksel. Geser, ganti nama, susun ulang, sembunyikan, salin, hapus atau tambah gambar. Unduh salinan PSD atau PNG | RGB 8-bit ≤60 MB, 12 MP, maksimum 8.192 px. Grup diratakan. Efek, mask, teks aktif, objek pintar dan sebagian mode campur tidak dipertahankan. |
| `preview-desain` | PDF.js untuk AI kompatibel PDF, Ghostscript untuk EPS/PS, LibRaw untuk foto kamera | ≤60 MB. Halaman pertama PS. Dukungan mencakup EPS biner DOS, header dengan BOM dan batas di trailer. Tanpa batas halaman, pratinjau memakai 612 × 792 pt dan dapat memotong gambar. RAW setengah resolusi atau thumbnail yang ditandai bila tersedia. Warna dan font pratinjau dapat berbeda. |
| `favicon` | ICO berisi enam PNG 16–256 px. ZIP juga memuat sembilan PNG terpisah dan web manifest | PNG ≤20 MB. Sumber persegi transparan minimal 512 px disarankan. |

Jalankan `npm ci` dan `npm run build` sebelum deploy. Modul di `dist/art/` memuat dependensi sesuai alat. Build membuat aset di `dist/docs/generated/` termasuk `art-licenses.txt`. Ghostscript WASM 0.0.2 dijalankan terpisah lewat CLI di worker sementara. [Sumber Ghostscript WASM](https://github.com/jsscheller/ghostscript-wasm). Tidak ada perubahan D1, pembayaran atau autentikasi.

Dengan Playwright dan Chromium, jalankan `node tests/art.cjs` untuk uji lokal. Tambahkan `RAW_SAMPLE=/lokasi/contoh.dng` untuk uji RAW. `CHROMIUM_PATH` dapat menunjuk ke executable browser. Uji AI terpisah dijelaskan di AI-TOOLS.md.
