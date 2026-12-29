# Pembayaran MintTuck

Pembeli yang sudah masuk dengan Google bisa membeli produk terbit satu per satu atau melalui keranjang. Saat pembayaran otomatis aktif, pembeli bisa membayar seluruh tagihan di Paymenku atau memakai kredit yang sudah dimiliki. Harga Rp3.000 berarti 3.000 kredit. Pembeli yang kekurangan saldo dapat mengisi ulang atau memilih bayar satuan. Tidak ada perpanjangan otomatis.

Produk Rp0 tetap bisa diambil tanpa membuat tagihan. Kartu contoh dan alat yang berjalan di browser tidak mengurangi saldo. Mekanisme unduh lewat Google Drive tetap memakai pemeriksaan kepemilikan di server. Untuk mode privat, pemilik membagikan berkas ke akun layanan. Lihat [konfigurasi operasional](README.md#pengiriman-dan-pencabutan).

## Menguji QRIS pada produk contoh

[Template Penjualan](https://minttuck.ekoalem55.workers.dev/#item-1) seharga Rp1.000 memakai file CSV bawaan Worker (`minttuck:sales-csv-v1`). Produk ini dapat diarsipkan dari admin setelah pengujian. Unduhan tetap memerlukan pesanan yang disetujui. Kalkulator biaya cetak juga memakai CSV bawaan. Produk lainnya tetap memakai Google Drive.

1. Masuk lewat Google, buka produk, lalu pilih Tinjau pesanan → Bayar langsung → QRIS. Saldo kredit boleh nol. Pilih Pakai kredit hanya untuk membayar dengan saldo. Periksa biaya kanal dan total di tagihan sebelum membayar. Dalam mode live, pembayaran menggunakan uang sungguhan.
2. Jika tagihan sudah dibuat, lanjutkan dari Kredit & transaksi. Jangan membuat tagihan kedua untuk transaksi yang sama.
3. Sesudah membayar, buka Kredit & transaksi dan klik Perbarui. Label **Webhook terverifikasi** muncul pada tagihan Paymenku yang berstatus lunas. Klik Buka koleksi untuk mengunduh CSV. Admin dapat memeriksa referensi yang sama di Pembayaran.
4. Jika merchant menunjukkan lunas sedangkan MintTuck masih menunggu, periksa riwayat pengiriman callback dan respons HTTP merchant. Jangan membayar ulang. Cek signature untuk 401, referensi untuk 404, serta kanal, ID transaksi dan jumlah bruto untuk 409. Respons 503 dapat berarti gateway nonaktif atau tagihan masih dalam proses pembuatan.

## Menguji pembelian dengan kredit

Pilih paket Rp1.000 di [Kredit & transaksi](https://minttuck.ekoalem55.workers.dev/dashboard/#credit). Setelah pembayaran terverifikasi, 1.050 kredit masuk ke akun, termasuk bonus 50 kredit. Buka [Kalkulator Biaya Cetak dan Jersey](https://minttuck.ekoalem55.workers.dev/#item-2), pilih **Tinjau pesanan → Pakai kredit → Bayar 1.000 kredit**. Jika saldo awal nol, saldo akhir 50 kredit. Pembelian ini menggunakan saldo tanpa membuat tagihan Paymenku lagi. CSV tersedia di Koleksi saya.

## Harga awal

| Paket | Harga | Kredit masuk | Bonus kredit | Hemat efektif |
|---|---:|---:|---:|---:|
| Starter | Rp1.000 | 1.050 | 50 | 4,76% |
| Mini | Rp10.000 | 11.000 | 1.000 | 9,09% |
| Plus | Rp25.000 | 30.000 | 5.000 | 16,67% |
| Max | Rp50.000 | 65.000 | 15.000 | 23,08% |

Penghematan dihitung dengan rumus `1 − harga paket / jumlah kredit` jika seluruh saldo terpakai, sebelum biaya kanal. Pada paket Plus, produk seharga Rp3.000 memakai kredit dengan biaya efektif Rp2.500. Bonus 20% pada paket ini setara dengan penghematan 16,67%. Angka paket ada di [worker/billing.mjs](worker/billing.mjs). Perubahan paket hanya berlaku bagi tagihan baru. Kredit tidak kedaluwarsa otomatis dan tidak bisa ditransfer atau dicairkan lewat aplikasi.

## Aktivasi oleh pemilik

1. Masuk ke dashboard merchant Paymenku dan gunakan kunci sandbox. Atur callback merchant ke `https://minttuck.ekoalem55.workers.dev/api/paymenku/webhook`. Pembayaran produk live kembali ke [Riwayat pesanan](https://minttuck.ekoalem55.workers.dev/dashboard/#history). Isi ulang dan sandbox kembali ke [Kredit & transaksi](https://minttuck.ekoalem55.workers.dev/dashboard/#credit).
2. Di Cloudflare Workers & Pages → minttuck → Settings → Variables and Secrets, pasang dua Secret dan satu variabel teks di bawah. Jangan simpan nilainya di Git atau kirim dalam percakapan.
3. Simpan dan terapkan perubahan. Buka [Admin → Pembayaran](https://minttuck.ekoalem55.workers.dev/admin/#payments) dengan akun Google admin. Periksa mode dan indikator konfigurasi. Indikator menandakan nilai tersimpan, validitas kunci baru diketahui dari panggilan API.
4. Dari [Kredit & transaksi](https://minttuck.ekoalem55.workers.dev/dashboard/#credit), buat tagihan Mini. Periksa nominal dan kanal. Buka simulasi Paymenku dan tandai lunas. Setelah webhook diterima, klik Perbarui. Pastikan saldo uji naik 11.000 tepat sekali. Jika halaman bayar hanya menampilkan instruksi, gunakan simulator merchant. Jangan membayar tagihan sandbox dengan uang asli.
5. Uji produk terbit dengan saldo uji dan melalui kanal langsung. Pastikan saldo uji berkurang sesuai harga dan pesanan uji tidak memberi akses Drive. Periksa nominal bersih setelah biaya merchant, batas nominal kanal dan pengaturan berbagi Drive sebelum penjualan.
6. Setelah pengujian selesai, ganti kunci dengan versi produksi, periksa secret webhook yang berlaku, lalu set mode `live`. Selesaikan transaksi tertunda sebelum mengganti mode atau secret. Saat menonaktifkan atau mengganti mode, webhook untuk mode sebelumnya tidak dapat diterima. Periksa transaksi yang tertinggal di dashboard merchant.

| Nama | Jenis | Pengaturan |
|---|---|---|
| PAYMENKU_API_KEY | Secret | Kunci dengan awalan `sk_test_` untuk uji atau `sk_live_` untuk produksi |
| PAYMENKU_WEBHOOK_SECRET | Secret | Secret tanda tangan webhook merchant |
| PAYMENKU_MODE | Text | `sandbox` khusus admin atau `live` untuk pembeli |

Jika mode kosong, awalan kunci tidak cocok, atau secret belum lengkap, gateway nonaktif. Pesanan berbayar tetap ditinjau manual oleh admin. Pembeli biasa juga memakai jalur manual selama sandbox. Untuk rilis CLI, jalankan migrasi D1 lebih dahulu lalu `wrangler deploy --keep-vars` agar variabel dashboard tetap ada.

## Alur dan data

```mermaid
flowchart TD
 A["Produk terbit"] --> B{"Metode"}
 B -->|Kredit| C["D1 memeriksa saldo"]
 B -->|Satuan| D["Tagihan Paymenku"]
 E["Isi ulang"] --> D
 D --> F["Webhook terverifikasi"]
 F --> G{"Jenis tagihan"}
 G -->|Isi ulang| H["Tambah kredit"]
 G -->|Produk| I["Setujui pesanan"]
 C -->|Cukup| J["Potong kredit"]
 J --> I
 I --> K["Koleksi dan unduhan Drive"]
```

Diagram menunjukkan transaksi live yang berhasil. [Migrasi D1](migrations/0003_payments.sql) menyimpan tagihan di `invoices`, produk dan revisi saat pemesanan di `invoice_items`, serta mutasi di `credit_log`. Saldo adalah jumlah mutasi per akun dan mode. Trigger menolak pengeluaran melebihi saldo. Pemotongan dan penerbitan akses melalui `orders.source_ref` dilakukan dalam transaksi yang sama. Kegagalan satu item membatalkan pembelian kredit seluruh keranjang. Akses produk sandbox tidak pernah diterbitkan.

| Endpoint | Fungsi |
|---|---|
| GET /api/billing | Saldo, paket, 50 tagihan dan 50 mutasi terakhir pemilik |
| GET /api/billing/admin | Status konfigurasi, callback dan 100 tagihan terakhir untuk admin |
| GET /api/billing/channels | Kanal merchant dan batas nominal. OVO belum tersedia karena membutuhkan nomor telepon |
| POST /api/billing/checkout | Memilih paket atau 1–40 produk. Server memeriksa harga, revisi, hak milik dan reservasi |
| POST /api/billing/resume | Melanjutkan pembuatan tagihan milik akun yang sama dengan referensi lama |
| POST /api/paymenku/webhook | Memvalidasi tanda tangan dan menerapkan perubahan status |
| GET /api/library?history=1 | Riwayat akun, termasuk setiap item per pesanan dan tautan unduhan yang dapat diakses |
| GET /api/download/{id} | Memeriksa sesi dan akses produk sebelum mengalirkan file Drive atau mengirim CSV |

## Operasi dan penanganan masalah

- Kunci permintaan terikat pada pengguna, mode dan isi checkout. Worker memakai referensi tagihan sebagai Idempotency-Key ke Paymenku. Jika koneksi putus saat pembuatan tagihan, lanjutkan tagihan yang sama dari riwayat. Jika respons awal tidak lengkap, Worker meminta status resmi berdasarkan referensi yang sama. Hanya tautan yang cocok dengan tagihan menunggu pembayaran yang dapat dipulihkan. Pengecekan ini tidak melunasi tagihan. Setelah 23 jam, Worker tidak mengirim ulang permintaan pembuatan tagihan.
- Nominal produk dihitung dari D1 dan nominal paket berasal dari Worker. Halaman bayar menampilkan total respons Paymenku termasuk biaya yang dibebankan kepada pembeli. Redirect kembali ke toko tidak melunasi pesanan.
- Worker memeriksa HMAC-SHA256 dari timestamp dan badan asli, batas waktu lima menit, mode, referensi, ID transaksi, kanal dan nominal bruto. Perubahan status bersyarat dan indeks unik melindungi mutasi dari pengiriman ulang. Bila webhook tidak masuk, cocokkan referensi dengan merchant dan periksa pengiriman ulang webhook. Halaman riwayat memeriksa status lokal hingga tiga kali setelah kembali dari pembayaran tertunda. Pemeriksaan ini tidak memanggil API merchant.
- Status gagal, batal atau kedaluwarsa melepas reservasi. Pembayaran terlambat dan perubahan produk saat menunggu pembayaran masuk ke `review`. Admin perlu memeriksa transaksi, memulihkan produk atau memproses refund melalui merchant. Hindari mengubah produk dengan tagihan aktif. Belum ada tombol penyelesaian sengketa otomatis.
- Webhook refund penuh setelah pembayaran produk mencabut akses di MintTuck. Hapus juga izin yang pernah diberikan di Drive. Tautan publik yang sudah disalin tetap dapat dibuka. Refund isi ulang membalik semua kredit termasuk bonus. Jika kredit telah dibelanjakan, saldo dapat negatif dan pengeluaran terblokir sampai cukup. Periksa riwayat pembeli dan akses yang perlu ditinjau. Refund sebagian dan refund mandiri untuk pembelian kredit belum didukung.
- Sebelum memperluas volume, pantau biaya kanal, jumlah tagihan tertunda, pertumbuhan tabel mutasi, dan waktu baca saldo. Siapkan rekonsiliasi terjadwal dan peringatan transaksi `review` bila diperlukan.

## Pengujian lokal

Ikuti instalasi dependensi di [README](README.md). Jalankan `node --test tests/auth.mjs tests/worker-auth.cjs tests/billing.cjs`. Tes menggunakan workerd, D1 sementara dan penyedia pembayaran tiruan. Pengujian integrasi merchant membutuhkan kunci sandbox.

Rujukan resmi Paymenku meliputi [alur transaksi](https://docs.paymenku.com/docs/mulai-cepat), [webhook](https://docs.paymenku.com/docs/webhook) dan [autentikasi](https://docs.paymenku.com/docs/autentikasi).

## Laporan dan rekonsiliasi

Invoice final tersimpan di `receipts` saat transaksi live lunas, termasuk pembayaran dengan kredit. Worker menyimpan `amount_received` dan `total_fee` Paymenku hanya jika nilainya rupiah bulat nonnegatif dan jumlahnya sama dengan nominal bruto. Jika ada data yang kurang, gunakan Sinkronkan transaksi di Ringkasan. Setiap proses mengecek hingga lima transaksi melalui check-status dan mencocokkan referensi, ID, mode, nominal, kanal dan status. Pemeriksaan biaya tidak mengubah hak akses atau saldo kredit.

- `GET /api/admin/report?days=30` menerima 1, 7, 30, 90 atau 365 hari WIB. Penjualan bruto dicatat ketika lunas. Refund terpisah mengikuti tanggal pembalikan.
- `POST /api/admin/sync` memeriksa biaya dan status tagihan yang tertahan. Jika nominal tetap tidak cocok, periksa dashboard merchant.
- `GET /api/invoice/{reference}` menyajikan invoice bagi pemilik atau admin. Gunakan Cetak / Simpan PDF.
- `GET /api/notifications` menyajikan hingga 100 peristiwa terbaru milik pengguna. Status dibaca dan pengiriman email terpisah.

## Pemulihan tagihan

Terapkan migrasi sampai [0005](migrations/0005_reliability.sql). Jika ada duplikat top up aktif sebelum migrasi, cocokkan dulu referensi dengan merchant tanpa menghapus data. Indeks unik membatasi satu tagihan untuk kombinasi akun, mode, nominal, dan jumlah kredit yang sama selama status creating atau pending.

1. Buka Admin → Ringkasan → Operasional. Periksa waktu pemeriksaan terakhir dalam WIB. Bila lebih dari 25 menit, periksa trigger dan log Worker. Hasil normal berarti pekerjaan selesai tanpa kendala pada batch itu. Angka nol berarti tidak ada transaksi yang perlu diperiksa pada batch tersebut.
2. Buka Pembayaran dan cocokkan referensi, kanal, nominal serta ID merchant. Untuk koneksi yang terputus saat pembuatan tagihan, lanjutkan referensi yang sama. Jangan membayar ulang jika dana sudah terpotong. Worker memakai referensi yang sama sebagai [kunci idempotensi](https://docs.paymenku.com/docs/idempotensi) dan menghentikan percobaan pembuatan setelah 23 jam.
3. Pekerjaan berkala mengambil paling banyak lima tagihan aktif dan lima tagihan dengan biaya belum lengkap per siklus. Urutan mengikuti waktu pemeriksaan terlama. Jika gateway mengembalikan status akhir sebelum webhook masuk, tombol bayar disembunyikan. Cek pengiriman [webhook](https://docs.paymenku.com/docs/webhook) di merchant dan minta pengiriman ulang dengan tanda tangan baru bila perlu. Tombol Sinkronkan transaksi tidak membuat tagihan, mengirim dana, atau memalsukan webhook.
4. Webhook terverifikasi yang datang sebelum hasil pembuatan tagihan disimpan sementara tanpa data pelanggan. Worker mencocokkan ID transaksi, kanal dan jumlah bruto dengan hasil pembuatan atau pemeriksaan status sebelum memprosesnya. Hanya webhook terverifikasi yang dapat menyelesaikan pembayaran Paymenku. Untuk ketidakcocokan data, periksa di merchant dan jangan mengubah saldo secara manual.
5. Jika status review, periksa apakah pembayaran terlambat atau produk berubah. Hubungi merchant bila diperlukan. Penyelesaian sengketa dan refund tetap dilakukan melalui merchant. Perubahan produk ditahan selama item masih dipesan dalam tagihan live yang belum selesai.

Catatan operasional terakhir tersimpan dalam tabel maintenance. Waktu mulai dan selesai, jumlah pemeriksaan, perbaikan, dan kendala tidak berisi identitas pelanggan atau kredensial.

