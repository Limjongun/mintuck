// Image studio. The Worker authorizes optional analysis.
const Advance=(()=>{
 const groups=['Semua','Foto','Desain & Cetak','Produk','Kreatif']
 const items=[
  ['image-upscale','Image Upscale',1,'Perbesar gambar sambil menjaga detail halus.','resolusi perbesar hd upscale tajam 2x 4x 8x','ScanLine','2× – 8×','Fokus detail',['Otomatis','Foto','Ilustrasi','Teks & logo'],'Ketajaman','Pertahankan tekstur asli dan garis tipis.'],
  ['image-restoration','Image Restoration',1,'Pulihkan foto lama yang pudar, buram, atau tergores.','restorasi foto rusak perbaikan vintage noise','History','Restorasi','Jenis perbaikan',['Otomatis','Goresan','Warna pudar','Noise & blur'],'Pemulihan','Jaga ekspresi wajah dan karakter foto lama.'],
  ['dtf-enhance','DTF Enhance',2,'Rapikan tepi, warna, dan transparansi untuk sablon DTF.','sablon kaos cetak baju apparel jersey dtf enhance 300 dpi','Shirt','DTF','Warna kain',['Gelap','Terang','Berwarna'],'Ketegasan tepi','Pertahankan tinta putih dan hilangkan sisa latar di tepi.'],
  ['product-studio','Product Studio',3,'Tata pencahayaan dan latar untuk foto katalog.','produk toko jualan katalog studio sepatu','Box','Studio','Latar studio',['Pastel','Putih bersih','Gelap','Tekstur alami'],'Bayangan','Pertahankan logo, warna, dan proporsi produk.'],
  ['logo-rebuild','Logo Rebuild',2,'Lacak kontur logo dan pisahkan warna solid.','redraw logo vektor sablon svg gambar ulang','Layers','Logo','Jumlah warna',['Otomatis','2 warna','4 warna','6 warna','8 warna'],'Perapian garis','Pertahankan ejaan dan bentuk huruf pada desain.'],
  ['image-extend','Image Extend',4,'Perluas sisi gambar untuk menyesuaikan komposisi.','outpaint expand rasio banner landscape perluas','Images','Kanvas','Rasio target',['16:9','1:1','4:5','9:16'],'Kelembutan tepi','Pertahankan bagian tengah dan lembutkan tepi pantulan.'],
  ['background-replace','Background Replace',3,'Ganti latar produk sesuai tema kampanye.','latar belakang produk promosi ganti background','Palette','Latar','Tema latar',['Hangat','Minimalis','Tropis','Urban'],'Pencampuran','Sesuaikan pantulan dan bayangan dengan latar baru.'],
  ['portrait-retouch','Portrait Retouch',1,'Rapikan potret dengan tekstur kulit yang alami.','potret wajah retouch natural kulit','UserRound','Potret','Gaya potret',['Natural','Editorial','Studio','Sinematik'],'Retouch','Jaga ciri wajah, detail kulit, dan warna aslinya.']
 ].map(([path,name,index,sub,tags,ic,badge,label,choices,level,hint],i)=>({
  advance:true,id:'adv-'+path,path,name,cat:groups[index],sub,tags,ic,badge,label,choices,level,hint,src:'/advance/sample-'+i+'.webp'
 }))
 groups.splice(1,0,'Generator')
 const covers=[
  ['#191635',`<g transform="skewX(-28)">${Array.from({length:9},(_,i)=>`<g transform="translate(${i*100-130} 0)"><path fill="#7855f5" d="M0 310V95L82 -20V95Z"/><path fill="#d5ff3c" d="M0 200L95 -5V18Z"/><path fill="#ece5fe" d="M25 320L90 125V310Z"/><path fill="#161320" d="M30 0H85L25 63Z"/></g>`).join('')}</g>`],
  ['#ceff37','<g fill="#161624" transform="translate(300 144) rotate(-18)"><path d="M-113 74L-33 -83H24L-52 74ZM-30 74L26 -39H85L29 74ZM52 74L86 5H144L110 74Z"/><circle cx="93" cy="-65" r="26"/></g>'],
  ['#252041',`<g transform="translate(300 146)" stroke="#211c37" stroke-width="3">${Array.from({length:9},(_,i)=>`<path transform="rotate(${i*40})" fill="${['#aa8fff','#fa7958','#fff2ca'][i%3]}" d="M0 0C-150 -107 29 -162 0 0Z"/>`).join('')}<circle r="25" fill="#dfff52"/></g>`],
  ['#ff7147','<g transform="translate(300 143) rotate(-8) skewX(-16)" text-anchor="middle" font-family="Arial,sans-serif" font-weight="1000" letter-spacing="-7" font-size="98"><text y="6" fill="#201331">MAKE</text><text y="82" fill="#fff4e0">WAVES</text></g>'],
  ['#bfa8ff',`<g transform="translate(300 148) rotate(-14)"><path fill="#ff814d" stroke="#fff" stroke-width="14" stroke-linejoin="round" d="${Array.from({length:24},(_,i)=>(i?'L':'M')+Math.round((i%2?87:120)*Math.sin(i*Math.PI/12))+' '+Math.round((i%2?87:120)*Math.cos(i*Math.PI/12))).join('')}Z"/><path d="M-26 -32V-4M26 -32V-4M-42 25Q0 80 42 25" fill="none" stroke="#26162f" stroke-width="16" stroke-linecap="round"/></g>`],
  ['#f8e4de','<rect x="61" y="61" width="478" height="178" fill="#4520c4"/><circle cx="429" cy="150" r="75" fill="#dcff51"/><path d="M328 193L507 74L389 227L521 119" stroke="#fe785a" stroke-width="23" fill="none"/><g font-family="Arial,sans-serif" fill="white" font-weight="900"><text x="97" y="122" font-size="41">POP UP</text><text x="93" y="176" font-size="58">SALE</text><text x="97" y="204" font-size="12" letter-spacing="4">THIS WEEKEND</text></g>'],
  ['#161623',`<g fill="none" transform="translate(300 150) rotate(-25)" stroke-width="7">${Array.from({length:11},(_,i)=>`<ellipse rx="132" ry="${i*9+6}" stroke="${i%2?'#fff1e2':'#faa059'}"/>`).join('')}</g><path fill="#ceff37" d="M370 32L218 162H287L237 270L393 125H317Z"/>`]
 ]
 items.unshift(...[
  ['jersey-pattern','AI Jersey Pattern Generator','Buat motif kain berulang tanpa mockup kaos.','Shirt','jersey pola motif futsal seamless tekstil','Motif jersey balap terinspirasi sayap elang yang menyapu diagonal. Pecah bulu menjadi bidang tajam berlapis dengan aksen garis kecepatan hijau limau, bayangan ungu tua, dan tekstur titik yang memudar di atas biru malam. Bedakan area padat dan area tenang. Sambungkan seluruh tepi. Tanpa teks.','1:1',false],
  ['logo-redraw','AI Logo Redraw','Gambar ulang simbol dan tulisan merek.','Layers','logo ulang brand merek','Monogram M untuk tim bersepeda. Satukan dua puncak gunung dengan siluet kepala elang dari ruang negatif di tengah. Beri kemiringan ke depan dan sudut potong yang konsisten. Hitam solid, terbaca sebagai ikon kecil. Tanpa teks lain.','1:1',true],
  ['vectorizer','AI Vectorizer','Ubah objek menjadi bidang warna dan kurva SVG.','ScanLine','trace vektor kontur','Bunga teratai simetris dengan dua lapisan kelopak ungu dan jingga. Buat urat melengkung, pusat kuning bertekstur, dan celah negatif bersih di antara kelopak. Gunakan bidang tertutup, pisahkan per warna.','1:1',true],
  ['typography','AI Typography Generator','Susun kata menjadi komposisi huruf yang bisa diedit.','Palette','huruf font lettering tipografi','Tulis “MAKE WAVES” dua baris dalam komposisi poster selancar retro. Huruf tebal miring krem dengan bayangan bertingkat biru gelap. Lengkung ombak membingkai kata kedua, buih dan matahari kecil di sudut kanan atas. Latar jingga. Jaga semua huruf terbaca.','3:2',false],
  ['sticker','AI Sticker Generator','Rancang stiker bertepi putih untuk potong bentuk.','Sparkles','stiker die cut cutting','Maskot jeruk mandarin naik skateboard dalam pose melompat. Kacamata hijau dengan kilau putih, sepatu kets merah, pipi bertekstur, dan jejak kecepatan. Gaya kartun vintage, kontur hitam bervariasi dan satu garis potong putih yang menyatukan siluet.','1:1',true],
  ['banner','AI Banner Generator','Tata judul, penawaran dan ilustrasi untuk promosi.','Image','spanduk iklan promo','Banner promosi toko sepatu. Judul besar “POP UP SALE” rata kiri dengan subjudul “Sabtu dan Minggu”. Di kanan, ilustrasikan sepatu lari berlapis lengkap dengan tali, sol bergerigi dan bayangan. Palet ungu, limau, krem. Sisakan ruang aman untuk cetak.','3:1',false],
  ['dtf-design','AI DTF Design Generator','Buat ilustrasi sablon dengan warna solid dan tepi tegas.','Shirt','dtf sablon kaos print apparel','Ilustrasi sablon punggung kaos hitam. Harimau mengaum tampak tiga perempat, telinga menekuk dan taring tegas. Petir limau membelah lingkaran jingga di belakangnya. Garis cukil tebal untuk bulu dan bayangan, pertahankan lubang tinta untuk warna kain. Tanpa teks.','4:5',true]
 ].map(([path,name,sub,ic,keywords,example,ratio,transparent],i)=>{
  const [bg,art]=covers[i]
  return {advance:true,design:true,id:'adv-'+path,path,name,cat:'Generator',sub,tags:'deepseek gpt luna svg png generator '+keywords,ic,badge:'AI · SVG',example,ratio,transparent,
   src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="600" height="300" fill="${bg}"/>${art}</svg>`)}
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
  if(p.design)host.dataset.generator=p.id
  let dispose
  cleanup=()=>{dispose?.();modal.classList.remove('advDialog')}
  modal.classList.add('advDialog')
  import(p.design?'./design.mjs?v=2':'./studio.mjs?v=5').then(({mount})=>{
   if(host.isConnected&&modal.open)dispose=mount(host,p,googleUser?.role==='admin',!!googleUser)
  }).catch(()=>{host.textContent='Pratinjau belum termuat. Periksa koneksi dan buka kembali.'})
 }
 return {items,groups,tile,open}
})()
