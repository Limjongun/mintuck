const Billing=(()=>{
 const safe=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 const fmt=n=>Number(n).toLocaleString('id-ID'), rp=n=>'Rp'+fmt(n)
 const stamp=t=>new Date(t*1000).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})
 const statuses={pending:'Menunggu pembayaran',creating:'Belum terkonfirmasi',paid:'Lunas',cancelled:'Dibatalkan',review:'Perlu ditinjau',expired:'Kedaluwarsa',failed:'Gagal',refunded:'Dikembalikan'}
 const info=mode=>mode==='sandbox'?'Simulasi admin. Kredit uji terpisah dan tidak membuka produk asli.':mode==='off'?'Isi ulang dan pembayaran otomatis belum aktif. Pesanan berbayar masih ditinjau admin.':'Gunakan 1 kredit untuk setiap Rp1 harga produk. Kredit hanya berlaku di MintTuck.'
 const wallet='<a class="bill-link" href="/dashboard/#credit">Lihat transaksi</a>'
 async function api(path='',data){
  const r=await fetch('/api/billing'+path,{cache:'no-store',signal:AbortSignal.timeout?.(data?45000:18000),method:data?'POST':'GET',headers:data?{'Content-Type':'application/json'}:{},body:data&&JSON.stringify(data)}).catch(()=>{
   throw Error(data?'Belum ada konfirmasi. Periksa riwayat transaksi sebelum mencoba lagi.':'Koneksi terputus. Muat ulang untuk memeriksa transaksi.')
  })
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
   ${p.hold?'<small>Menunggu konfirmasi Paymenku. Jangan bayar lagi.</small>':''}
   ${p.email&&p.check_note?'<small>'+({network:'Koneksi penyedia gagal',storage:'Periksa penyimpanan transaksi',webhook:'Periksa pengiriman ulang webhook',mismatch:'Data penyedia berbeda',fee:'Biaya belum cocok'})[p.check_note]+'</small>':''}
   ${p.pay_url?'<a class="bill-btn" rel="noreferrer" href="'+safe(p.pay_url)+'">'+(p.mode==='sandbox'?'Buka simulasi':'Bayar di Paymenku')+' ↗</a>':''}
   ${p.state==='creating'&&!p.email&&!p.hold?'<button class="bill-btn" data-resume="'+safe(p.reference)+'">Lanjutkan</button>':''}</div></div>`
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
  const refill=pack&&d.bills.find(p=>p.kind==='topup'&&p.base===amount&&p.units===pack.units&&['creating','pending'].includes(p.state))
  if(refill){
   el.innerHTML='<p>Isi ulang ini masih menunggu pembayaran. Lanjutkan tagihan yang sama.</p>'+receipt(refill)
   connectResume(el,d.mode)
   return
  }
  const existing=!pack&&d.bills.find(p=>['creating','pending','review'].includes(p.state)&&p.reservedIds?.some(id=>items.some(item=>item.id===id)))
  if(existing){
   const same=existing.reservedIds.length===items.length&&items.every(item=>existing.reservedIds.includes(item.id))
   el.innerHTML=same&&existing.base===amount?
    '<p>Produk ini sudah ada di tagihan berikut. Lanjutkan dari sini agar tidak membayar dua kali.</p>'+receipt(existing)+wallet:
    '<p>Sebagian produk sudah masuk tagihan lain. Periksa transaksi sebelum melanjutkan.</p>'+wallet
   connectResume(el,d.mode)
   return
  }
  el.innerHTML=(d.mode==='sandbox'?'<p>'+info(d.mode)+'</p>':'')+
    (pack?'<h3>Isi '+fmt(pack.units)+' kredit · '+rp(amount)+'</h3>':
    `<div class="pay-choice" role="group" aria-label="Metode pembayaran">
      <button type="button" aria-pressed="true" data-method="direct">Bayar langsung</button>
      <button type="button" aria-pressed="false" data-method="credit">Pakai kredit</button>
    </div>
    <div data-credit hidden>
      <p>Saldo <b>${fmt(d.balance)} kredit</b> · Harga ${fmt(amount)} kredit</p>
      ${low?'<p>Kurang '+fmt(amount-d.balance)+' kredit. Kamu bisa langsung bayar '+rp(amount)+' tanpa isi ulang.</p><button class="bill-btn" data-direct>Bayar langsung</button><a class="bill-link refill" href="/dashboard/#credit">Isi ulang kredit</a>':
       '<small>Sisa setelah bayar '+fmt(d.balance-amount)+' kredit</small><button class="bill-btn" data-spend>Bayar '+fmt(amount)+' kredit</button>'}
    </div>`)+
    `<div data-pay>${pack?'':'<p>Bayar pesanan ini saja, tanpa isi ulang kredit.</p>'}
    <div data-channel>Memuat kanal Paymenku…</div></div><p role="alert"></p>`
  const box=el.querySelector('[data-channel]'),msg=el.querySelector('[role=alert]')
  const selectMethod=method=>{
   el.querySelectorAll('[data-method]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.method===method)))
   el.querySelector('[data-credit]').hidden=method!=='credit'
   el.querySelector('[data-pay]').hidden=method!=='direct'
   msg.textContent=''
  }
  for(const btn of el.querySelectorAll('[data-method]'))btn.onclick=()=>selectMethod(btn.dataset.method)
  const direct=el.querySelector('[data-direct]')
  if(direct)direct.onclick=()=>selectMethod('direct')
  let busy=false
  async function submit(method){
   if(busy)return
   busy=true
   const payload={key,mode:d.mode,method,pack:pack?.id,items,channel:box.querySelector('select')?.value}
   el.querySelectorAll('button,select').forEach(b=>b.disabled=true)
   msg.textContent='Memproses…'
   try{
    const p=await api('/checkout',payload)
    if(pack&&p.state==='pending'&&!d.bills.some(b=>b.reference===p.reference))d.bills.unshift(p)
    if(p.state==='paid'&&p.mode==='live')done?.()
    el.innerHTML=receipt(p)+(p.state==='paid'&&p.mode==='live'&&p.kind==='product'?'':
     '<p>Buka riwayat transaksi untuk memeriksa status pembayaran.</p>'+wallet)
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
    <small>Cek total dan biaya kanal sebelum membayar.</small>
    <button class="bill-btn">${pack?'Buat tagihan':'Lanjut bayar'} ${rp(amount)}</button>`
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
`
   const packs=admin?'':`<h2>Isi ulang kredit</h2>
    <div class="bill-packs">${d.packages.map((p,i)=>`<button data-pack="${i}" aria-pressed="false" ${off?'disabled':''}><span>${p.id==='starter'?'Bonus 50 kredit':'Hemat '+fmt(Math.round(1000*(1-p.price/p.units))/10)+'%'}</span><b>${fmt(p.units)} kredit</b>${rp(p.price)}</button>`).join('')}</div>
    <small>Hemat dibanding bayar satuan bila seluruh kredit digunakan, sebelum biaya kanal.</small>
    <div id="topup" aria-live="polite"></div>`
   el.innerHTML=hero+'<h2>Transaksi terbaru</h2><div class="bill-list">'+(d.bills.map(receipt).join('')||'Belum ada transaksi.')+'</div>'+
    packs+(admin?'':'<h2>Mutasi kredit</h2><div class="bill-list">'+(d.ledger.map(l=>`<div class="bill-row"><div><b>${safe(l.label)}</b><small>${stamp(l.created_at)} · ${{refund:'Pengembalian',spend:'Pembelian',topup:'Isi ulang'}[l.event]}</small></div><b>${l.delta>0?'+':''}${fmt(l.delta)}</b></div>`).join('')||'Belum ada mutasi.')+'</div>')
   if(!admin&&d.bills.some(p=>p.state==='pending'||p.state==='creating')){
    const list=el.querySelector('.bill-list')
    const heading=list.previousElementSibling
    el.prepend(heading,list)
   }
   connectResume(el,d.mode)
   for(const button of el.querySelectorAll('[data-pack]'))button.onclick=()=>{
    const pack=d.packages[button.dataset.pack],target=el.querySelector('#topup')
    if(target.querySelector('button:disabled'))return
    for(const choice of el.querySelectorAll('[data-pack]'))choice.setAttribute('aria-pressed',String(choice===button))
    const step=document.createElement('div')
    target.replaceChildren(step)
    checkout(step,d,{pack,amount:pack.price}).then(()=>{
     if(step.isConnected)target.scrollIntoView({block:'nearest'})
    })
   }
  }catch(e){el.textContent=e.message}
 }
 return {api,checkout,dashboard}
})()
