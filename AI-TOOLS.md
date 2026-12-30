# AI Tools MintTuck

Buka `/#ai-tools`. Katalog memuat 49 alat dengan 4 alat Studio, 20 alat gambar, 15 alat audio, 8 alat OCR, dan 2 alat tanda tangan. Halaman katalog tidak mengunduh bobot atau mesin inferensi. Gambar contoh diambil dari aset lokal MintTuck, termasuk potret sintetis. Dokumen, gambar, rekaman, dan transkrip pengguna tetap di browser. Ketika pengguna menekan Proses atau Unduh model, browser melakukan GET ke penyedia aset bila belum tersimpan. Penyedia tersebut dapat melihat metadata koneksi. Tidak ada API key, biaya kredit, entitlement, migrasi database, atau perubahan transaksi untuk batch ini.

## TTD massal

[Buka TTD massal](https://minttuck.ekoalem55.workers.dev/#ai-tools/ttd/massal). Gunakan tanda tangan milik sendiri pada dokumen yang berhak ditandatangani. Pilih PNG transparan, gambar tanda tangan, atau pisahkan tinta dari foto. Editor TTD digital juga menyediakan tombol Pakai untuk TTD massal. Draf tanda tangan dan dokumen diproses di browser tanpa diunggah.

1. Tambahkan hingga 30 PDF dengan total maksimal 50 MB dan 500 halaman. File yang tidak bisa dibuka, terenkripsi atau terdeteksi memiliki kamus tanda tangan dengan ByteRange akan dilewati. Pemeriksaan ini tidak memverifikasi sertifikat.
2. Pilih halaman terakhir (bawaan), pertama, semua, atau rentang seperti 1, 3-5. Rentang yang melewati jumlah halaman memblokir ekspor hingga diperbaiki. Nomor ganda diproses sekali.
3. Geser gambar di pratinjau atau ketuk lokasi tujuan. Pilih lingkup semua dokumen atau hanya dokumen yang sedang tampil. Setelah mengubah pengaturan khusus, gunakan tombol Samakan semua untuk menyalin seluruh pengaturan dokumen aktif. Periksa pratinjau tiap dokumen, terutama bila tata letaknya berbeda.
4. Buat dan unduh salinan. Satu dokumen menghasilkan PDF, beberapa dokumen menghasilkan ZIP berisi salinan bernomor. Periksa laporan bila sebagian file gagal. Dokumen asli tetap utuh. Hasil memuat gambar tanda tangan tanpa sertifikat elektronik.

Modul `dist/ai/batch.js` menyiapkan pratinjau PDF.js dan memproses PDF satu per satu. `dist/ai/batch-pdf.mjs` menerjemahkan posisi relatif dalam area tampilan ke koordinat PDF termasuk CropBox dan rotasi, lalu menyematkan gambar menggunakan PDF-lib. Penggabungan hasil memakai JSZip. Pada ponsel dengan memori terbatas, bagi pekerjaan besar menjadi beberapa kelompok. Jalankan `node --test tests/batch.mjs` dan `node tests/batch.cjs` dengan Playwright serta Chromium untuk menguji posisi, pembatalan, dan isi arsip.

## TTD digital

[Buka editor](https://minttuck.ekoalem55.workers.dev/#ai-tools/ttd/buat) atau cari TTD pada Tools dan AI Tools. Satu kartu membuka dua tab. Draf bertahan selama berpindah tab dan dibuang ketika editor ditutup. Riwayat aplikasi menyimpan ID alat saja. Gunakan tanda tangan milik sendiri. PNG dan SVG berisi gambar tanpa sertifikat elektronik, validasi identitas atau jaminan integritas dokumen.

- **Gambar TTD** merekam titik Pointer Events dari jari, stylus, atau mouse dan merapikan garis dengan kurva kuadratik. Ketebalan berlaku pada goresan berikutnya. Warna tinta berlaku untuk seluruh hasil. SVG mempertahankan jalur pena.
- **Foto ke TTD** menerima JPEG, PNG atau WebP hingga 15 MB dan 32 megapiksel. Gunakan tinta hitam atau biru pada kertas terang. Putar dan seret untuk memilih area tanda tangan, lalu pilih Pisahkan tinta. Foto diperkecil hingga 2.200 piksel pada sisi panjang dan 2,9 megapiksel. Atur sensitivitas dan ambang luas bintik. Penghapus manual dapat membuang noda atau tulisan lain. Periksa kembali titik kecil dan goresan tipis. Garis kertas, latar gelap, bayangan tajam, dan tinta yang bercampur teks dapat mengurangi kualitas. Model memilah tinta dari latar dan tidak membedakan pemilik tanda tangan.
- PNG memakai kanal alfa. SVG foto menelusuri kontur dengan aturan isi genap-ganjil untuk mempertahankan lubang. Kontur ini merupakan pendekatan terhadap gambar. Jika terlalu banyak detail, bersihkan bintik atau gunakan PNG. Kedua format dipangkas otomatis dan tidak menyertakan foto asli.

### Model dan pengujian

`dist/ai/ink-worker.js` menjalankan pengklasifikasi piksel MLP 6–12–1 lokal, dengan fitur kecerahan, warna dan kontras terhadap lingkungan pada beberapa skala. Bobot di `ink-weights.mjs` disertakan sebagai modul aplikasi dan dimuat hanya saat pemisahan tinta. Tidak ada panggilan ke API inferensi atau unduhan model pihak ketiga. Tombol Kelola model hanya mengelola aset eksternal. Jalankan `OPENBLAS_NUM_THREADS=1 python scripts/train_ink.py` dengan NumPy, SciPy, Pillow, dan scikit-learn untuk melatih ulang menggunakan coretan sintetis. Validasi sintetis tidak mengukur ketepatan pada foto pengguna.

Uji dengan `node --test tests/signature.mjs` dan `node tests/signature.cjs` menggunakan Playwright dan Chromium. Uji browser membuat contoh bergambar secara lokal, membuka dua tab, menguji pemotongan dan penghapus, memeriksa transparansi, membaca kembali SVG dan PNG serta memastikan editor kosong setelah ditutup.

## OCR

Buka [AI Tools → OCR](https://minttuck.ekoalem55.workers.dev/#ai-tools/ocr). Pilih gambar atau PDF hingga 20 MB. Untuk gambar tersedia JPG, PNG, dan WebP hingga 32 megapiksel. Seret di atas pratinjau gambar untuk memotong area baca. Pratinjau menunjukkan rotasi dan kontras yang akan dipakai. Tombol Baca teks menjalankan OCR. Hasil sementara hilang ketika editor ditutup.

| Alat | Fungsi | Ekspor |
|---|---|---|
| Gambar ke teks | Membaca dan menyunting tulisan cetak | TXT |
| Teks dari screenshot | Menerima tempelan gambar dan membaca blok teks terpisah | TXT |
| OCR PDF | Membaca rentang hingga 10 halaman PDF tanpa sandi secara berurutan | PDF, TXT |
| Pindai dokumen | Menambah kontras dokumen dan menempatkan teks OCR pada gambar | PDF, TXT |
| Baca nota belanja | Mengusulkan nama toko, nomor, tanggal, dan total | CSV, TXT |
| Baca invoice | Mengusulkan nomor, tanggal, jatuh tempo, dan total | CSV, TXT |
| Ekstrak tabel | Memisahkan sel berdasarkan posisi kata. Edit pemisah kolom dengan Tab atau tanda garis vertikal | CSV, TXT |
| Pindai kartu nama | Mengisi nama, telepon, email, dan situs. Organisasi dapat diisi sendiri | VCF, CSV, TXT |

Alat selain OCR PDF dan Pindai dokumen membaca satu halaman pilihan jika pengguna memasukkan PDF. Dua alat PDF membuat berkas baru menggunakan gambar setiap halaman dan teks Latin hasil pindai dalam lapisan transparan. File tersebut tidak mempertahankan tanda tangan digital, formulir, tautan atau struktur PDF asli. Simpan dokumen asli. Koreksi teks bebas masuk ke TXT, perubahan formulir ke CSV atau VCF dan perubahan sel ke CSV. Lapisan pencarian PDF memakai posisi kata dari OCR awal.

Skor keyakinan berasal dari mesin OCR dan tidak menjamin akurasi. Periksa ejaan, nominal, nomor kontak, dan batas kolom. Tulisan tangan, tabel bergaris rumit, gambar buram dan formulir tak standar bisa menghasilkan kesalahan. Sistem tidak melakukan transaksi dari hasil pembacaan.

### Implementasi dan pengujian OCR

- `dist/ai/ocr.js` mengatur input, pemilihan halaman, pengolahan piksel dan pembatalan. Sisi terpanjang dibatasi 2.400 piksel dan area pemrosesan per halaman 3,5 megapiksel. Jika teks kecil sulit dibaca, potong sumber sebelum memuat berkas.
- `dist/ai/ocr-worker.js` memuat [Tesseract.js Core 6.0.0](https://github.com/naptha/tesseract.js-core) WASM SIMD LSTM sekitar 3 MB dan [tessdata_fast 4.1.0](https://github.com/tesseract-ocr/tessdata_fast/tree/4.1.0) melalui jsDelivr. SHA-256 dan ukuran ditetapkan dalam `models.js`. Indonesia 1,12 MB, Inggris 4,11 MB. Keduanya berbagi mesin. Total unduhan awal sekitar 4,12 MB untuk Indonesia atau 8,23 MB untuk dua bahasa. Teks dan gambar pengguna tidak dikirim ke CDN.
- `ocr-results.js` dan `ocr-format.mjs` menangani koreksi, pengelompokan kata, dan ekspor. PDF.js merender dokumen dengan bantuan `ocr-compat.mjs` dan `ocr-pdf-worker.mjs`. PDF-lib membuat PDF hasil.
- Jalankan `node --test tests/ocr.mjs` untuk uji ekstraksi dan format. Jalankan `node tests/ocr.cjs` untuk tes Chromium dengan Playwright, koneksi CDN, dan `CHROMIUM_PATH` bila diperlukan. Tes membuat gambar sintetis dan PDF dua halaman di browser tanpa membutuhkan data pengguna. Periksa juga input kamera dan memori pada ponsel fisik sebelum memperbesar batas halaman.

## Audio

Buka [AI Tools → Audio](https://minttuck.ekoalem55.workers.dev/#ai-tools/audio). Pilih berkas atau rekam suara. Mikrofon hanya diminta setelah tombol rekam ditekan. Model dan runtime diunduh saat diperlukan. Tersedia bahasa Indonesia, Inggris, Melayu, Jepang, Mandarin, dan Korea. Unduh hasil sebelum menutup editor, karena draf tidak disimpan di akun.

| Alat | Cara kerja | Keluaran utama |
|---|---|---|
| Deteksi ucapan, durasi bicara | Menandai bagian yang mengandung ucapan dan menghitung proporsi waktunya | CSV |
| Hapus jeda, potong podcast, rekam suara aktif | Menggabungkan bagian yang berdekatan, memberi sedikit ruang di tepi potongan dan memudarkan sambungan. Jeda minimum dapat diubah sambil mendengarkan hasilnya | WAV PCM 16 bit, 44,1 kHz |
| Bab audio | Mengusulkan batas bab berdasarkan jeda panjang. Pengguna mengisi judul bab | TXT |
| Transkripsi audio dan video | Mengubah ucapan menjadi teks yang bisa disunting, dengan waktu pada mode video | TXT |
| Buat subtitle, teks sinkron | Menyunting waktu dan teks, memecah dan menghapus baris, memeriksa tumpang tindih sebelum ekspor | SRT, VTT, LRC |
| Catatan suara, catatan kuliah, transkrip rapat | Transkrip dengan kolom judul, topik, keputusan, atau tindak lanjut yang diisi pengguna | Markdown |
| Transkrip wawancara | Pengguna membagi segmen dan memberi nama pembicara sendiri | TXT |
| Tempo bicara | Menghitung kata per menit terhadap durasi total dan waktu aktif, termasuk setelah koreksi teks | CSV |

Silero mendeteksi ucapan pada 16 kHz mono dalam bingkai 32 ms. Whisper Tiny Q8 bekerja per potongan hingga 28 detik. Model ini dapat keliru pada nama, angka, logat, rekaman berisik atau pembicara yang saling menyela. Periksa kembali teks dan batas waktu. Alat pemotong dapat menghilangkan musik atau bunyi lain tanpa ucapan. Dengarkan pratinjau dan simpan berkas asli.

Batas input 50 MB, mono atau stereo, minimal 0,25 detik dan maksimal 10 menit untuk analisis atau 5 menit untuk keluaran WAV. Dukungan MP3, WAV, M4A, WebM dan MP4 bergantung pada dekoder Web Audio browser. Coba WAV jika trek video gagal dibaca. Berkas berdurasi panjang memerlukan lebih banyak RAM dan waktu CPU. Untuk perangkat terbatas mulailah dari cuplikan pendek.

Unduhan pertama termasuk mesin ONNX sekitar 13,52 MB untuk Silero saja atau 57,60 MB untuk transkripsi. Angka pada kartu hanya mencakup berkas model dan pendukungnya. Mesin ONNX bisa dipakai ulang dari alat gambar. Pustaka [Transformers.js 3.7.6](https://github.com/huggingface/transformers.js) dimuat dari jsDelivr dan memakai bobot serta tokenizer yang lolos pemeriksaan integritas. Uji pemuatan di worker setiap kali memperbarui versi karena pemetaan modul ONNX bergantung pada format bundel.

## Struktur

- `dist/ai/audio.js` mengelola berkas, mikrofon, dekode, gelombang, pembatalan dan pelepasan sumber daya.
- `dist/ai/speech-worker.js` memuat Silero dan Whisper sesuai kebutuhan tanpa mengirim audio ke layanan inferensi.
- `dist/ai/audio-results.js` menyediakan editor dan ekspor. `dist/ai/audio-format.mjs` menangani validasi, pewaktuan, dan encoding WAV.

- `dist/ai/catalog.js` berisi definisi alat, filter, kartu, dan impor editor sesuai kebutuhan.
- `dist/ai/editor.js` mengelola pemilih file, contoh, pembatalan, kuas, unduh PNG, dan penyimpanan.
- `dist/ai/models.js` menetapkan URL, panjang dan SHA-256 untuk setiap artefak. Verifikasi juga berlaku pada file dari Cache Storage. Hapus model dari Kelola model. Mesin bersama dihapus setelah model terakhirnya dihapus. Cache khusus `minttuck-vision-v1` tidak menjamin aplikasi bisa dibuka sepenuhnya secara offline.
- `dist/ai/worker.js` menjalankan satu tugas per worker. Model dibebaskan ketika worker ditutup. Gambar ditransfer sebagai ImageBitmap. Hasil berupa mask, kotak wajah, atau gambar berukuran ganda.
- `dist/ai/effects.js` memproses efek dan tata letak dengan Canvas. Perubahan pengaturan memakai hasil inferensi yang sama.

## Aset dan atribusi

| Model | File | Penggunaan |
|---|---|---|
| [Silero VAD](https://huggingface.co/onnx-community/silero-vad) | 2,24 MB | Deteksi aktivitas suara |
| [Whisper Tiny Q8](https://huggingface.co/Xenova/whisper-tiny) | 40,85 MB bobot | Pengenalan ucapan multi-bahasa |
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

Jalankan `node --test tests/audio.mjs` untuk memeriksa format, batas waktu, perhitungan dan PCM. Untuk menguji semua alat audio bersama alat gambar, jalankan `AUDIO_FIXTURE=/path/ucapan.wav VIDEO_FIXTURE=/path/video.webm node tests/ai.cjs`. Gunakan WAV berisi ucapan Indonesia yang jelas sejak awal selama 6–10 detik. Chromium memakai berkas ini sebagai mikrofon simulasi. Video opsional harus memiliki trek ucapan. Tanpa variabel audio, tes browser tetap memeriksa jumlah kartu audio dan alur gambar.

Jalankan `node tests/ai.cjs` dengan Playwright tersedia di Node dan Chromium terpasang. Gunakan `CHROMIUM_PATH` bila lokasi Chromium khusus. Server pengujian hanya mendengarkan localhost, tanpa akun dan tanpa pesanan. Uji mengunduh model asli dan memeriksa PNG, navigasi, ukuran viewport, koreksi, pemakaian ulang cache, serta penghapusan. Untuk pengujian manual, jalankan `python3 -m http.server 8765 --bind 127.0.0.1 -d dist` lalu buka `http://127.0.0.1:8765/#ai-tools`. API akun dan katalog produk memerlukan Worker. Ikuti README untuk rilis ke Worker yang sudah ada.

## Studio foto

Buka [AI Tools → Studio](https://minttuck.ekoalem55.workers.dev/#ai-tools/studio). Keempat alat mendukung inferensi lokal pada worker khusus. Foto tidak diunggah. Browser mengambil berkas runtime dan bobot dari jsDelivr serta Hugging Face, memeriksa SHA-256, lalu menyimpannya di Cache Storage bila tersedia. Ukuran berikut mencakup mesin untuk cache kosong.

| Tautan | Model | Unduhan awal | Keluaran |
| --- | --- | --- | --- |
| [Restorasi](https://minttuck.ekoalem55.workers.dev/#ai-tools/studio/restorasi) | Real-ESRGAN General x4v3 atau x4plus | 16,16 atau 78,44 MB | PNG 2× atau 4× dari input kerja. Potongan 128 px dengan margin 12 px. Sisi terpanjang input dibatasi 208, 416 atau 832 px. |
| [Pewarnaan](https://minttuck.ekoalem55.workers.dev/#ai-tools/studio/pewarnaan) | DDColor Tiny FP16 | 146,72 MB | Model memprediksi kanal a dan b dalam Lab. Hasil memakai luminans sumber hingga sisi 2.048 px. |
| [Image to Prompt](https://minttuck.ekoalem55.workers.dev/#ai-tools/studio/image-to-prompt) | Florence-2 Base FT Q8 | 289,21 MB | Deskripsi bahasa Inggris, orientasi dan gaya pilihan. Bisa disunting, disalin atau disimpan sebagai TXT. |

Foto pudar dapat memperoleh detail baru yang keliru. Pemulihan ini berfokus pada noise dan ketajaman. Kerusakan berat dan goresan besar bisa tetap terlihat. Warna dan deskripsi merupakan perkiraan. Uji input kecil terlebih dahulu di HP. Ukuran unduhan lebih kecil daripada kebutuhan memori saat inferensi.

Setelah build, jalankan `node tests/art-ai.cjs` dengan Playwright dan Chromium. Gunakan `ART_MODELS` untuk menunjuk direktori berkas bernama sesuai kunci di `dist/ai/models.js`. Mode tersebut mengalihkan URL ke server uji lokal dan tetap memverifikasi bobot. Tanpa direktori tersebut pengujian mengunduh berkas publik. Jangan memakai foto pelanggan untuk pengujian.

### AI ReDraw

[Buka AI ReDraw](https://minttuck.ekoalem55.workers.dev/#ai-tools/studio/redraw). Foto dan hasil kerja tidak dikirim ke API MintTuck. Worker memakai cache bersama untuk runtime ONNX dan bobot model. Belum ada biaya kredit. Penutupan dialog mengakhiri proses dan menghapus sesi penyuntingan.

1. Pilih foto JPEG, PNG, atau WebP hingga 20 MB. Gunakan deteksi area atau pilih foto penuh. Koreksi empat sudut mengikuti bidang sablon. Tombol panah dapat menggeser titik yang dipilih.
2. Pilih salah satu dari tujuh preset. Logo Racing memakai pemisahan warna cerah dengan latar kain gelap. Untuk sumber datar atau latar transparan, coba Logo Recovery dan Pertahankan.
3. Opsi Cepat menjalankan koreksi geometri dan warna tanpa model. Pilihan neural menggunakan Real-ESRGAN Anime 6B (bawaan, bobot 18,35 MB, total awal 29,63 MB), General x4v3 atau x4plus. Hasil kerja AI dua kali dimensi area setelah pembatasan ukuran. Sisi input maksimum 624 px (Anime), 832 px (General), 416 px (x4plus), atau 1.248 px (Cepat). CPU bisa memerlukan beberapa menit. Gunakan sisi 208 px untuk percobaan.
4. Periksa garis, warna dan tulisan dengan pembanding. Atur palet, matikan warna, atau gunakan kuas dan penghapus dengan riwayat 12 sapuan. Pemrosesan ulang mereset koreksi tangan. Hasil AI terakhir dipakai kembali jika area, model dan ukuran tetap sama.
5. Pilih lebar cetak. PNG memuat piksel hasil dan transparansi. SVG dikelompokkan berdasarkan warna. PDF dan EPS berisi path. DXF berisi kontur tertutup dalam mm, tinjau sisi berimpit sebelum cutting. Penyaringan bintik hanya memengaruhi hasil vektor.

Deteksi awal menggunakan perbedaan warna dari tepi dan komponen tersambung. Koreksi perspektif memakai homografi empat titik di JavaScript. Koreksi cahaya, segmentasi palet, penghalusan dan penutupan celah dijalankan di worker. Koreksi bidang datar tidak memperbaiki lipatan tiga dimensi secara penuh. Huruf yang tertutup, warna cetak dan detail aus perlu diverifikasi dengan desain asli.

Jalankan `node tests/redraw.cjs` setelah build untuk mencoba semua preset dan kelima ekspor tanpa koneksi model. Gunakan `REDRAW_ONLY=1 node tests/art-ai.cjs` untuk menguji jalur Anime 6B secara terpisah. [Model ONNX Anime 6B](https://huggingface.co/RekluzLabs/realesrgan_anime6b.onnx/tree/d5377ec6204295bca15f0a7967579dc5e25e2ae6) dan [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN).
