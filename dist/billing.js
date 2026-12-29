const Billing=(()=>{
 const safe=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 const fmt=n=>Number(n).toLocaleString('id-ID'), rp=n=>'Rp'+fmt(n)
 const stamp=t=>new Date(t*1000).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})
 const statuses={pending:'Menunggu pembayaran',creating:'Belum terkonfirmasi',paid:'Lunas',cancelled:'Dibatalkan',review:'Perlu ditinjau',expired:'Kedaluwarsa',failed:'Gagal',refunded:'Dikembalikan'}
 const info=mode=>mode==='sandbox'?'Simulasi admin. Kredit uji terpisah dan tidak membuka produk asli.':mode==='off'?'Isi ulang dan pembayaran otomatis belum aktif. Pesanan berbayar masih ditinjau admin.':'Gunakan 1 kredit untuk setiap Rp1 harga produk. Kredit hanya berlaku di MintTuck.'
 const wallet='<a class="bill-link" href="/dashboard/#credit">Kredit & transaksi</a>'
 async function api(path='',data){
  const r=await fetch('/api/billing'+path,{cache:'no-store',method:data?'POST':'GET',headers:data?{'Content-Type':'application/json'}:{},body:data&&JSON.stringify(data)})
  const res=await r.json()
  if(!r.ok)throw Error(res.error||'Transaksi gagal.')
  return res
 }
 function receipt(p){
  const total=p.method==='credit'?fmt(p.base)+' kredit':rp(p.gross??p.base)
  return `<div class="bill-row"><div><b>${safe(p.label)}</b><small>${stamp(p.created_at)} · ${safe(p.channel)}${p.mode==='sandbox'?' · Uji':''}</small>
   ${p.email?'<small>'+safe(p.email)+' · '+safe(p.trx)+'</small>':''}<small>${safe(p.reference)}</small></div>
   <div><b>${total}</b>${p.gross>p.base?'<small>Termasuk biaya '+rp(p.gross-p.base)+'</small>':''}
   <small class="bill-${p.state}">${statuses[p.state]}</small>
   ${p.state==='paid'&&p.method==='paymenku'?'<small>Webhook terverifikasi</small>':''}
   ${p.state==='paid'&&p.mode==='live'&&p.kind==='product'&&!p.email?'<a class="bill-link" href="/dashboard/">Buka koleksi →</a>':''}
   ${p.pay_url?'<a class="bill-btn" rel="noreferrer" href="'+safe(p.pay_url)+'">'+(p.mode==='sandbox'?'Buka simulasi':'Bayar di Paymenku')+' ↗</a>':''}
   ${p.state==='creating'&&!p.email?'<button class="bill-btn" data-resume="'+safe(p.reference)+'">Lanjutkan</button>':''}</div></div>`
 }
 function connectResume(el,mode){
  for(const btn of el.querySelectorAll('[data-resume]'))btn.onclick=async()=>{
   btn.disabled=true
   try{
    const p=await api('/resume',{reference:btn.dataset.resume,mode})
    btn.closest('.bill-row').outerHTML=receipt(p)
   }catch(e){btn.textContent=e.message;btn.disabled=false}
  }
 }
 async function checkout(el,d,{items,pack,amount,done}){
  const low=d.balance<amount
  const key=crypto.randomUUID()
  el.classList.add('billing')
  el.innerHTML=`<p>${info(d.mode)}</p>
    ${pack?'<h3>Isi '+fmt(pack.units)+' kredit · '+rp(amount)+'</h3>':
    `<h3>Pakai kredit</h3><p>Saldo ${fmt(d.balance)} kredit · ${low?'Kurang '+fmt(amount-d.balance):'Sisa setelah bayar '+fmt(d.balance-amount)}</p>
    ${low?'<a class="bill-link" href="/dashboard/#credit">Isi ulang kredit →</a>':'<button class="bill-btn" data-spend>Bayar '+fmt(amount)+' kredit</button>'}
    <h3>Bayar satuan</h3>`}
    <div data-channel>Memuat kanal Paymenku…</div><p role="alert"></p>`
  const box=el.querySelector('[data-channel]'),msg=el.querySelector('[role=alert]')
  let busy=false
  async function submit(method){
   if(busy)return
   busy=true
   const payload={key,mode:d.mode,method,pack:pack?.id,items,channel:box.querySelector('select')?.value}
   el.querySelectorAll('button,select').forEach(b=>b.disabled=true)
   msg.textContent='Memproses…'
   try{
    const p=await api('/checkout',payload)
    if(p.state==='paid'&&p.mode==='live')done?.()
    el.innerHTML=receipt(p)+(p.state==='paid'&&p.mode==='live'&&p.kind==='product'?'':
     '<p>Perbarui halaman Kredit untuk melihat status terakhir sebelum membuat tagihan lagi.</p>'+wallet)
    connectResume(el,d.mode)
   }catch(e){
    msg.innerHTML=safe(e.message)+' '+wallet
    busy=false
    el.querySelectorAll('button,select').forEach(b=>b.disabled=false)
   }
  }
  const spend=el.querySelector('[data-spend]')
  if(spend)spend.onclick=()=>submit('credit')
  try{
   const {channels}=await api('/channels')
   const options=channels.filter(c=>amount>=c.min&&amount<=c.max).sort((a,b)=>Number(b.code==='qris')-Number(a.code==='qris'))
   if(!options.length){box.textContent='Tidak ada kanal untuk nominal ini. Coba gabungkan beberapa produk.';return}
   box.innerHTML=`<label>Kanal pembayaran<select>${options.map(c=>'<option value="'+safe(c.code)+'">'+safe(c.name)+'</option>').join('')}</select></label>
    <small>Periksa total dan biaya kanal di tagihan sebelum membayar.</small>
    <button class="bill-btn">Buat tagihan ${rp(amount)}</button>`
   box.querySelector('button').onclick=()=>submit('paymenku')
  }catch{box.textContent='Kanal Paymenku belum dapat dimuat. Coba lagi nanti.'}
 }
 async function dashboard(el,admin){
  el.className='billing'
  el.textContent='Memuat transaksi…'
  try{
   const d=await api(admin?'/admin':'')
   const off=d.mode==='off'
   const hero=admin?`<div class="bill-hero"><b>Paymenku · ${off?'Nonaktif':d.mode}</b>
     <p>API key ${d.apiKey?'tersimpan':'belum ada'} · Webhook secret ${d.webhookSecret?'tersimpan':'belum ada'}</p>
     <div>URL callback merchant</div><code>${safe(d.callback)}</code></div>`:
    `<div class="bill-hero"><div>Saldo kredit${d.mode==='sandbox'?' uji':''}</div><b>${fmt(d.balance)}</b><p>${info(d.mode)}</p></div>
    <h2>Isi ulang kredit</h2>
    <div class="bill-packs">${d.packages.map((p,i)=>`<button data-pack="${i}" ${off?'disabled':''}><span>Hemat ${fmt(Math.round(1000*(1-p.price/p.units))/10)}%</span><b>${fmt(p.units)} kredit</b>${rp(p.price)}</button>`).join('')}</div>
    <small>Hemat dibanding bayar satuan bila seluruh kredit digunakan, sebelum biaya kanal.</small>
    <div id="topup" aria-live="polite"></div>`
   el.innerHTML=hero+'<h2>Transaksi terbaru</h2><div class="bill-list">'+(d.bills.map(receipt).join('')||'Belum ada transaksi.')+'</div>'+
    (admin?'':'<h2>Mutasi kredit</h2><div class="bill-list">'+(d.ledger.map(l=>`<div class="bill-row"><div><b>${safe(l.label)}</b><small>${stamp(l.created_at)} · ${{refund:'Pengembalian',spend:'Pembelian',topup:'Isi ulang'}[l.event]}</small></div><b>${l.delta>0?'+':''}${fmt(l.delta)}</b></div>`).join('')||'Belum ada mutasi.')+'</div>')
   connectResume(el,d.mode)
   for(const button of el.querySelectorAll('[data-pack]'))button.onclick=()=>{
    const pack=d.packages[button.dataset.pack],target=el.querySelector('#topup')
    if(target.querySelector('button:disabled'))return
    const step=document.createElement('div')
    target.replaceChildren(step)
    checkout(step,d,{pack,amount:pack.price})
    target.scrollIntoView({block:'nearest'})
   }
  }catch(e){el.textContent=e.message}
 }
 return {api,checkout,dashboard}
})()
