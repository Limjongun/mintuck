const MiniAI=(()=>{
 const groups=['Semua','Produk','Potret','Desain','Privasi','Resolusi']
 // action, model, group, title, purpose, search aliases, preview asset
 const items=[
  ['cut','u2',1,'Hapus latar','Pisahkan objek utama sebagai PNG transparan.','background remover produk','2'],
  ['pas','mod',2,'Pasfoto','Pilih rasio dan warna latar untuk pasfoto.','pas foto merah biru formal','p'],
  ['sr','sr',5,'Perbesar 2×','Tambah detail pada gambar kecil dengan Swin2SR.','upscale super resolution HD','5'],
  ['sticker','u2',3,'Buat stiker','Tambahkan garis tepi putih di sekeliling objek.','outline kontur sticker','4'],
  ['portrait','mod',2,'Potong potret','Pisahkan orang dan pertahankan detail rambut.','portrait cutout rambut','p'],
  ['shadow','u2',1,'Bayangan produk','Atur jarak bayangan pada latar studio.','shadow studio toko','5'],
  ['sensor','face',4,'Sensor wajah','Tutupi wajah terdeteksi dengan mosaik. Periksa lagi sebelum berbagi.','blur sensor piksel privasi','p'],
  ['center','u2',1,'Pusatkan produk','Ratakan posisi objek di kanvas persegi transparan.','center square umkm','2'],
  ['profile','mod',2,'Foto profil','Buat avatar lingkaran dengan warna pilihan.','avatar profil bulat','p'],
  ['market','u2',1,'Foto marketplace','Siapkan foto persegi berlatar putih untuk toko.','toko katalog white','4'],
  ['blur','selfie',2,'Bokeh instan','Samarkan latar belakang foto selfie.','blur background kabur','p'],
  ['banner','u2',3,'Banner produk','Atur produk di kiri atau kanan dan sisakan ruang untuk teks.','promosi landscape','5'],
  ['crop','face',2,'Crop wajah','Bingkai wajah terbesar menjadi foto persegi.','potong otomatis','p'],
  ['solid','u2',1,'Ganti warna latar','Letakkan objek utama di atas warna pilihan.','background warna polos','2'],
  ['silhouette','mod',3,'Siluet potret','Ubah bentuk tubuh menjadi siluet satu warna.','silhouette hitam','p'],
  ['trim','u2',1,'Pangkas ruang kosong','Buang latar dan rapikan margin di sekitar produk.','trim margin transparan','4'],
  ['sheet','mod',2,'Lembar pasfoto','Susun enam pasfoto 3:4 di satu lembar PNG.','cetak print grid','p'],
  ['duo','u2',3,'Poster duotone','Warnai ulang objek dengan tinta gelap dan aksen pilihan.','dua warna sablon','2'],
  ['hide','face',4,'Tutup wajah','Pasang bidang solid di atas setiap wajah terdeteksi. Periksa cakupannya.','anonim blok sensor','p'],
  ['pop','selfie',3,'Sorot warna','Pertahankan warna orang di atas latar hitam putih.','color splash monokrom','p']
 ].map(([mode,model,g,name,sub,tags,art])=>({id:'ai-'+mode,ai:true,mode,model,name,sub,tags:tags+' AI '+MintModels.names[model],cat:groups[g],art,price:0,ic:'WandSparkles'}))
 const audio=[
  ['transcript','Transkripsi audio','Ubah suara menjadi teks yang bisa diedit.','audio ke teks mp3 speech to text','FileText','TXT'],
  ['silence','Hapus jeda','Pangkas hening di antara ucapan dan dengarkan hasilnya.','diam silence trim','Scissors','WAV'],
  ['subtitle','Buat subtitle','Koreksi teks dan waktu untuk video atau audio.','caption takarir srt vtt','ScanText','SRT'],
  ['duration','Durasi bicara','Lihat porsi waktu bicara dan waktu tanpa ucapan.','analisis durasi','ChartNoAxesCombined','CSV'],
  ['video','Transkripsi video','Ambil dialog video beserta penanda waktu.','mp4 webm video ke teks','Play','TXT'],
  ['record','Rekam suara aktif','Rekam dari mikrofon dan simpan hanya bagian bersuara.','recorder perekam speech only','Headphones','WAV'],
  ['note','Catatan suara','Dikte catatan dan simpan dengan judul sendiri.','voice notes memo','Pencil','MD'],
  ['podcast','Potong podcast','Persingkat jeda panjang dan pertahankan napas pendek.','podcast cutter','Headphones','WAV'],
  ['lecture','Catatan kuliah','Susun transkrip per topik dengan judul dan penanda waktu.','materi dosen kuliah','BookOpen','MD'],
  ['detect','Deteksi ucapan','Temukan setiap bagian bersuara dan putar dari awalnya.','aktivitas voice detector vad','ScanLine','CSV'],
  ['meeting','Transkrip rapat','Lengkapi transkrip dengan keputusan dan tindak lanjut.','meeting notulen','Calendar','MD'],
  ['chapters','Bab audio','Bagi rekaman di jeda panjang dan beri nama tiap bab.','chapters segmen audio','ListFilter','TXT'],
  ['interview','Transkrip wawancara','Tandai pembicara tiap bagian secara manual.','interview narasumber','UserRound','TXT'],
  ['pace','Tempo bicara','Hitung kata per menit dari transkrip yang bisa dikoreksi.','kecepatan pidato wpm','Timer','CSV'],
  ['lrc','Teks sinkron','Buat penanda waktu per baris ucapan untuk pemutar LRC.','timestamp karaoke','Clock3','LRC']
 ].map(([mode,name,sub,tags,ic,ext],i)=>{
   const model=['silence','record','duration','podcast','detect','chapters'].includes(mode)?'vad':'whisper'
   return {id:'ai-'+mode,mode,model,name,sub,tags:tags+' audio suara '+ext+' '+MintModels.names[model],cat:'Audio',ic,ext,price:0,ai:true,audio:true,index:i}
 })
 groups.splice(1,0,'Audio')
 items.splice(4,0,...audio.slice(0,4))
 items.push(...audio.slice(4))
 const scans=[
  ['image-text','Gambar ke teks','Salin tulisan dari foto atau potongan gambar.','foto salin tulisan jpg png','ScanText','TXT'],
  ['pdf-ocr','OCR PDF','Pindai beberapa halaman dan buat PDF yang bisa dicari.','pdf scan ocr cari dokumen','FileStack','PDF'],
  ['receipt','Baca nota belanja','Ambil nama toko, tanggal, dan total belanja.','struk kasir receipt belanja','ShoppingBag','CSV'],
  ['table','Ekstrak tabel','Pisahkan baris dan kolom untuk spreadsheet.','tabel excel csv spreadsheet','Grid2X2','CSV'],
  ['screenshot','Teks dari screenshot','Tempel tangkapan layar dan pilih area teks.','screenshot layar clipboard paste','Monitor','TXT'],
  ['invoice','Baca invoice','Periksa nomor tagihan, tanggal, dan total.','faktur invoice tagihan bayar','FileSpreadsheet','CSV'],
  ['document','Pindai dokumen','Rapikan kontras foto dan simpan sebagai PDF dengan teks.','scan scanner dokumen surat','FileText','PDF'],
  ['contact','Pindai kartu nama','Simpan nama, telepon, dan email ke kontak.','kontak kartu nama telepon vcard','UserRound','VCF']
 ].map(([mode,name,sub,tags,ic,ext],i)=>({id:'ai-'+mode,mode,name,sub,tags:'ocr pindai tesseract '+tags,ic,ext,cat:'OCR',price:0,ai:true,ocr:true,index:i,model:'ind'}))
 groups.splice(1,0,'OCR')
 items.splice(8,0,...scans.slice(0,4))
 items.push(...scans.slice(4))
 const signature={id:'ai-ttd',mode:'ttd',name:'TTD digital',sub:'Gambar tanda tangan atau pisahkan tinta dari foto.',tags:'ttd digital tanda tangan foto signature paraf transparan scan png svg',cat:'TTD',ic:'Pencil',price:0,ai:true}
 groups.splice(1,0,'TTD')
 const batch={id:'ai-ttd-massal',mode:'ttd-massal',batch:true,name:'TTD massal',sub:'Tempel satu tanda tangan ke banyak PDF dan unduh ZIP.',tags:'tanda tangan ttd massal banyak dokumen pdf paraf bulk batch sign zip',cat:'TTD',ic:'FileStack',price:0,ai:true}
 items.unshift(signature,batch)
 groups.splice(1,0,'Studio')
 items.splice(2,0,...[
  ['redraw','anime','AI ReDraw','Pulihkan logo dari foto sablon dan ekspor per warna.','redraw vektor kaos logo jersey tracing sablon dtf cetak racing','SVG'],
  ['restorasi','general','Restorasi foto lama','Pulihkan detail halus dan kurangi noise foto lama.','perbaiki jadul upscale','2×'],
  ['pewarnaan','ddcolor','Warnai foto hitam putih','Prediksi warna sambil menjaga pencahayaan asli.','colorize bw pewarnaan','RGB'],
  ['image-to-prompt','florence','Image to Prompt','Ubah isi gambar menjadi prompt berbahasa Inggris.','deskripsi caption prompt gambar','TXT']
 ].map(([path,model,name,sub,tags,ext])=>({id:'ai-'+path,mode:path,path,ai:true,artTool:true,cat:'Studio',art:'p',price:0,ic:'Sparkles',model,name,sub,tags:tags+' '+MintModels.names[model],ext})))
 function signArt(){
   return '<span class="sign-art"><span><svg viewBox="0 0 180 80" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="4" d="M12 57 Q63 -4 48 25 T21 61 C-4 66 93 6 79 22 S46 74 68 54 S89 29 85 44 Q83 56 95 43 T106 46 Q116 35 121 42 T158 34"/><path stroke-width="2.5" d="M49 68 Q113 53 158 55"/></svg></span>'+icon('Pencil')+'<b>PNG · SVG</b></span>'
 }
 function scanArt(p){
   return '<span class="scan-art tint-'+p.index%4+'"><span class="scan-sheet">'+icon(p.ic)+'<i></i><i></i><i></i></span><span class="scan-frame"></span><b>'+p.ext+'</b></span>'
 }
 function wave(p){
   let bars=''
   for(let i=0;i<42;i++){
     const h=7+Math.round((25+22*Math.sin(i*.37+p.index))*Math.abs(Math.sin((i+1)*1.39+p.index)))
     bars+='<rect x="'+(i*6+3)+'" y="'+(40-h/2)+'" width="3.3" height="'+h+'" rx="1.65"/>'
   }
   return '<span class="sound-art tone-'+p.index%4+'"><svg viewBox="0 0 256 80" class="sound-bars">'+bars+'</svg><span>'+icon(p.ic)+'</span><b>'+p.ext+'</b></span>'
 }
 function tile(p){
   const saved=state.saved.includes(p.id)
   const src=p.art==='p'?'/ai/sample.webp':'/'+p.art+'.webp'
   const n=['pas','portrait','sheet','duo','profile','silhouette','sensor','hide'].indexOf(p.mode)
   const picture=p.path==='redraw'?'<span class="creative-art redrawCover"><svg viewBox="0 0 220 110"><g transform="skewX(-18) rotate(-7 110 56)" stroke-linejoin="round"><path fill="#151328" stroke="white" stroke-width="4" d="M48 23H206L189 48H202L173 85H52L64 68H35Z"/><path fill="#cfff36" d="M56 29H192L184 40H73L61 59H46ZM73 74H170L190 53H175L161 65H85Z"/><path fill="#52ead4" fill-rule="evenodd" d="M72 63L85 44H122L114 57H104L109 63H96L91 56L87 63ZM94 49L91 53H105L108 49ZM117 63L129 44H171L166 50H139L133 57H146L149 54H161L154 63Z"/></g></svg><b>SVG</b></span>':p.artTool?'<span class="creative-art"><img src="/ai/sample.webp" alt=""><img src="/ai/sample.webp" alt=""><b>'+p.ext+'</b></span>':p===batch?'<span class="batch-art"><i></i><i></i><span>'+icon('FileStack')+'<svg viewBox="0 0 120 40"><path d="M4 29 Q61 -7 42 13 T39 28 Q73 -3 62 18 T77 24 Q86 14 89 21 T114 15 M28 36 L105 29" stroke="currentColor" fill="none" stroke-width="3.5" stroke-linecap="round"/></svg></span><b>PDF · ZIP</b></span>':p===signature?signArt():p.ocr?scanArt(p):p.audio?wave(p):n<0?'<img loading="lazy" src="'+src+'" alt="">':'<span class="ai-example" style="background-position:'+100*n/7+'% center"></span>'
   return '<article class="tile ai-tile"><button data-action="open:'+p.id+'">'+
    '<span class="ai-art a-'+p.mode+'" aria-hidden="true">'+picture+'<i></i></span>'+
    '<strong>'+p.name+'</strong><small>'+p.sub+'</small><span class="ai-foot">'+(p===batch?'30 PDF':p===signature?'2 mode':MintModels.mb(MintModels.size([...MintModels.parts(p.model),...(p.audio&&p.model==='whisper'?['vad']:[])])))+' · Gratis</span><span class="go">'+icon('ArrowUpRight')+'</span></button>'+
    '<button class="smallbtn '+(saved?'saved':'')+'" aria-label="'+(saved?'Hapus dari koleksi ':'Simpan ')+p.name+'" aria-pressed="'+saved+'" data-action="save:'+p.id+'">'+icon('Bookmark')+'</button></article>'
 }
 async function open(p){
   show(p?.name||'Model di perangkat','<p>Menyiapkan editor…</p>')
   const target=modal.querySelector('.content')
   try{
    const module=p===signature||p===batch?await import('./signature.js'):p?.ocr?await import('./ocr.js'):p?.audio?await import('./audio.js'):await import('./editor.js')
    if(modal.open&&target.isConnected)cleanup=p?module.edit(p,target):module.manage(target)
   }catch(e){
    if(target.isConnected)target.textContent='Editor belum tersedia. Muat ulang halaman dan coba lagi.'
    console.error(e)
   }
 }
 return {items,groups,tile,open,signature,batch}
})()
