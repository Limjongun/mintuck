// Preview catalog. No API credentials, network inference or billing in this release.
const Advance=(()=>{
 const groups=['Semua','Foto','Desain & Cetak','Produk','Kreatif']
 const items=[
  ['image-upscale','Image Upscale',1,'Perbesar gambar sambil menjaga detail halus.','resolusi perbesar hd upscale tajam 2x 4x 8x','ScanLine','2× – 8×','Fokus detail',['Otomatis','Foto','Ilustrasi','Teks & logo'],'Ketajaman','Pertahankan tekstur asli dan garis tipis.'],
  ['image-restoration','Image Restoration',1,'Pulihkan foto lama yang pudar, buram, atau tergores.','restorasi foto rusak perbaikan vintage noise','History','Restorasi','Jenis perbaikan',['Otomatis','Goresan','Warna pudar','Noise & blur'],'Pemulihan','Jaga ekspresi wajah dan karakter foto lama.'],
  ['dtf-enhance','DTF Enhance',2,'Rapikan tepi, warna, dan transparansi untuk sablon DTF.','sablon kaos cetak baju apparel jersey dtf enhance 300 dpi','Shirt','DTF','Warna kain',['Gelap','Terang','Berwarna'],'Ketegasan tepi','Pertahankan tinta putih dan hilangkan sisa latar di tepi.'],
  ['product-studio','Product Studio',3,'Tata pencahayaan dan latar untuk foto katalog.','produk toko jualan katalog studio sepatu','Box','Studio','Latar studio',['Pastel','Putih bersih','Gelap','Tekstur alami'],'Bayangan','Pertahankan logo, warna, dan proporsi produk.'],
  ['logo-rebuild','Logo Rebuild',2,'Bangun ulang kontur logo dan pisahkan warna solid.','redraw logo vektor sablon svg gambar ulang','Layers','Logo','Jumlah warna',['Otomatis','2 warna','4 warna','6 warna','8 warna'],'Perapian garis','Pertahankan ejaan dan bentuk huruf pada desain.'],
  ['image-extend','Image Extend',4,'Perluas sisi gambar untuk menyesuaikan komposisi.','outpaint expand rasio banner landscape perluas','Images','Kanvas','Rasio target',['16:9','1:1','4:5','9:16'],'Kreativitas','Lanjutkan suasana, arah cahaya, dan garis horizon.'],
  ['background-replace','Background Replace',3,'Ganti latar produk sesuai tema kampanye.','latar belakang produk promosi ganti background','Palette','Latar','Tema latar',['Hangat','Minimalis','Tropis','Urban'],'Pencampuran','Sesuaikan pantulan dan bayangan dengan latar baru.'],
  ['portrait-retouch','Portrait Retouch',1,'Rapikan potret dengan tekstur kulit yang alami.','potret wajah retouch natural kulit','UserRound','Potret','Gaya potret',['Natural','Editorial','Studio','Sinematik'],'Retouch','Jaga ciri wajah, detail kulit, dan warna aslinya.']
 ].map(([path,name,index,sub,tags,ic,badge,label,choices,level,hint],i)=>({
  advance:true,id:'adv-'+path,path,name,cat:groups[index],sub,tags,ic,badge,label,choices,level,hint,src:'/advance/sample-'+i+'.webp'
 }))
 function tile(p){
  const saved=state.saved.includes(p.id)
  return `<article class="tile advTile"><button data-action="open:${p.id}">
   <span class="advCover"><img loading="lazy" src="${p.src}" alt=""><span>${p.badge}</span></span>
   <strong>${p.name}</strong><small>${p.sub}</small>
   <span class="advFoot">${icon(p.ic)}${p.cat}<span class="go">${icon('ArrowUpRight')}</span></span></button>
   <button class="smallbtn ${saved?'saved':''}" aria-label="${saved?'Hapus dari koleksi':'Simpan'} ${p.name}" aria-pressed="${saved}" data-action="save:${p.id}">${icon('Bookmark')}</button></article>`
 }
 function open(p){
  show(p.name,'<div id="advanceStudio">Menyiapkan pratinjau…</div>')
  const host=$('#advanceStudio')
  let dispose
  cleanup=()=>{dispose?.();modal.classList.remove('advDialog')}
  modal.classList.add('advDialog')
  import('./studio.mjs?v=2').then(({mount})=>{
   if(host.isConnected&&modal.open)dispose=mount(host,p,googleUser?.role==='admin')
  }).catch(()=>{host.textContent='Pratinjau belum termuat. Periksa koneksi dan buka kembali.'})
 }
 return {items,groups,tile,open}
})()
