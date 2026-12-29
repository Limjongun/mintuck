// Public responses contain product metadata only. Orders and delivery are server-side.
const listings=new Map()
const forShelf=p=>p.listings||[]
const publicThumb=p=>p.has_image||p.preview_count?'<img class="shop-photo" loading="lazy" alt="" src="/api/cover/'+p.pid+'?v='+p.revision+(p.has_image?'':'&slide=1')+'">':blankArt({parent:p.parent,n:p.pid})
const realCount=p=>forShelf(p).length||shelfSize(p)
function gallery(p){
 const slides=[...(p.has_image?[0]:[]),...Array.from({length:p.preview_count||0},(_,i)=>i+1)]
 const source=i=>'/api/cover/'+p.pid+'?v='+p.revision+'&slide='+i
 const image=slides.length?'<img class="shop-photo" alt="Pratinjau produk" src="'+source(slides[0])+'">':publicThumb(p)
 const rail=slides.length>1?'<div class="live-rail">'+slides.map((v,i)=>'<button aria-label="Gambar '+(i+1)+'" aria-pressed="'+(i===0)+'"><img src="'+source(v)+'" alt=""></button>').join('')+'</div>':''
 return '<div class="live-gallery"><div class="viewer live-view">'+image+'</div>'+rail+'</div>'
}
let syncKey=0
async function loadFavorites(){
 const check=++syncKey,owner=googleUser?.id
 if(!owner)return
 try{
  const res=await fetch('/api/favorites',{cache:'no-store'})
  const data=await res.json()
  if(!res.ok||check!==syncKey||owner!==googleUser?.id||!data.items)return
  state.saved=[...data.items.map(p=>'real-'+p.id),...state.saved.filter(id=>!String(id).startsWith('real-'))]
  save();render()
 }catch{}
}
const savingFavorites=new Set()
async function markFavorite(p,k){
 if(savingFavorites.has(p.id))return
 const owner=googleUser.id,active=!state.saved.includes(p.id)
 savingFavorites.add(p.id);syncKey++
 try{
  const res=await fetch('/api/favorites',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:p.pid,active})})
  if(owner!==googleUser?.id)return
  if(!res.ok)throw Error()
  state.saved=active?[p.id,...state.saved]:state.saved.filter(id=>id!==p.id)
  save();render()
  if(modal.open&&k==='unsave')collection()
  else if(modal.open&&modal.querySelector('[data-action="save:'+p.id+'"]'))detail(p)
  notify(active?'Ditambahkan ke favorit':'Dihapus dari favorit')
 }catch{notify('Favorit belum tersimpan. Coba lagi.')}finally{savingFavorites.delete(p.id)}
}

