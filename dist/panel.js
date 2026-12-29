const $=s=>document.querySelector(s), panel=$('#panel'), nav=$('#nav'), edit=$('#edit')
const admin=location.pathname.startsWith('/admin')
const labels={credit:'Kredit & transaksi',payments:'Pembayaran',overview:'Ringkasan',products:'Produk',categories:'Kategori',subcategories:'Subkategori',orders:'Pesanan',library:'Koleksi saya',history:'Riwayat pesanan'}
const terms={categories:'kategori',subcategories:'subkategori',products:'produk'}
const statusNames={draft:'Draf',published:'Terbit',archived:'Arsip',pending:'Menunggu',approved:'Disetujui',rejected:'Ditolak',revoked:'Dicabut'}
const menus=admin?{overview:'LayoutGrid',products:'Package',categories:'Layers',subcategories:'Grid2X2',orders:'ShoppingBag',payments:'Wallet'}:{library:'FolderOpen',history:'History',credit:'Wallet'}
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const ico=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[k]+'</svg>'
const money=n=>n?'Rp'+n.toLocaleString('id-ID'):'Gratis'
const date=t=>new Date(t*1000).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'})
const badge=k=>'<span class="status '+k+'">'+statusNames[k]+'</span>'
const byId=(key,id)=>db[key].find(p=>p.id===id)
const choose=(arr,id)=>arr.map(p=>`<option value="${esc(p.id)}" ${p.id===id?'selected':''}>${esc(p.name)}</option>`).join('')
const statusOptions=(keys,v)=>choose(keys.map(id=>({id,name:statusNames[id]})),v)
const pic=(p,publicView=false)=>p.has_image&&(!publicView||p.visible)?`<img class="cover" src="/api/${publicView?'':'admin/'}cover/${p.product_id||p.id}?v=${p.revision||p.updated_at}" alt="">`:'<span class="cover">'+ico('Package')+'</span>'
let db,me,tab,toast,page=0,loadId=0,checksLeft=3
const rawFile=new URLSearchParams(location.search).get('file')
const fileId=!admin&&/^\d{1,10}$/.test(rawFile)?Number(rawFile):0
async function api(path,method='GET',body){
 const r=await fetch('/api/'+path,{method,cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body&&JSON.stringify(body)})
 const result=await r.json()
 if(!r.ok){
  if([401,403].includes(r.status))locked(r.status===401)
  throw Error(result.error||'Tidak dapat menghubungi server.')
 }
 return result
}
function notify(t){
 const el=$('#alert')
 el.hidden=false;el.textContent=t;clearTimeout(toast);toast=setTimeout(()=>el.hidden=true,3700)
}
function locked(login){
 edit.close();edit.replaceChildren();nav.hidden=true;db=null
 panel.innerHTML=login?`<section class="welcome"><h1>Masuk ke MintTuck</h1><p>Gunakan akun Google untuk membuka ${admin?'halaman admin':'koleksi dan riwayat pesanan'}.</p><a class="btn" href="/api/auth/google?next=${admin?'admin':fileId?'download&product='+fileId:'dashboard'}">Lanjutkan dengan Google ${ico('ArrowRight')}</a></section>`:
 '<section class="welcome"><h1>Khusus admin</h1><p>Akun ini belum memiliki izin mengelola toko.</p><a class="btn" href="/dashboard/">Buka koleksi saya</a></section>'
}
async function load(){
 const request=++loadId
 const {user}=await api('auth/session')
 if(request!==loadId)return
 if(!user)return locked(true)
 $('#out').hidden=false
 if(admin&&user.role!=='admin')return locked(false)
 const data=await api(admin?'admin/store':'library?history=1')
 if(request!==loadId)return
 me=user
 db=data
 draw()
}
function draw(){
 if(!db)return
 tab=Object.hasOwn(menus,location.hash.slice(1))?location.hash.slice(1):Object.keys(menus)[0]
 page=0
 nav.hidden=false
 nav.classList.toggle('buyer-nav',!admin)
 nav.innerHTML='<div class="eyebrow">'+(admin?'Admin toko':'Akun saya')+'</div>'+Object.entries(menus).map(([k,icon])=>`<a href="#${k}" ${k===tab?'aria-current="page"':''}>${ico(icon)}${admin?labels[k]:'<span class="wide-label">'+labels[k]+'</span><span class="compact-label">'+({history:'Pesanan',credit:'Kredit',library:'Koleksi'})[k]+'</span>'}</a>`).join('')+
 (admin?'<a href="/dashboard/">'+ico('FolderOpen')+'Koleksi saya</a>':me.role==='admin'?'<a href="/admin/">'+ico('Settings')+'<span class="wide-label">Kelola toko</span><span class="compact-label">Admin</span></a>':'')+
 '<small>'+esc(me.email)+'</small>'
 const add=admin&&(terms[tab]||tab==='overview')
 panel.innerHTML=`<div class="heading"><div><div class="eyebrow">${admin?'MintTuck / Admin':'MintTuck / Akun'}</div><h1>${labels[tab]}</h1></div>${add?`<button class="btn primary" data-add>${ico('Plus')}Tambah ${terms[tab]||'produk'}</button>`:`<button id="reload">${ico('RefreshCw')}Perbarui</button>`}</div>`
 if(tab==='credit'||tab==='payments'){
  panel.insertAdjacentHTML('beforeend','<div id="billing"></div>')
  return Billing.dashboard($('#billing'),admin)
 }
 if(!admin)return library()
 if(tab==='overview'){
  const st=db.stats
  const live=db.products.filter(p=>p.status==='published').length
  const awaiting=db.orders.filter(o=>o.status==='pending')
  panel.insertAdjacentHTML('beforeend',`<div class="stats">
   <a href="#products"><span>Produk terbit</span><b>${live}</b><small>${db.products.length} produk tersimpan</small></a>
   <a href="#orders"><span>Perlu ditinjau</span><b>${st.pending||0}</b><small>${st.approved||0} akses disetujui</small></a>
   <div><span>Akun Google</span><b>${st.users}</b><small>${st.active||0} masuk dalam 7 hari</small></div>
   <a href="#categories"><span>Kategori</span><b>${db.categories.length}</b><small>${db.subcategories.length} subkategori</small></a>
  </div>
  <div class="section-title"><h2>Pesanan menunggu</h2><a href="#orders">Lihat semua →</a></div>
  <section>${awaiting.slice(0,5).map(o=>row(o,'orders')).join('')||empty('Belum ada pesanan yang perlu disetujui.')}</section>
  <div class="section-title"><h2>Produk terbaru</h2><a href="#products">Kelola produk →</a></div>
  <section>${db.products.slice(0,5).map(p=>row(p,'products')).join('')||empty('Tambahkan produk pertama dan tempel tautan Google Drive.','Package')}</section>`)
  return
 }
 const filter=tab==='orders'?statusOptions(['pending','approved','rejected','revoked']):tab==='products'?statusOptions(['published','draft','archived']):tab==='subcategories'?choose(db.categories):''
 panel.insertAdjacentHTML('beforeend',`<section><div class="controls"><input type="search" id="query" placeholder="Cari ${terms[tab]||'produk atau email'}…" aria-label="Cari">${filter?`<select id="filter" aria-label="Filter"><option value="">Semua ${tab==='subcategories'?'kategori':'status'}</option>${filter}</select>`:''}</div><div id="rows"></div></section>`)
 $('#query').oninput=()=>{page=0;rows()}
 if(filter)$('#filter').onchange=()=>{page=0;rows()}
 rows()
}
function empty(s,ic='CircleCheck'){return '<div class="empty">'+ico(ic)+esc(s)+'</div>'}
function rows(){
 const query=$('#query').value.trim().toLowerCase()
 const f=$('#filter')?.value
 const all=db[tab].filter(p=>(!f||String(p.status||p.category_id)===f)&&[p.name,p.email,p.format,p.id,tab==='products'?byId('subcategories',p.subcategory_id)?.name:''].join(' ').toLowerCase().includes(query))
 const start=page*20
 $('#rows').innerHTML=(all.slice(start,start+20).map(p=>row(p,tab)).join('')||empty('Belum ada data yang cocok.','Search'))+
 `<div class="paginate"><small>${all.length?start+1:0}–${Math.min(start+20,all.length)} dari ${all.length}</small>
 <button data-page="-1" aria-label="Sebelumnya" ${!page?'disabled':''}>${ico('ChevronLeft')}</button>
 <button data-page="1" aria-label="Berikutnya" ${start+20>=all.length?'disabled':''}>${ico('ChevronRight')}</button></div>`
}
function row(p,key){
 const order=key==='orders',product=key==='products'
 const sub=order?esc(p.email)+' · '+date(p.created_at):product?esc(byId('subcategories',p.subcategory_id)?.name)+' · Kartu '+p.position:
 key==='categories'?db.subcategories.filter(s=>s.category_id===p.id).length+' subkategori':esc(byId('categories',p.category_id)?.name)+' · '+db.products.filter(x=>x.subcategory_id===p.id).length+' produk'
 const action=order?(p.status==='pending'?'Tinjau':p.status==='approved'?'Kelola':''):'Edit'
 return `<div class="row">${product?pic(p):''}<div class="name"><strong>${esc(p.name)}</strong><small>${sub}</small></div>
 ${order||product?`<b>${money(p.price)}</b>${badge(p.status)}`:'<small>Urutan '+p.position+'</small>'}
 ${action?`<button data-edit="${p.id}" data-key="${key}">${action}</button>`:''}</div>`
}
const receiptLabels={creating:'Diproses',pending:'Menunggu pembayaran',review:'Perlu ditinjau',paid:'Lunas',approved:'Disetujui',rejected:'Ditolak',revoked:'Akses dicabut',refunded:'Dana dikembalikan',expired:'Kedaluwarsa',cancelled:'Dibatalkan',failed:'Gagal'}
const waiting=b=>['creating','pending','review'].includes(b.state)
const channel=b=>({manual:'Manual',free:'Gratis',credit:'Kredit MintTuck'}[b.method]||String(b.channel||'Paymenku').replaceAll('_',' ').toUpperCase())
function downloadActions(o){
 if(!o?.download_url)return ''
 return `<div class="file-actions"><a class="btn primary" href="${esc(o.download_url)}" target="_blank" rel="noreferrer">${ico('Download')}Unduh</a>
 <button data-copy="${o.product_id}" aria-label="Salin tautan ${esc(o.name)}">${ico('Copy')}Salin tautan</button></div>`
}
function library(){
 const history=tab==='history',owned=db.orders.filter(o=>o.status==='approved')
 const files=new Map(db.orders.map(o=>[o.product_id,o]))
 const byRef=new Map(db.history.map(b=>[b.reference,b]))
 const pending=db.history.filter(b=>b.kind==='product'&&waiting(b)).length
 const focus=!history&&fileId&&files.get(fileId)
 if(focus)owned.sort((a,b)=>Number(b.product_id===fileId)-Number(a.product_id===fileId))
 const source=history?db.history:owned
 // Briefly check for the payment notification when returning from the provider.
 if(history&&db.history.some(b=>b.state==='pending'&&b.method==='paymenku'&&Date.now()/1000-b.created_at<86400)&&checksLeft>0){
  const current=loadId
  setTimeout(()=>{
   if(current!==loadId||document.hidden||tab!=='history'||$('#find-order')?.value||$('#filter-order')?.value||limit>12)return
   checksLeft--
   refresh()
  },6000)
 }
 const ready=owned.filter(o=>o.download_url).length
 const summary=history?'Semua pesanan dan isi ulang akun ini.':ready+' produk siap diunduh dari akun ini.'
 const options=history?[['','Semua status'],['done','Selesai'],['wait','Menunggu'],['closed','Ditutup']]:
   [['','Semua format'],...[...new Set(owned.map(o=>o.format))].map(f=>[f,f])]
 panel.insertAdjacentHTML('beforeend',`
  <div class="account-summary"><p>${summary}</p><a href="#${history?'library':'history'}">${ico(history?'FolderOpen':'History')}${history?'Koleksi saya':'Riwayat pesanan'} ${ico('ChevronRight')}</a></div>
  ${!history&&fileId&&!focus?.download_url?'<p class="file-note">File ini belum tersedia untuk akun yang sedang masuk. Periksa akun Google dan status pesanan.</p>':''}
  ${!history&&pending?`<a class="file-note" href="#history">${pending} pesanan masih menunggu. Lihat status ${ico('ArrowUpRight')}</a>`:''}
  ${source.length?`<div class="controls"><input id="find-order" aria-label="Cari" type="search" placeholder="${history?'Cari pesanan':'Cari nama produk'}">
  <select aria-label="Filter" id="filter-order">${choose(options.map(([id,name])=>({id,name})),'')}</select></div>`:''}
  <div id="purchases"></div>
  <a class="btn browse" href="/#produk-digital">Jelajahi produk ${ico('ArrowRight')}</a>`)
 function product(o){
  const b=byRef.get(o.source_ref||'MT-'+o.id)
  return `<section class="owned-file${o.product_id===fileId?' selected-file':''}">
    <div class="file-name">${pic(o,true)}<div><strong>${esc(o.name)}</strong>
    <small>${esc(o.format)} · ${esc(o.license)}</small></div></div>
    <div class="file-detail"><span>${date(b?.created_at||o.created_at)}</span><small>${b?esc(channel(b))+' · ':''}${money(o.price)}</small></div>
    ${downloadActions(o)||'<small>File belum tersedia</small>'}
   </section>`
 }
 function receipt(b){
  const total=b.method==='credit'?b.base.toLocaleString('id-ID')+' kredit':money(b.gross??b.base)
  const label=b.method==='manual'&&b.state==='pending'?'Menunggu admin':receiptLabels[b.state]
  const rows=b.items.map(i=>{
   const o=files.get(i.product_id)
   const matched=o&&(o.source_ref||'MT-'+o.id)===b.reference
   const action=matched&&o.status==='approved'?(downloadActions(o)||'<small>File belum tersedia</small>'):
    matched&&o.status==='revoked'?'<small>Akses dicabut</small>':''
   return `<div class="receipt-item"><div class="file-name">${o?pic(o,true):'<span class="cover">'+ico('Package')+'</span>'}
    <div><strong>${esc(i.name)}</strong><small>${money(i.price)}${matched?' · '+esc(o.format):''}</small></div></div>${action}</div>`
  }).join('')
  return `<section class="purchase"><div class="receipt-head">
    <div><b>${date(b.created_at)} · ${esc(channel(b))}</b><small>${esc(b.reference)}</small></div>
    <span class="status ${waiting(b)?'pending':['paid','approved'].includes(b.state)?'approved':'rejected'}">${esc(label)}</span></div>
    ${b.kind==='topup'?'<div class="receipt-item"><strong>Isi ulang '+b.units.toLocaleString('id-ID')+' kredit</strong></div>':rows}
    <div class="receipt-end"><div>Total <b>${total}</b>${b.gross>b.base?'<small>Termasuk biaya '+money(b.gross-b.base)+'</small>':''}</div>
    ${b.state==='pending'&&b.pay_url?`<a class="btn primary" rel="noreferrer" href="${esc(b.pay_url)}">Lanjut bayar ${ico('ArrowUpRight')}</a>`:b.state==='creating'?'<a class="btn" href="#credit">Cek tagihan</a>':''}</div>
   </section>`
 }
 let limit=12
 function display(){
  const search=$('#find-order')?.value.trim().toLowerCase()||'',f=$('#filter-order')?.value
  const result=source.filter(x=>{
   if(!history)return (!f||x.format===f)&&x.name.toLowerCase().includes(search)
   const status=waiting(x)?'wait':['approved','paid'].includes(x.state)?'done':'closed'
   return (!f||f===status)&&[x.reference,channel(x),x.kind==='topup'?'isi ulang':'',...x.items.map(i=>i.name)].join(' ').toLowerCase().includes(search)
  })
  $('#purchases').innerHTML=result.length?result.slice(0,limit).map(history?receipt:product).join('')+
    (result.length>limit?'<button id="more-orders">Tampilkan lagi ('+(result.length-limit)+')</button>':''):
    '<section>'+empty(source.length?'Tidak ada hasil yang cocok.':history?'Belum ada pesanan.':'Belum ada produk di koleksi.',source.length?'Search':'FolderOpen')+'</section>'
  if($('#more-orders'))$('#more-orders').onclick=()=>{limit+=12;display()}
 }
 for(const field of panel.querySelectorAll('.controls input,.controls select'))field.oninput=()=>{limit=12;display()}
 display()
}
function openForm(key,p={}){
 const product=key==='products',sub=key==='subcategories',order=key==='orders'
 const input=(label,k,attrs='',value=p[k]??'')=>`<label>${label}<input name="${k}" value="${esc(value)}" ${attrs}></label>`
 const select=(label,k,options)=>`<label>${label}<select required name="${k}">${options}</select></label>`
 const title=order?'Akses pesanan':(p.id?'Edit ':'Tambah ')+terms[key]
 const parent=p.subcategory_id||db.subcategories[0]?.id
 const nextPos=id=>db[key].filter(x=>!product||x.subcategory_id===id).reduce((n,x)=>Math.max(n,x.position+1),1)
 const opts=db.subcategories.map(x=>({id:x.id,name:byId('categories',x.category_id)?.name+' / '+x.name}))
 edit.innerHTML=`<form><div class="heading"><h2 id="formTitle">${title}</h2><button type="button" aria-label="Tutup" id="dismiss">${ico('X')}</button></div>
 ${order?`<h3>${esc(p.name)}</h3><p>${esc(p.email)} · ${money(p.price)}</p>
 <p>${p.status==='pending'?'Periksa pembayaran dan izin Google Drive sebelum menyetujui. Tautan akan muncul di koleksi pengguna.':'Pencabutan hanya menutup akses lewat MintTuck. Atur juga izin file di Google Drive.'}</p>`:
 (sub?select('Kategori','category_id',choose(db.categories,p.category_id)):product?select('Subkategori','subcategory_id',choose(opts,parent)):'')+
 input('Nama '+terms[key],'name','required maxlength="90"')+
 (product?`<label>Deskripsi<textarea name="description" rows="3" maxlength="2400">${esc(p.description)}</textarea></label>
 <div class="pair">${input('Harga (Rp)','price','type="number" required min="0" max="100000000"',p.price??3000)}${select('Status','status',statusOptions(['draft','published','archived'],p.status||'draft'))}</div>
 ${input('Lisensi','license','required maxlength="100"',p.license||'Personal')}`:'')+
 '<div class="pair">'+input(product?'Nomor kartu':'Urutan','position','type="number" min="1" max="99999" required',p.position??nextPos(parent))+
 (product||sub?input('Format','format','required maxlength="70"',p.format||byId('subcategories',parent)?.format||''):'')+'</div>'+
 (product?`<label>Sampul publik<input type="file" id="image" accept="image/png,image/jpeg,image/webp"></label>
 <div class="image-row"><img class="preview" ${p.has_image?'src="/api/admin/cover/'+p.id+'?v='+p.revision+'"':'hidden'} alt="Pratinjau sampul"><button type="button" id="clearImage">Hapus sampul</button></div>
 ${input(p.drive_url==='minttuck:sales-csv-v1'?'Template CSV bawaan MintTuck':'Tautan Google Drive · privat','drive_url','type="url" maxlength="1024" placeholder="https://drive.google.com/file/d/…"')}
 <small>File atau folder. Atur izin di Drive. Untuk produk berbayar, bagikan file hanya ke email pembeli yang disetujui. Harga Rp0 memberi akses otomatis.</small>`:'')}
 <p role="alert" id="formError"></p><div class="buttons">${order?(p.status==='pending'?'<button value="rejected">Tolak</button><button class="btn primary" value="approved">Setujui akses</button>':'<button class="danger" value="revoked">Cabut akses</button>'):(p.id?'<button class="danger" type="button" id="delete">Hapus</button>':'')+'<button class="btn primary" value="save">Simpan</button>'}</div></form>`
 edit.showModal()
 edit.scrollTop=0
 const form=edit.querySelector('form'),error=$('#formError')
 $('#dismiss').onclick=()=>edit.close()
 let thumbnail,busy=false
 if(product){
  form.elements.subcategory_id.onchange=e=>{
   const id=Number(e.target.value)
   form.elements.position.value=p.subcategory_id===id?p.position:nextPos(id)
   form.elements.format.value=byId('subcategories',id).format
  }
  $('#clearImage').onclick=()=>{thumbnail=null;$('#image').value='';$('.preview').hidden=true}
  $('#image').onchange=async e=>{
   if(!e.target.files.length)return
   busy=true;error.textContent=''
   try{
    const file=e.target.files[0]
    if(file.size>15000000||!['image/jpeg','image/webp','image/png'].includes(file.type))throw Error('Gunakan JPG, PNG atau WebP maksimal 15 MB.')
    const img=await createImageBitmap(file)
    const canvas=document.createElement('canvas')
    const s=Math.min(1,800/Math.max(img.width,img.height))
    canvas.width=Math.max(1,Math.round(img.width*s));canvas.height=Math.max(1,Math.round(img.height*s))
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(img,0,0,canvas.width,canvas.height);img.close()
    const jpeg=canvas.toDataURL('image/jpeg',0.78)
    if(jpeg.length>=210000)throw Error('Gambar terlalu besar setelah kompresi. Pilih sampul yang lebih kecil.')
    thumbnail=jpeg
    form.querySelector('.preview').src=thumbnail;form.querySelector('.preview').hidden=false
   }catch(e){error.textContent=e.message;form.querySelector('#image').value=''}finally{busy=false}
  }
 }
 async function send(method,data){
  if(busy){error.textContent='Tunggu sampai gambar selesai diproses.';return}
  busy=true
  error.textContent=''
  try{
   await api('admin/'+key,method,data)
   edit.close();edit.replaceChildren()
   notify(method==='DELETE'?'Data dihapus.':'Perubahan disimpan.')
   await load()
  }catch(e){if(edit.open)error.textContent=e.message;else notify(e.message)}finally{busy=false}
 }
 if($('#delete'))$('#delete').onclick=()=>{
  if(confirm('Hapus '+p.name+'? Data yang sudah dipakai tidak bisa dihapus.'))send('DELETE',{id:p.id,revision:p.revision})
 }
 form.onsubmit=event=>{
  event.preventDefault()
  if(order){
   const status=event.submitter?.value
   if(status&&confirm('Konfirmasi '+statusNames[status].toLowerCase()+' untuk '+p.email+'?'))send('PUT',{id:p.id,status,updated_at:p.updated_at})
   return
  }
  const data=Object.fromEntries(new FormData(form))
  for(const k of ['category_id','subcategory_id','price','position'])if(k in data)data[k]=Number(data[k])
  send(p.id?'PUT':'POST',{...data,id:p.id,revision:p.revision,thumbnail})
 }
}
function refresh(){
 load().catch(e=>{
  if(!db&&!panel.querySelector('.welcome'))panel.innerHTML='<section class="welcome"><h2>Dashboard belum dapat dimuat.</h2><p>Periksa koneksi kamu.</p><button id="reload">Coba lagi</button></section>'
  notify(e.message)
 })
}
panel.onclick=e=>{
 const btn=e.target.closest('button')
 if(!btn)return
 const d=btn.dataset
 if(d.copy){
  const url=location.origin+'/api/download/'+d.copy
  if(navigator.clipboard)navigator.clipboard.writeText(url).then(()=>notify('Tautan disalin. Buka dengan akun pemilik pesanan.')).catch(()=>prompt('Salin tautan',url))
  else prompt('Salin tautan',url)
 }
 if('add' in d)openForm(tab==='overview'?'products':tab)
 if(d.edit)openForm(d.key,byId(d.key,Number(d.edit)))
 if(d.page){page+=Number(d.page);rows();window.scrollTo(0,0)}
 if(btn.id==='reload')refresh()
}
$('#out').onclick=async()=>{
 try{await api('auth/logout','POST');location.replace('/')}catch{notify('Gagal keluar. Coba lagi.')}
}
window.addEventListener('hashchange',()=>admin?draw():refresh())
document.addEventListener('visibilitychange',()=>{
 if(admin||document.hidden||!db||!['history','library'].includes(tab))return
 if(db.history.some(waiting)&&!$('#find-order')?.value&&!$('#filter-order')?.value)refresh()
})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
edit.addEventListener('close',()=>edit.replaceChildren())
refresh()
