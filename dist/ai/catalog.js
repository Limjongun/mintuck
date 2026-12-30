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
 function tile(p){
   const saved=state.saved.includes(p.id)
   const src=p.art==='p'?'/ai/sample.webp':'/'+p.art+'.webp'
   const n=['pas','portrait','sheet','duo','profile','silhouette','sensor','hide'].indexOf(p.mode)
   const picture=n<0?'<img loading="lazy" src="'+src+'" alt="">':'<span class="ai-example" style="background-position:'+100*n/7+'% center"></span>'
   return '<article class="tile ai-tile"><button data-action="open:'+p.id+'">'+
    '<span class="ai-art a-'+p.mode+'" aria-hidden="true">'+picture+'<i></i></span>'+
    '<strong>'+p.name+'</strong><small>'+p.sub+'</small><span class="ai-foot">'+MintModels.mb(MintModels.size([p.model]))+' · Gratis</span><span class="go">'+icon('ArrowUpRight')+'</span></button>'+
    '<button class="smallbtn '+(saved?'saved':'')+'" aria-label="'+(saved?'Hapus dari koleksi ':'Simpan ')+p.name+'" aria-pressed="'+saved+'" data-action="save:'+p.id+'">'+icon('Bookmark')+'</button></article>'
 }
 async function open(p){
   show(p?.name||'Model di perangkat','<p>Menyiapkan editor…</p>')
   const target=modal.querySelector('.content')
   try{
    const module=await import('./editor.js')
    if(modal.open&&target.isConnected)cleanup=p?module.edit(p,target):module.manage(target)
   }catch(e){
    if(target.isConnected)target.textContent='Editor belum tersedia. Muat ulang halaman dan coba lagi.'
    console.error(e)
   }
 }
 return {items,groups,tile,open}
})()