function listingCard(p){
 const saved=state.saved.includes(p.id)
 return '<article class="tile slot"><button data-action="open:'+p.id+'">'+publicThumb(p)+'<strong>'+esc(p.name)+'</strong><span class="price">'+money(p.price)+(p.discount?'<span class="sale-off">−'+p.discount+'%</span>':'')+'</span><span class="go">'+icon('ArrowUpRight')+'</span></button>'+
 '<button class="smallbtn '+(saved?'saved':'')+'" aria-label="Simpan '+esc(p.name)+'" aria-pressed="'+saved+'" data-action="save:'+p.id+'">'+icon('Bookmark')+'</button></article>'
}
function shopDetail(p){
 const saved=state.saved.includes(p.id)
 show(p.name,gallery(p)+'<div class="slot-info"><div class="flex"><span class="slot-category">'+esc(p.cat)+'</span>'+
 round('Bookmark','save:'+p.id,saved?'Hapus dari koleksi':'Simpan ke koleksi',saved?'saved':'')+'</div>'+
 '<div class="slot-price">'+money(p.price)+(p.discount?'<s class="sale-was">'+money(p.list_price)+'</s><span class="sale-off">−'+p.discount+'%</span>':'')+'</div><div class="slot-meta"><span>Format</span><b>'+esc(p.format)+'</b><span>Lisensi</span><b>'+esc(p.license)+'</b></div>'+
 (p.keywords?'<div class="live-tags">'+p.keywords.split(',').map(tag=>'<span>'+esc(tag.trim())+'</span>').join('')+'</div>':'')+
 '<p class="live-desc">'+esc(p.description)+'</p><p class="slot-warning">'+(p.price?'Tautan unduhan tersedia di koleksi setelah pesanan disetujui.':'Ambil gratis dengan akun Google untuk mendapatkan tautan unduhan.')+'</p>'+
 (googleUser?button(p.price?'Tinjau pesanan':'Ambil gratis','checkout:'+p.id,'green')+
  button(icon('ShoppingBag')+(state.bag.includes(p.id)?'Buka keranjang':'Tambah ke keranjang'),'add:'+p.id,'alt'):
  '<a class="action green" href="/api/auth/google?next=product&product='+p.pid+'">Masuk dengan Google</a>')+
 '<button class="slot-return" data-action="open:'+p.parent.id+'">Lihat '+esc(p.parent.name)+icon('ArrowRight')+'</button></div>')
 modal.classList.add('slot-preview')
 const rail=modal.querySelectorAll('.live-rail button')
 rail.forEach(btn=>btn.onclick=()=>{
  modal.querySelector('.live-view img').src=btn.querySelector('img').src
  rail.forEach(b=>b.setAttribute('aria-pressed',String(btn===b)))
 })
}
async function shopReview(items,direct){
 if(!googleUser)return show('Masuk dahulu','<a class="action green" href="/api/auth/google">Masuk dengan Google</a>')
 const total=items.reduce((a,p)=>a+p.price,0)
 if(total){
  pending=null
  const owner=googleUser.id
  const rows=items.map(p=>'<div class="flex"><b>'+esc(p.name)+'</b>'+money(p.price)+'</div>').join('')
  show('Tinjau pesanan',rows+'<div class="flex total"><span>Total</span>'+money(total)+'</div><div id="pay-options">Memuat pilihan pembayaran…</div>',direct?'open:'+items[0].id:'bag')
  const el=document.querySelector('#pay-options')
  let d
  try{d=await Billing.api()}catch(e){el.textContent=e.message;return}
  if(!el.isConnected||owner!==googleUser?.id)return
  if(d.mode!=='off')return Billing.checkout(el,d,{amount:total,items:items.map(p=>({id:p.pid,price:p.price,revision:p.revision})),done(){
   if(owner!==googleUser?.id)return
   state.bag=state.bag.filter(id=>!items.some(p=>p.id===id));save();render()
  }})
 }
 pending={items,userId:googleUser.id}
 show('Tinjau pesanan',items.map(p=>'<div class="flex"><b>'+esc(p.name)+'</b>'+money(p.price)+'</div>').join('')+
 '<div class="flex total"><span>Total</span>'+money(total)+'</div><p>'+(total?'Tidak ada pemotongan saldo otomatis. Admin meninjau pesanan berbayar. ':'')+'Tautan unduhan untuk produk yang disetujui tersedia di Koleksi saya.</p>'+
 button(total?'Kirim pesanan':'Ambil gratis','order','green'),direct?'open:'+items[0].id:'bag')
}
async function submitOrder(){
 const order=pending
 if(!order?.items||order.busy||order.userId!==googleUser?.id)return
 order.busy=true
 const btn=$('#modal [data-action="order"]')
 btn.disabled=true;btn.textContent='Memproses…'
 let wait=false,error=''
 for(const item of order.items){
  if(order.userId!==googleUser?.id||pending!==order)break
  try{
   const res=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({product_id:item.pid,price:item.price,revision:item.revision})})
   const result=await res.json()
   if(!res.ok)throw Error(result.error||'Pesanan gagal.')
   if(order.userId!==googleUser?.id)return
   wait ||= result.status==='pending'
   state.bag=state.bag.filter(id=>id!==item.id);save();render()
  }catch(e){error=e.message;break}
 }
 if(pending!==order||order.userId!==googleUser?.id)return
 pending=null
 show(error?'Periksa pesanan':wait?'Pesanan diterima':'Produk tersedia',
 '<p>'+esc(error|| (wait?'Produk berbayar menunggu persetujuan admin. Cek status pesanan di dashboard.':'Tautan unduhan tersedia di koleksi akunmu.'))+'</p>'+
 '<a class="action green" href="/dashboard/'+(wait||error?'#history':'')+'">'+(wait||error?'Lihat pesanan':'Buka koleksi saya')+'</a>')
}
let catalogReady=false,catalogRequest=null
function refreshCatalog(){
 if(!catalogRequest)catalogRequest=syncCatalog().finally(()=>{catalogRequest=null})
 return catalogRequest
}
async function readStore(url){
 for(let attempt=0;attempt<2;attempt++){
  try{
   const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout?.(9000)})
   if(attempt||![502,503,504].includes(res.status))return res
  }catch(e){if(attempt)throw e}
  await new Promise(resolve=>setTimeout(resolve,400))
 }
}
async function syncCatalog(){
 const res=await readStore('/api/catalog')
 if(!res.ok)throw Error('catalog')
 if(!res.headers.get('content-type')?.includes('application/json'))throw Error('catalog')
 const {categories,subcategories,products}=await res.json()
 const groups=new Map(categories.map(c=>[c.id,c.name]))
 const base=new Map(digitalProducts.map(t=>[t.number,t]))
 const types=subcategories.map(s=>{
  const prev=base.get(s.id)
  return {...(prev||{style:'art',cover:'MintTuck',ic:'Package',tags:'D'+s.id}),digital:true,id:'dp'+s.id,number:s.id,
   name:s.name,cat:groups.get(s.category_id),section:s.category_id===1?prev?.section:null,format:s.format,sub:prev?.sub||s.format,listings:[]}
 })
 for(const p of products){
  const parent=types.find(t=>t.number===p.subcategory_id)
  if(!parent)continue
  const live={...p,live:true,id:'real-'+p.id,pid:p.id,parent,ic:parent.ic,cat:parent.cat,sub:p.format+' · '+p.license,keywords:p.tags,tags:[parent.name,p.description,p.tags].join(' ')}
  listings.set(live.id,live)
  parent.listings.push(live)
 }
 productCategories.splice(1,productCategories.length-1,...groups.values())
 digitalProducts.splice(0,digitalProducts.length,...types)
 catalogReady=true
 document.querySelectorAll('[data-segment="produk-digital"] b').forEach(b=>b.textContent=types.length)
 if(!modal.open&&(!page||!location.hash))routeCatalog()
 const id=location.hash.match(/^#item-(\d+)$/)?.[1]
 if(id)await sessionReady
 if(id&&location.hash==='#item-'+id&&listings.has('real-'+id)){
  const p=listings.get('real-'+id)
  history.replaceState(null,'',shelfPath(p.parent));routeCatalog();shopDetail(p)
 }
}
