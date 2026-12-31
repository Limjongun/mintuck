const $=s=>document.querySelector(s)
const esc=v=>String(v).replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]))
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+icons[n]+'</svg>'
document.querySelectorAll('[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i))
const catalog=combine([
['pdf','Gabung PDF','Dokumen','FileStack',0,0,'Satukan beberapa PDF','Gabungkan dokumen sesuai urutan yang kamu pilih. File dengan kata sandi perlu dibuka dahulu.','merge file satukan berkas'],
['photo','Kompres foto','Foto & desain','Image',0,1,'Perkecil ukuran foto','Ubah kualitas dan lebar foto untuk memperkecil ukuran file JPG. Latar transparan akan menjadi putih.','foto jpg png konversi resize ukuran gambar'],
['jersey','Desain jersey','Foto & desain','Shirt',3000,2,'40 pemain · SVG dalam ZIP','Buat jersey bernama dan bernomor dari CSV atau daftar ketik. Sekali ekspor untuk satu tim berisi maksimal 40 pemain.','kaos nomor olahraga cetak sepak bola'],
['csv','CSV ke Excel','Data','FileSpreadsheet',0,3,'Ubah tabel jadi XLSX','Konversi CSV ke satu lembar Excel. Sel disimpan sebagai teks untuk mempertahankan angka nol di depan.','spreadsheet xlsx tabel'],
['timer','Timer fokus','Produktivitas','Timer',0,4,'Atur waktu kerja','Atur sesi fokus hingga 180 menit. Timer aktif selama ruang ini terbuka.','pomodoro waktu belajar'],
['match','Memori warna','Game','Gamepad2',0,5,'Temukan 8 pasangan','Cocokkan pasangan ikon dengan jumlah langkah paling sedikit.','main game ingatan'],
['split','Pisah PDF','Dokumen','Scissors',0,0,'Ambil halaman tertentu','Pilih halaman individual atau rentang untuk membuat PDF baru.','ekstrak halaman'],
['pattern','Cek motif','Foto & desain','Grid2X2',1000,1,'Pratinjau pola 3 × 3','Lihat apakah sambungan pola sudah rapi. Ekspor pratinjau 3 × 3 sebagai PNG hingga 3000 piksel.','repeat pattern batik tile desain'],
['price','Bandingkan harga','Data','ChartNoAxesCombined',1000,3,'Selisih dua daftar CSV','Cocokkan harga lama dan baru berdasarkan SKU lalu unduh CSV selisih.','harga jual beli toko'],
['count','Hitung kata','Produktivitas','ScanText',0,null,'Kata dan karakter','Hitung kata, karakter dan waktu baca dari teks yang ditempel.','teks paragraf naskah'],
['palette','Palet warna','Aset digital','Palette',0,null,'5 warna · SVG','Pilih palet warna untuk desain. Salin kode HEX atau unduh swatch SVG.','warna color aset'],
['zipper','Buat ZIP','Produktivitas','FileArchive',0,null,'Kemas beberapa berkas','Satukan dokumen atau gambar dalam sebuah arsip ZIP.','arsip folder file kompres'],
['budget','Bagi tagihan','Data','Calculator',0,null,'Hitung patungan','Bagi total tagihan secara merata, termasuk biaya layanan.','split bill uang tagihan makan']
].map(([id,name,cat,ic,price,img,sub,desc,tags])=>({id,name,cat,ic,price,img,sub,desc,tags})))
const pack={id:'pack',name:'Paket Hemat',price:5000,img:null,ic:'Package',sub:'10 ekspor · 30 hari',desc:'Dapatkan 10 kali ekspor untuk Cek motif dan Bandingkan harga selama 30 hari. Tanpa perpanjangan otomatis. Ekspor jersey dibeli terpisah.'}
const get=id=>id==='pack'?pack:listings.get(id)||catalog.find(p=>p.id===id)||MiniAI.items.find(p=>p.id===id)||Advance.items.find(p=>p.id===id)||digitalProducts.find(p=>p.id===id)||lookupSlot(id)
const money=n=>n?'Rp'+n.toLocaleString('id-ID'):'Gratis'
let googleUser=null
function localKey(key){return googleUser?key+'-'+googleUser.id:key}
const read=()=>{try{return JSON.parse(localStorage.getItem(localKey('mt-v1')))||{}}catch{return {}}}
function loadState(data=read()){
 const ids=a=>Array.isArray(a)?[...new Set(a.filter(id=>typeof id==='string'&&id.length<=120))]:[]
 const orders=Array.isArray(data.orders)?data.orders.filter(o=>o&&Number.isFinite(o.at)&&Array.isArray(o.ids)).map(o=>({at:o.at,ids:ids(o.ids)})):[]
 return {saved:ids(data.saved),bag:ids(data.bag),recent:ids(data.recent),orders,expires:Number(data.expires)||0,left:Number(data.left)||0}
}
let state=loadState()
function save(){try{localStorage.setItem(localKey('mt-v1'),JSON.stringify(state))}catch{}}
function entitled(p){return p.slot?state.orders.some(o=>o.ids.includes(p.id)):p.id==='pack'?state.expires>Date.now()&&state.left>0:state.orders.some(o=>o.ids.includes(p.id)&&o.at>Date.now()-86400000)}
const usePack=p=>!p.live&&!p.slot&&p.price===1000&&entitled(pack)
let offset=0,category='Semua',cleanup=()=>{},toastTimer
const modal=$('#modal'),toast=$('#toast')
function notify(msg){(modal.open?modal:document.body).append(toast);toast.hidden=false;toast.textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,2400)}
function button(text,action,variant='',extra=''){return '<button class="action '+variant+'" data-action="'+action+'" '+extra+'>'+text+'</button>'}
function round(ic,action,title,cl=''){return '<button class="round '+cl+'" aria-label="'+title+'" title="'+title+'" data-action="'+action+'">'+icon(ic)+'</button>'}
function show(title,content,back='',close='close'){
 modal.classList.remove('studio','slot-preview')
 cleanup();cleanup=()=>{}
 modal.innerHTML='<div class="top flex">'+(back?round('ChevronLeft',back,'Kembali'):'')+'<h2 id="title">'+esc(title)+'</h2>'+round('X',close,'Tutup')+'</div><div class="content">'+content+'</div>'
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
modal.addEventListener('close',()=>{if(modal.open)return;pending=null;cleanup();cleanup=()=>{};modal.replaceChildren();render()})
modal.onclick=e=>{if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}}
const toolCategories=['Semua','Gratis',...shelves,'Game']
const productCategories=['Semua',printCategory,...digitalGroups.map(([name])=>name)]
let digital=false, browsing=false, aiMode=false, advanceMode=false
const segmentSlug=()=>advanceMode?'advance-ai':aiMode?'ai-tools':digital?'produk-digital':'tools'
const sections=()=>advanceMode?Advance.groups:aiMode?MiniAI.groups:digital?productCategories:toolCategories
const inventory=()=>advanceMode?Advance.items:aiMode?MiniAI.items:digital?digitalProducts:catalog
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-')
function catalogLink(c){
 return '#'+segmentSlug()+(c==='Semua'?'':'/'+slug(c))
}
const printSelect=$('#printSection')
printSelect.innerHTML=['Semua jenis',...printSections].map((label,i)=>'<option value="'+(i?slug(label):'')+'">'+label+'</option>').join('')
printSelect.onchange=()=>changeCategory(printCategory,printSelect.value)
$('[data-segment="produk-digital"] b').textContent=digitalProducts.length
const secondNav=$('nav.segments').cloneNode(true)
secondNav.setAttribute('aria-label','Pilih katalog')
$('#catalogSegments').append(secondNav)
function openReader(){
 show('MD Reader','<div id="mdHost">Menyiapkan pembaca…</div>')
 const host=$('#mdHost')
 let dispose
 cleanup=()=>{dispose?.();modal.classList.remove('mdDialog')}
 modal.classList.add('mdDialog')
 import('./reader/reader.mjs').then(({mount})=>{
  if(host.isConnected&&modal.open)dispose=mount(host)
 }).catch(()=>{host.textContent='Pembaca gagal dimuat. Periksa jaringan dan coba lagi.'})
}
function openArt(p){
 show(p.name,'<div id="artStudio">Menyiapkan studio…</div>')
 const host=$('#artStudio')
 modal.classList.add('artDialog')
 let stop
 cleanup=()=>{stop?.();modal.classList.remove('artDialog')}
 const editor=import('./art/studio.mjs?v=2')
 editor.then(({mount})=>{
  if(host.isConnected&&modal.open)stop=mount(host,p)
 }).catch(e=>{host.textContent='Gagal memuat studio. Buka kembali alat ini.';console.error(e)})
}
function openDocuments(p){
 show(p.name,'<div id="docStudio" aria-live="polite">Menyiapkan alat…</div>')
 const root=$('#docStudio');root.dataset.tool=p.path
 modal.classList.add('docDialog')
 let dispose
 cleanup=()=>{modal.classList.remove('docDialog');dispose?.()}
 import('./docs/studio.mjs').then(({mount})=>{
   if(root.isConnected&&modal.open)dispose=mount(root,p)
 }).catch(()=>{root.textContent='Alat gagal dimuat. Periksa jaringan dan buka kembali.'})
}
function routeCatalog(){
 const [route,sub,kind]=location.hash.slice(1).split('/')
 if(!['','home','catalog','tools','produk-digital','ai-tools','advance-ai'].includes(route)&&$('#grid').children.length)return
 if(modal.open)modal.close()
 aiMode=route==='ai-tools'
 advanceMode=route==='advance-ai'
 browsing=advanceMode||aiMode||route==='tools'||route==='produk-digital'
 digital=route==='produk-digital'
 category=sections().find(c=>slug(c)===sub)||'Semua'
 shelf=digital&&kind?digitalProducts.find(p=>shelfPath(p)===location.hash)||null:null
 printSelect.hidden=!!shelf||category!==printCategory
 printSelect.value=!printSelect.hidden&&printSections.some(c=>slug(c)===kind)?kind:''
 shown=history.state?.shown||(advanceMode?Advance.items.length:12)
 $('#shop').classList.toggle('browse',browsing)
 $('#shop').classList.toggle('digital',digital)
 $('#shop').classList.toggle('ai-mode',aiMode)
 $('#aiBar').hidden=!aiMode
 $('#shop').classList.toggle('advance-mode',advanceMode)
 $('#advanceBar').hidden=!advanceMode
 $('aside a[title="Katalog"]').href='#'+segmentSlug()
 document.querySelectorAll('[data-segment]').forEach(a=>{
  if(a.dataset.segment===segmentSlug())a.setAttribute('aria-current','page')
  else a.removeAttribute('aria-current')
 })
 $('.search span').textContent=advanceMode?'Cari Advance AI...':aiMode?'Cari AI Tools...':digital?'Cari produk...':'Cari tools...'
 $('.search').setAttribute('aria-label',advanceMode?'Cari Advance AI':aiMode?'Cari AI Tools':digital?'Cari produk digital':'Cari tools')
 $('#catalogTitle').innerHTML=!browsing?'Jelajahi katalog':advanceMode?'Advance <span>AI</span>':aiMode?'AI <span>Tools</span>':digital?'Produk <span>digital</span>':'Tools <span>browser</span>'
 $('#catalogIntro').textContent=!browsing?'':advanceMode?'7 generator vektor DeepSeek atau GPT-6 Luna dan 8 alat untuk foto, cetak, dan produk.':aiMode?MiniAI.items.length+' alat gratis untuk foto, TTD, OCR, audio, dan desain.':digital?digitalProducts.length+' jenis produk dalam '+(productCategories.length-1)+' kategori. Pilih jenis untuk melihat kartu produk.':'134 alat dalam 10 kategori dan satu game. Jalankan langsung di browser.'
 shelfHeader(shelf)
 $('#bundle').hidden=digital||aiMode||advanceMode
 render()
 updateRail()
 if(advanceMode&&kind){
  const item=Advance.items.find(p=>p.cat===category&&p.path===kind)
  if(item){history.replaceState(history.state,'',catalogLink(category));detail(item)}
 }
 if(route==='tools'&&kind){
  const tool=catalog.find(p=>p.path===kind&&p.cat===category)
  if(tool){history.replaceState(history.state,'','#tools/'+sub);act('run:'+tool.id)}
 }
 if(aiMode&&sub==='privasi'&&['sensor','hide'].includes(kind)){
  history.replaceState(history.state,'','#ai-tools/privasi')
  act('run:ai-'+kind)
 }
 if(aiMode&&sub==='studio'&&kind){
  const item=MiniAI.items.find(p=>p.artTool&&p.path===kind)
  if(item){history.replaceState(history.state,'','#ai-tools/studio');act('run:'+item.id)}
 }
 if(aiMode&&sub==='ttd'&&['buat','massal'].includes(kind)){
  history.replaceState(history.state,'','#ai-tools/ttd')
  act(kind==='massal'?'run:ai-ttd-massal':'run:ai-ttd')
 }
}
function updateRail(){
 const down=browsing||$('#catalog').getBoundingClientRect().top<innerHeight/2
 document.querySelectorAll('aside a').forEach((a,i)=>a.classList.toggle('active',+down===i))
}
function changeCategory(c,kind=''){
 const href=catalogLink(c)+(kind?'/'+kind:'')
 if(modal.open)modal.close()
 if(location.hash!==href)history.pushState(null,'',href)
 routeCatalog()
 document.title=(advanceMode?'Advance AI':aiMode?'AI Tools':digital?'Produk Digital':'Tools')+' — MintTuck'
 window.scrollTo({top:0,behavior:'instant'})
 $('#filters .on')?.focus({preventScroll:true})
}
function categoryList(){
 show(advanceMode?'Kategori Advance AI':aiMode?'Kategori AI Tools':digital?'Kategori produk digital':'Kategori tools','<div class="list">'+sections().map(c=>'<div class="item"><button data-action="select:'+c+'"><strong>'+c+'</strong></button>'+icon(category===c?'Check':'ChevronRight')+'</div>').join('')+'</div>')
}
function productTile(p){
 const saved=state.saved.includes(p.id)
 return '<article class="tile product"><button data-action="open:'+p.id+'">'+productCover(p)+
 '<span class="product-kind">'+(p.section||p.cat) +'</span><strong>'+p.name+'</strong><small>'+(realCount(p)+(forShelf(p).length?' produk':' kartu demo')+(printSamples[p.number]?' · SVG gratis':''))+'</small><span class="go">'+icon('ArrowUpRight')+'</span></button>'+
 '<button class="smallbtn '+(saved?'saved':'')+'" aria-label="'+(saved?'Hapus dari koleksi ':'Simpan ')+p.name+'" aria-pressed="'+saved+'" data-action="save:'+p.id+'">'+icon('Bookmark')+'</button></article>'
}

