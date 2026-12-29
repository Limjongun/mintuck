// Public responses contain product metadata only. Orders and delivery are server-side.
const listings=new Map()
const forShelf=p=>p.listings||[]
const publicThumb=p=>p.has_image?'<img class="shop-photo" loading="lazy" alt="" src="/api/cover/'+p.pid+'?v='+p.revision+'">':blankArt({parent:p.parent,n:p.pid})
const realCount=p=>forShelf(p).length||shelfSize(p)
function listingCard(p){
 const saved=state.saved.includes(p.id)
 return '<article class="tile slot"><button data-action="open:'+p.id+'">'+publicThumb(p)+'<strong>'+esc(p.name)+'</strong><span class="price">'+money(p.price)+'</span><span class="go">'+icon('ArrowUpRight')+'</span></button>'+
 '<button class="smallbtn '+(saved?'saved':'')+'" aria-label="Simpan '+esc(p.name)+'" aria-pressed="'+saved+'" data-action="save:'+p.id+'">'+icon('Bookmark')+'</button></article>'
}
function shopDetail(p){
 const saved=state.saved.includes(p.id)
 show(p.name,'<div class="viewer live-view">'+publicThumb(p)+'</div><div class="slot-info"><div class="flex"><span class="slot-category">'+esc(p.cat)+'</span>'+
 round('Bookmark','save:'+p.id,saved?'Hapus dari koleksi':'Simpan ke koleksi',saved?'saved':'')+'</div>'+
 '<div class="slot-price">'+money(p.price)+'</div><div class="slot-meta"><span>Format</span><b>'+esc(p.format)+'</b><span>Lisensi</span><b>'+esc(p.license)+'</b></div>'+
 '<p class="live-desc">'+esc(p.description)+'</p><p class="slot-warning">'+(p.price?'Tautan Google Drive tersedia di koleksi setelah pesanan disetujui.':'Ambil gratis dengan akun Google untuk mendapatkan tautan Drive.')+'</p>'+
 (googleUser?button(p.price?'Tinjau pesanan':'Ambil gratis','checkout:'+p.id,'green')+
  button(icon('ShoppingBag')+(state.bag.includes(p.id)?'Buka keranjang':'Tambah ke keranjang'),'add:'+p.id,'alt'):
  '<a class="action green" href="/api/auth/google?next=product&product='+p.pid+'">Masuk dengan Google</a>')+
 '<button class="slot-return" data-action="open:'+p.parent.id+'">Lihat '+esc(p.parent.name)+icon('ArrowRight')+'</button></div>')
 modal.classList.add('slot-preview')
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
 '<div class="flex total"><span>Total</span>'+money(total)+'</div><p>'+(total?'Tidak ada pemotongan saldo otomatis. Admin meninjau pesanan berbayar. ':'')+'Tautan Google Drive untuk produk yang disetujui tersedia di Koleksi saya.</p>'+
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
 '<p>'+esc(error|| (wait?'Produk berbayar menunggu persetujuan admin. Cek status pesanan di dashboard.':'Tautan Google Drive tersedia di koleksi akunmu.'))+'</p>'+
 '<a class="action green" href="/dashboard/'+(wait||error?'#history':'')+'">'+(wait||error?'Lihat pesanan':'Buka koleksi saya')+'</a>')
}
async function syncCatalog(){
 const res=await fetch('/api/catalog',{cache:'no-store'})
 if(!res.ok)throw Error('catalog')
 if(!res.headers.get('content-type')?.includes('application/json'))return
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
  const live={...p,live:true,id:'real-'+p.id,pid:p.id,parent,ic:parent.ic,cat:parent.cat,sub:p.format+' · '+p.license,tags:parent.name+' '+p.description}
  listings.set(live.id,live)
  parent.listings.push(live)
 }
 productCategories.splice(1,productCategories.length-1,...groups.values())
 digitalProducts.splice(0,digitalProducts.length,...types)
 document.querySelectorAll('[data-segment="produk-digital"] b').forEach(b=>b.textContent=types.length)
 if(!modal.open&&(!page||!location.hash))routeCatalog()
 const id=location.hash.match(/^#item-(\d+)$/)?.[1]
 if(id)await sessionReady
 if(id&&listings.has('real-'+id)){
  const p=listings.get('real-'+id)
  history.replaceState(null,'',shelfPath(p.parent));routeCatalog();shopDetail(p)
 }
}
