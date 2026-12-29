// Slots are built only for the open shelf or an individual saved ID.
// Neither a simulated order nor a bookmark grants a production entitlement.
let shelf=null
const shelfSize=p=>[40,55,56,57].includes(p.number)?50:20
const slotCode=(p,n)=>'D'+String(p.number).padStart(2,'0')+'-'+String(n).padStart(2,'0')
const shelfPath=p=>{
 const segment=slug(p.name)
 return '#produk-digital/'+slug(p.cat)+'/'+segment+(printSections.some(s=>slug(s)===segment)?'-d'+p.number:'')
}
function makeSlot(parent,n){
 if(!parent||!Number.isInteger(n)||n<1||n>shelfSize(parent))return
 const code=slotCode(parent,n)
 return {id:code,slot:true,parent,n,name:parent.name+' '+String(n).padStart(2,'0'),ic:parent.ic,
   sub:code+' · Simulasi',price:3000}
}
function lookupSlot(id){
 const m=/^D(\d{2,3})-(\d{2})$/.exec(id)
 if(!m)return
 const item=makeSlot(digitalProducts.find(p=>p.number===Number(m[1])),Number(m[2]))
 return item?.id===id?item:null
}
function openShelf(parent){
 if(modal.open)modal.close()
 if(location.hash!==shelfPath(parent)){
  history.replaceState({...history.state,shown,position:scrollY},'',location.href)
  location.hash=shelfPath(parent)
 }else window.scrollTo({top:0,behavior:'instant'})
}
function shelfHeader(parent){
 const crumbs=$('#crumbs'),sample=$('#sampleLink')
 crumbs.hidden=!parent
 sample.hidden=!parent||!printSamples[parent.number]
 $('#filters').hidden=!!parent
 $('#shop').classList.toggle('shelf-open',!!parent)
 if(!parent)return
 crumbs.innerHTML='<a href="#produk-digital">'+icon('ChevronLeft')+'Produk Digital</a>'+icon('ChevronRight')+
   '<a href="'+catalogLink(parent.cat)+'">'+parent.cat+'</a>'
 $('#catalogTitle').textContent=parent.name
 $('#catalogIntro').textContent='Kartu demo tanpa file produk. Coba pratinjau, keranjang, dan pembayaran simulasi.'
 if(!sample.hidden){
  const [file,note]=printSamples[parent.number]
  sample.href='print/'+file+'.svg'
  sample.download='minttuck-'+file+'.svg'
  sample.title=note
 }
}
function renderSlots(parent){
 const items=forShelf(parent)
 if(items.length){
  $('#catalogIntro').textContent='Koleksi digital · Akses melalui Google Drive'
  $('#tally').textContent=items.length+' produk'
  $('#grid').innerHTML=items.slice(0,shown).map(listingCard).join('')
  $('#more').hidden=shown>=items.length
  if(shown<items.length)$('#more').textContent='Tampilkan '+Math.min(12,items.length-shown)+' lagi'
  return
 }
 const count=shelfSize(parent)
 $('#tally').textContent=count+' kartu · '+parent.format
 $('#grid').innerHTML=Array.from({length:Math.min(shown,count)},(_,i)=>slotTile(makeSlot(parent,i+1))).join('')
 $('#more').hidden=shown>=count
 if(shown<count)$('#more').textContent='Tampilkan '+Math.min(count-shown,12)+' lagi'
}
// Empty mockups use the same geometry in the catalog and the enlarged view.
const slotColors=[
 ['#e5e1f9','#fafaff','#dfdfeb','#bebed2'],['#d2e6f3','#303447','#212637','#101628'],
 ['#f7e1d3','#fdf1de','#ecdbc6','#c7b49d'],['#dae9e0','#819c90','#668378','#48665a'],
 ['#e6dff8','#6957b1','#544496','#3d3178'],['#f6e1e8','#fff8fb','#ecd5df','#c8b0bc']
]
function blankArt(p){
 const type=p.parent
 const [wash,fabric,shade,edge]=slotColors[(p.n-1)%slotColors.length]
 const sports=type.style==='jersey'
 const paper=(x,y,w,h,fill='white',r=3)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>'
 let art
 if(type.style==='tee'||sports){
  art='<path d="M130 28Q160 16 190 28L235 44 274 109 230 134 216 110 220 215Q160 222 100 215L104 110 90 134 46 109 85 44Z" fill="'+fabric+'"/>'+
  '<path d="M85 44Q108 73 104 110L90 134 46 109 77 115 94 89ZM235 44Q212 73 216 110L230 134 274 109 241 115 226 89ZM104 110L119 191 131 183 101 207ZM216 110L203 180 190 164 219 211Z" fill="'+shade+'" opacity=".72"/>'+
  '<path d="M130 28Q160 16 190 28Q160 73 130 28" fill="'+edge+'"/>'+
  '<path d="M134 31Q160 25 186 31L182 41H138Z" fill="'+shade+'"/>'+
  '<path d="M128 27Q160 76 192 27" fill="none" stroke="'+shade+'" stroke-width="8"/>'+
  '<path d="M85 44Q105 71 104 110M235 44Q215 71 216 110M50 102L94 127M270 102L226 127M100 206Q160 213 220 206" fill="none" stroke="'+edge+'" opacity=".6" stroke-width="1.3"/>'+
  (sports?'<path fill="'+shade+'" d="M104 111L134 215H100ZM216 111L186 215H220ZM85 44L128 27 104 110ZM235 44L192 27 216 110Z"/>':'')
 }else if(type.style==='banner'||type.style==='wide'){
  art=paper(24,74,272,94,fabric)+paper(30,80,260,82,shade)+paper(32,82,256,78,fabric)+
   [31,289].map(x=>[81,161].map(y=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="'+edge+'"/>').join('')).join('')
 }else if(['audio','wave'].includes(type.style)){
  art=paper(59,44,150,150,fabric)+'<circle cx="182" cy="119" r="75" fill="#242339"/><circle cx="182" cy="119" r="32" fill="'+shade+'"/><circle cx="182" cy="119" r="6" fill="white"/>'
 }else if(['screen','video','photo','social'].includes(type.style)){
  art=paper(39,41,242,158,'white',10)+paper(47,65,226,126,shade,6)+[56,65,74].map(x=>'<circle cx="'+x+'" cy="54" r="3" fill="'+edge+'"/>').join('')+
    '<g transform="translate(135 103) scale(2)" stroke="'+edge+'" fill="none" stroke-width="1.3">'+icons[type.ic]+'</g>'
 }else{
  art='<g transform="rotate(-12 160 120)">'+paper(84,32,136,179,shade)+'</g><g transform="rotate(5 160 120)">'+paper(95,29,136,179,fabric)+
    '<rect x="104" y="38" width="118" height="161" rx="2" fill="none" stroke="'+edge+'" stroke-dasharray="5 4"/>'+
    '<g transform="translate(143 99) scale(1.7)" stroke="'+edge+'" fill="none" stroke-width="1.3">'+icons[type.ic]+'</g></g>'
 }
 return '<span class="blank-art" style="--wash:'+wash+'"><svg viewBox="0 0 320 240" aria-hidden="true">'+art+'</svg></span>'
}
function slotTile(p){
 const saved=state.saved.includes(p.id)
 const label=entitled(p)?'Simulasi selesai':state.bag.includes(p.id)?'Di keranjang':'Demo'
 return '<article class="tile slot"><button data-action="open:'+p.id+'">'+blankArt(p)+
   '<span class="demo-label">'+label+'</span><strong>'+p.name+'</strong><span class="price">'+money(p.price)+'</span><span class="go">'+icon('ArrowUpRight')+'</span></button>'+
   '<button class="smallbtn '+(saved?'saved':'')+'" aria-pressed="'+saved+'" aria-label="'+(saved?'Hapus dari koleksi ':'Simpan ')+p.name+'" data-action="save:'+p.id+'">'+icon('Bookmark')+'</button></article>'
}
function slotDetail(p){
 const t=p.parent, saved=state.saved.includes(p.id), count=shelfSize(t)
 const near=step=>makeSlot(t,(p.n-1+step+count)%count+1).id
 const actions=entitled(p)?'<p class="slot-done">'+icon('CircleCheck')+'Simulasi pembayaran selesai</p>'+button('Buka koleksi','saved','alt'):
  button('Bayar sekarang','checkout:'+p.id,'green')+
  button(icon('ShoppingBag')+(state.bag.includes(p.id)?'Buka keranjang':'Tambah ke keranjang'),'add:'+p.id,'alt')
 show(p.name,'<div class="viewer">'+blankArt(p)+'<div class="preview-controls">'+round('ChevronLeft','open:'+near(-1),'Produk sebelumnya')+'<span>'+p.n+' / '+count+'</span>'+round('ChevronRight','open:'+near(1),'Produk berikutnya')+'</div></div>'+
  '<div class="slot-info"><div class="flex"><span class="slot-category">'+t.cat+'</span>'+round('Bookmark','save:'+p.id,saved?'Hapus dari koleksi':'Simpan ke koleksi',saved?'saved':'')+'</div>'+
  '<div class="slot-price">'+money(p.price)+'</div><div class="slot-meta"><span>Kode produk</span><b>'+p.id+'</b><span>Format</span><b>'+t.format+'</b></div>'+
  '<p class="slot-warning">Pratinjau kosong. Pembayaran hanya simulasi, tanpa tagihan atau file yang dikirim.</p>'+actions+
  '<button class="slot-return" data-action="open:'+t.id+'">Lihat semua '+t.name.toLowerCase()+icon('ArrowRight')+'</button></div>')
 modal.classList.add('slot-preview')
}

