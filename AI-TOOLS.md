# AI Tools MintTuck

Buka `/#ai-tools`. Dua puluh alat berbagi lima model. Halaman katalog tidak mengunduh bobot atau mesin inferensi. Gambar contoh diambil dari aset lokal MintTuck, termasuk potret sintetis. Gambar pilihan pengguna tidak dikirim ke API. Ketika pengguna menekan Proses atau Unduh model, browser melakukan GET ke penyedia aset bila belum tersimpan. Penyedia tersebut dapat melihat metadata koneksi. Tidak ada API key, biaya kredit, entitlement, migrasi database, atau perubahan transaksi untuk batch ini.

## Struktur

- `dist/ai/catalog.js` berisi definisi alat, filter, kartu, dan impor editor sesuai kebutuhan.
- `dist/ai/editor.js` mengelola pemilih file, contoh, pembatalan, kuas, unduh PNG, dan penyimpanan.
- `dist/ai/models.js` menetapkan URL, panjang dan SHA-256 untuk setiap artefak. Verifikasi juga berlaku pada file dari Cache Storage. Hapus model dari Kelola model. Mesin bersama dihapus setelah model terakhirnya dihapus. Cache khusus `minttuck-vision-v1` tidak menjamin aplikasi bisa dibuka sepenuhnya secara offline.
- `dist/ai/worker.js` menjalankan satu tugas per worker. Model dibebaskan ketika worker ditutup. Gambar ditransfer sebagai ImageBitmap. Hasil berupa mask, kotak wajah, atau gambar berukuran ganda.
- `dist/ai/effects.js` memproses efek dan tata letak dengan Canvas. Perubahan pengaturan memakai hasil inferensi yang sama.

## Aset dan atribusi

| Model | File | Penggunaan |
|---|---|---|
| [U²-NetP](https://huggingface.co/edgetools/u2netp) | 4,57 MB | Objek utama, stiker, studio produk, duotone |
| [MODNet](https://huggingface.co/Xenova/modnet) | 6,63 MB | Mask potret, pasfoto, profil, siluet |
| [Swin2SR](https://huggingface.co/Xenova/swin2SR-lightweight-x2-64) | 8,08 MB | Resolusi 2× |
| [BlazeFace](https://huggingface.co/litert-community/MediaPipe-FaceDetector-BlazeFace-Short-Range) | 0,23 MB | Wajah dekat, sensor, crop |
| [Selfie Segmenter](https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Square) | 0,25 MB | Bokeh dan isolasi warna |

Karya asal mencakup Qin dkk., *U²-Net: Going Deeper with Nested U-Structure for Salient Object Detection* (2020), Ke dkk., *Is a Green Screen Really Necessary for Real-Time Human Matting?*, serta Conde dkk., *Swin2SR: SwinV2 Transformer for Compressed Image Super-Resolution and Restoration*. Lihat lisensi dan pemberitahuan pada model asal, [Swin2SR](https://huggingface.co/caidas/swin2SR-lightweight-x2-64), [MediaPipe](https://github.com/google-ai-edge/mediapipe) dan [ONNX Runtime](https://github.com/microsoft/onnxruntime).

Runtime melalui jsDelivr memakai ONNX Runtime Web 1.22.0 (WASM SIMD satu thread, sekitar 11,28 MB) atau MediaPipe Tasks Vision 0.10.22-rc.20250304 (sekitar 9,92 MB). Perubahan versi wajib disertai verifikasi ulang digest dan pengujian kompatibilitas. Jangan menonaktifkan pemeriksaan integritas. Jika menambahkan CSP, evaluasi worker, modul blob, WASM, koneksi CDN dan redirect distribusi bobot pada storefront secara terpisah dari admin dan dashboard.

## Batas penggunaan

Gunakan HTTPS atau localhost, browser modern dengan Worker, OffscreenCanvas, WebAssembly SIMD dan Web Crypto. MediaPipe juga memerlukan dukungan grafis browser. Gunakan JPG, PNG, atau WebP hingga 15 MB. Alat biasa mengecilkan sisi terpanjang ke 2.048 px bila perlu. Swin2SR membatasi input hingga 512 px dan memakai blok 64 px dengan halo 8 px. Operasi tersebut berat pada CPU. Uji juga dengan ponsel fisik sebelum promosi luas. Hasil sensor harus diperiksa manual, khususnya untuk wajah kecil dan profil. Kuas koreksi tersedia untuk mask, bukan deteksi wajah.

## Pengujian

Jalankan `node tests/ai.cjs` dengan Playwright tersedia di Node dan Chromium terpasang. Gunakan `CHROMIUM_PATH` bila lokasi Chromium khusus. Server pengujian hanya mendengarkan localhost, tanpa akun dan tanpa pesanan. Uji mengunduh model asli dan memeriksa PNG, navigasi, ukuran viewport, koreksi, pemakaian ulang cache, serta penghapusan. Untuk pengujian manual, jalankan `python3 -m http.server 8765 --bind 127.0.0.1 -d dist` lalu buka `http://127.0.0.1:8765/#ai-tools`. API akun dan katalog produk memerlukan Worker. Ikuti README untuk rilis ke Worker yang sudah ada.