function tile(p,art){
 const saved=state.saved.includes(p.id)
 return '<article class="tile"><button data-action="open:'+p.id+'">'+(art?'<img src="'+p.img+'.webp" alt="">':'<span class="square">'+icon(p.ic)+'</span>')+'<strong>'+p.name+'</strong>'+(art?'':'<small>'+p.sub+'</small>')+'<span class="price">'+(entitled(p)?'Pakai lagi':money(p.price))+'</span><span class="go">'+icon('ArrowUpRight')+'</span></button><button class="smallbtn '+(saved?'saved':'')+'" aria-label="'+(saved?'Hapus dari koleksi ':'Simpan ')+p.name+'" aria-pressed="'+saved+'" data-action="save:'+p.id+'">'+icon('Bookmark')+'</button></article>'
}
function render(){
 $('#count').hidden=!state.bag.length;$('#count').textContent=state.bag.length
 if(shelf){renderSlots(shelf);return}
 $('#featured').innerHTML=Array.from({length:4},(_,i)=>tile(catalog[(offset+i)%6],true)).join('')
 $('#filters').innerHTML=sections().map(c=>'<button class="'+(category===c?'on':'')+'" aria-pressed="'+(c===category)+'" data-action="filter:'+c+'">'+(c===printCategory?icon('Shirt'):'')+c+'</button>').join('')
 const matches=inventory().filter(p=>category==='Semua'||(category===p.cat&&(!printSelect.value||slug(p.section)===printSelect.value))||(category==='Gratis'&&!p.price)).sort((a,b)=>(a.num||999)-(b.num||999))
 if([shelves[0],shelves[1],shelves[5]].includes(category))matches.sort((a,b)=>Number(!!b.path)-Number(!!a.path))
 $('#grid').innerHTML=matches.slice(0,shown).map(p=>advanceMode?Advance.tile(p):aiMode?MiniAI.tile(p):digital?productTile(p):tile(p,false)).join('')||'<p>Belum ada produk di kategori ini.</p>'
 $('#more').hidden=matches.length<=shown
 const total=category==='Semua'&&!digital&&!aiMode&&!advanceMode?'134 alat + 1 game':matches.length+(digital?' jenis produk':category==='Game'?' game':category==='Gratis'?' pilihan':' alat')
 $('#tally').textContent=(category===printCategory?'':category+' · ')+total
 if(!$('#more').hidden)$('#more').textContent='Tampilkan '+Math.min(12,matches.length-shown)+' lagi'
}
$('#quick').innerHTML=['photo','pdf','csv','timer'].map(get).map(p=>'<button data-action="run:'+p.id+'">'+icon(p.ic)+'<span><strong>'+p.name+'</strong><small>'+p.sub+'</small></span></button>').join('')
routeCatalog()
window.addEventListener('hashchange',()=>{
 routeCatalog()
 if(browsing&&/^#(tools|produk-digital|ai-tools|advance-ai)(\/|$)/.test(location.hash))window.scrollTo({top:history.state?.position||0,behavior:'instant'})
})
document.addEventListener('click',e=>{
 const link=e.target.closest('a[href]')
 if(link&&link.hash===location.hash&&['#tools','#produk-digital','#ai-tools','#advance-ai'].includes(link.hash))window.scrollTo({top:0,behavior:'smooth'})
})
function list(products,remove='',empty='Belum ada produk di sini.'){
 return products.length?'<div class="list">'+products.map(p=>'<div class="item"><button data-action="open:'+p.id+'"><span class="square">'+icon(p.ic)+'</span><span><b>'+p.name+'</b><small>'+p.sub+'</small></span></button><strong>'+(p.advance?'Studio':p.digital?icon('ChevronRight'):money(p.price))+'</strong>'+(remove?round('Trash2',remove+':'+p.id,'Hapus '+p.name):'')+'</div>').join('')+'</div>':'<div class="empty">'+empty+'</div>'
}
function detail(p){
 if(!p)return notify('Produk tidak tersedia.')
 if(p.advance)return Advance.open(p)
 if(p.ai||p.path&&p.num>=121)return act('run:'+p.id)
 if(p.live)return shopDetail(p)
 if(p.slot)return slotDetail(p)
 if(p.digital)return openShelf(p)
 const owned=entitled(p),bundle=p.id==='pack',saved=state.saved.includes(p.id)
 show(p.name,'<div class="art">'+(p.img!=null?'<img src="'+p.img+'.webp" alt="">':icon(p.ic))+'</div><div class="flex"><h3>'+p.sub+'</h3>'+round('Bookmark','save:'+p.id,'Simpan ke koleksi',saved?'saved':'')+'</div><p>'+p.desc+'</p><div class="flex"><b class="total">'+(owned?'Aktif':money(p.price))+'</b><span class="note">'+(p.price?'Simulasi · Tanpa tagihan':'Diproses di browser')+'</span></div>'+
 (bundle?(owned?'<div class="box">Tersisa '+state.left+' ekspor sampai '+new Date(state.expires).toLocaleDateString('id-ID')+'</div>'+button('Pilih alat','eligible'):button('Tinjau paket','checkout:pack','green')):button(!p.price?'Pakai sekarang':owned?'Gunakan lagi':usePack(p)?'Buka alat · Paket aktif':'Coba pratinjau','run:'+p.id,'green'))+
 (p.price&&!owned&&!usePack(p)?button(icon('ShoppingBag')+(state.bag.includes(p.id)?'Buka keranjang':'Tambah ke keranjang'),'add:'+p.id,'alt'):''))
}
function search(){
 show(advanceMode?'Cari Advance AI':aiMode?'Cari AI Tools':digital?'Cari produk digital':'Cari tools','<input id="query" type="search" placeholder="'+(advanceMode?'Cari jersey, logo, DTF, upscale...':aiMode?'Cari TTD, OCR, subtitle...':digital?'Cari kaos, banner, CV...':'Cari PDF, jersey, Excel...')+'" aria-label="Pencarian" autocomplete="off"><div id="hits"></div>')
 const q=$('#query'),hits=$('#hits')
 q.oninput=()=>{const normalize=s=>s.toLowerCase().replace(/['’.-]/g,'').replace(/\bdesign\b/g,'desain').replace(/\bkaus\b/g,'kaos').replace(/&/g,' dan ')
 const code=q.value.trim().toUpperCase()
 const item=digital&&lookupSlot(code)
 if(item){hits.innerHTML=list([item]);return}
 const tokens=normalize(q.value.trim()).split(/\s+/)
 const found=(advanceMode?Advance.items:aiMode?MiniAI.items:digital?[...listings.values(),...digitalProducts]:[...catalog,MiniAI.signature,MiniAI.batch,pack]).filter(p=>{
  const terms=normalize([p.name,p.tags,p.cat,p.sub,p.advance?'studio':p.digital?'':money(p.price)].join(' '))
  return tokens.every(t=>terms.includes(t))
 })
 found.sort((a,b)=>Number(b.name.toLowerCase().includes(q.value.toLowerCase()))-Number(a.name.toLowerCase().includes(q.value.toLowerCase())))
 if(digital&&/^d?0*\d+$/i.test(q.value.trim())){
  const n=Number(q.value.trim().replace(/^d/i,''))
  found.sort((a,b)=>Number(b.number===n)-Number(a.number===n))
 }
 hits.innerHTML=list(found,'',advanceMode?'Coba cari “DTF” atau “foto”.':aiMode?'Tidak ada hasil. Coba “latar” atau “wajah”.':digital?'Tidak ada hasil. Coba “template” atau “planner”.':'Tidak ada hasil. Coba “foto” atau “PDF”.')}
 q.onkeydown=e=>{if(e.key==='Enter')hits.querySelector('button')?.click()};q.oninput();q.focus()
}
function bag(){
 if(!catalogReady&&state.bag.some(id=>id.startsWith('real-'))){
  show('Keranjang','<p role="status">Memeriksa katalog…</p>')
  const target=modal.querySelector('[role=status]')
  refreshCatalog().then(()=>{
   if(target.isConnected&&modal.open)bag()
  }).catch(()=>{
   if(target.isConnected&&modal.open)show('Keranjang','<p>Katalog belum dapat dimuat. Keranjangmu tetap tersimpan.</p>'+button('Coba lagi','bag','green'))
  })
  return
 }
 state.bag=state.bag.filter(id=>get(id)&&!entitled(get(id))&&!usePack(get(id)));save();render()
 const ps=state.bag.map(get)
 const real=ps.filter(p=>p.live),demo=ps.filter(p=>!p.live)
 if(real.length&&demo.length)return show('Keranjang','<h3>Produk digital</h3>'+list(real,'remove')+button('Tinjau produk · '+money(real.reduce((a,p)=>a+p.price,0)),'checkout:real','green')+'<h3>Simulasi terpisah</h3>'+list(demo,'remove')+button('Tinjau simulasi','checkout:demo','alt'))
 show('Keranjang',list(ps,'remove','Keranjangmu masih kosong.')+(ps.length?'<div class="flex total"><span>Total</span>'+money(ps.reduce((a,p)=>a+p.price,0))+'</div>'+button('Tinjau pesanan','checkout:bag','green'):button('Jelajahi katalog','catalog')))
}
let pending=null
function checkout(ids,after=null,direct=false){
 const ps=ids.map(get)
 if(ps.some(p=>!p))return bag()
 const sum=ps.reduce((a,p)=>a+p.price,0)
 if(ps.length&&ps.every(p=>p.live))return shopReview(ps,direct)
 if(ps.some(p=>p.live))return bag()
 if(!ps.length||ps.some(p=>p.slot&&entitled(p)))return bag()
 const notes=[
  ps.some(p=>p.slot)?'Kartu demo tidak berisi file dan tidak dikirim.':'',
  ps.some(p=>!p.slot&&p.id!=='pack')?'Ekspor ulang alat tersedia selama 24 jam. Pilih kembali file dari perangkat.':'',
  ids.includes('pack')?'Paket berlaku 30 hari untuk 10 ekspor standar.':''
 ].filter(Boolean).join(' ')
 pending={ids,after}
 show('Tinjau pesanan','<div class="box"><strong>Simulasi pembayaran</strong><p>Tidak ada uang yang ditarik. Akses demo tersimpan di browser ini.</p></div>'+ps.map(p=>'<div class="flex"><b>'+p.name+'</b>'+money(p.price)+'</div>').join('')+'<div class="flex"><span>Biaya tambahan</span>Rp0</div><div class="flex total"><span>Total</span>'+money(sum)+'</div><p class="note">'+notes+'</p>'+button('Simulasikan bayar '+money(sum),'pay','green'),after?'resume':direct&&ps[0].slot?'open:'+ids[0]:'bag')
}
function pay(){
 if(!pending?.ids)return
 const {ids,after}=pending;pending=null
 if(ids.includes('pack')){state.left=10;state.expires=Date.now()+30*86400000}
 state.orders.unshift({at:Date.now(),ids});state.bag=state.bag.filter(id=>!ids.includes(id));save();render()
 if(after){after(true);return}
 show('Simulasi berhasil','<p>Pesanan simulasi tersimpan di Koleksi pada perangkat ini. Tidak ada tagihan.'+(ids.some(id=>get(id).slot)?' Kartu demo tidak menyertakan file.':'')+'</p>'+list(ids.map(get))+button('Buka koleksi','saved','green'))
}
function collection(){
 const owned=[pack,...catalog].filter(entitled)
 const purchased=[...new Set(state.orders.flatMap(o=>o.ids))].map(get).filter(p=>p?.slot)
 show('Koleksi','<a class="action green" href="/dashboard/">Produk & unduhan saya</a>'+(owned.length?'<h3>Akses aktif</h3>'+list(owned):'')+(purchased.length?'<h3>Simulasi produk digital</h3>'+list(purchased):'')+'<h3>Disimpan</h3>'+list(state.saved.map(get).filter(Boolean),'unsave','Ketuk ikon penanda di produk untuk menyimpannya.')+button('Jelajahi katalog','catalog','alt'))
}
function account(){
 const links=googleUser?'<div class="account-row"><a class="action green" href="/dashboard/">Koleksi & pesanan</a><a class="action" href="/dashboard/#credit">Kredit & transaksi</a>'+(googleUser.role==='admin'?'<a class="action" href="/admin/">Kelola toko</a>':'')+'</div>':''
 show(googleUser?'Akun Google':'Akun demo',links+'<div class="flex"><div style="overflow-wrap:anywhere"><strong>'+esc(googleUser?.name||demoName())+'</strong>'+(googleUser?'<br><small>'+esc(googleUser.email)+'</small>':'')+'</div><button class="textlink" data-auth="logout">Keluar</button></div><p>Bookmark dan riwayat simulasi tersimpan di browser. Pesanan asli dan kredit terhubung ke akun Google. File kerja tetap di perangkat.</p>'+button('Koleksi saya','saved','alt')+button('Terakhir dipakai','recent','alt')+button('Paket Hemat'+(entitled(pack)?' · '+state.left+' tersisa':''),'pack','alt')+'<h3>Riwayat simulasi</h3>'+(state.orders.length?state.orders.map(o=>'<div class="box"><b>'+o.ids.map(id=>get(id)?.name||'Tidak tersedia').join(', ')+'</b><span class="note">'+new Date(o.at).toLocaleString('id-ID')+' · '+money(o.ids.reduce((s,id)=>s+(get(id)?.price||0),0))+'</span></div>').join(''):'<p>Belum ada transaksi simulasi.</p>'))
}
function act(action){
 const [k,id]=action.split(':'),p=get(id)
 switch(k){
 case 'close':modal.close();break
 case 'prev':case 'next':offset=(offset+(k==='prev'?5:1))%6;render();break
 case 'categories':categoryList();break
 case 'more':shown+=12;render();break
 case 'select':case 'catalog':case 'filter':changeCategory(id||'Semua');break
 case 'saved':collection();break
 case 'save':case 'unsave':{
 if(p?.live&&googleUser)return markFavorite(p,k)
 const was=state.saved.includes(id);state.saved=was?state.saved.filter(i=>i!==id):[id,...state.saved];save();render()
 if(k==='unsave')collection();else if(modal.open)detail(p)
 notify(was?'Dihapus dari koleksi':'Disimpan di koleksi');break}
 case 'search':search();break
 case 'account':if(googleUser||demoActive())account();else location.hash='login';break
 case 'help':show('Bantuan','<h3>Apa yang ada di Produk Digital?</h3><p>Jelajahi jenis produk, lihat contoh isi, dan simpan ke koleksi. Pilih jenis produk untuk melihat kartu demo dan mencoba keranjang. Contoh SVG gratis tersedia terpisah di bagian atas daftar tertentu.</p><h3>Bagaimana cara memakai alat?</h3><p>Pilih produk atau gunakan pintasan gratis. Hasilnya dapat langsung diunduh dari ruang kerja.</p><h3>Di mana file saya?</h3><p>Tools dan AI Tools memproses file di browser. Generator Advance AI mengirim deskripsi dan referensi pilihan ke model pilihan melalui OpenCode Go saat admin menekan Buat desain. Delapan alat foto dan cetak memproses gambar di perangkat. Admin bisa memilih untuk mengirim pratinjau kecil dan catatan ke DeepSeek melalui OpenCode Go. Unduh hasil sebelum menutup alat. Riwayat hanya menyimpan nama produk.</p><h3>Apakah saya perlu membayar?</h3><p>Kartu demo dan alat memakai simulasi. Bayar produk yang terbit melalui Paymenku atau kredit. Setelah pembayaran terverifikasi, buka Koleksi saya untuk mengunduh file.</p>'+button('Cari produk','search'));break
 case 'recent':show('Terakhir dipakai',list(state.recent.map(get).filter(Boolean),'','Buka alat untuk mulai membuat riwayat.')+(state.recent.length?button('Hapus riwayat alat','clear','alt'):button('Cari produk','search')));break
 case 'clear':state.recent=[];save();act('recent');break
 case 'pack':detail(pack);break
 case 'eligible':show('Alat dalam paket',list(catalog.filter(usePack)));break
 case 'open':detail(p);break
 case 'add':if(!entitled(p)&&!state.bag.includes(id))state.bag.push(id);save();bag();break
 case 'remove':state.bag=state.bag.filter(i=>i!==id);save();bag();break
 case 'bag':bag();break
 case 'order':submitOrder();break
 case 'checkout':if(['real','demo'].includes(id)){checkout(state.bag.filter(i=>!!get(i)?.live===(id==='real')));break}checkout(id==='bag'?[...state.bag]:[id],null,id!=='bag');break
 case 'pay':pay();break
 case 'resume':pending?.after?.(false);pending=null;break
 case 'models':MiniAI.open();break
 case 'run':if(p?.advance)return Advance.open(p);state.recent=[id,...state.recent.filter(i=>i!==id)].slice(0,15);save();if(p.artTool)openArt(p);else if(p.ai)MiniAI.open(p);else if(p.id==='mt128')openReader();else if(p.path&&p.num>=121)openDocuments(p);else if(p.num&&Studio.has(p.num))Studio.open(p);else run(p);break
 }}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(b)act(b.dataset.action)})
document.addEventListener('keydown',e=>{if(!modal.open&&e.key==='/'){e.preventDefault();search()}})
window.addEventListener('scroll',updateRail,{passive:true})
