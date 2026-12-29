// Account pages and shop reports share the panel session and navigation.
const Ops=(()=>{
 const n=x=>Number(x||0).toLocaleString('id-ID')
 const rp=x=>'Rp'+n(x)
 const time=x=>new Date(x*1000).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'})+' WIB'
 const status=(s,ok)=>`<span class="status ${ok?'approved':'pending'}">${esc(s)}</span>`
 const block=(title,body)=>`<section class="ops-block"><h2>${title}</h2>${body}</section>`
 const pair=(a,b)=>`<div class="ops-pair"><span>${a}</span><b>${b}</b></div>`
 const invoice=ref=>`<a target="_blank" rel="noreferrer" class="paper-link" href="/api/invoice/${encodeURIComponent(ref)}">${ico('FileText')}Invoice</a>`
 const error=e=>notify(e.message)
 function chart(r){
  const days=Math.min(r.days,31),buckets=Array.from({length:days},()=>0)
  const fmt=d=>new Date((r.start+d*86400+25200)*1000).toLocaleDateString('id-ID',{day:'numeric',month:'short',timeZone:'UTC'})
  for(const row of r.series){
   const day=Math.round((Date.parse(row.day+'T00:00:00Z')/1000-25200-r.start)/86400)
   const idx=Math.floor(day*days/r.days)
   if(idx>=0&&idx<days)buckets[idx]+=row.sales
  }
  const scale=Math.max(1,...buckets)
  const bars=buckets.map((v,i)=>{
   const first=Math.ceil(i*r.days/days),last=Math.ceil((i+1)*r.days/days)-1
   const title=fmt(first)+(first===last?'':' – '+fmt(last))+' · '+rp(v)
   return `<div title="${title}"><meter aria-label="${title}" min="0" max="${scale}" value="${v}"></meter></div>`
  }).join('')
  return `<div class="plot">${bars}</div><small class="axis"><span>${fmt(0)}</span><span>Puncak ${rp(Math.max(...buckets))}</span><span>${fmt(r.days-1)}</span></small>
  <details><summary>Rincian per hari aktif</summary>${r.series.map(s=>pair(esc(s.day),rp(s.sales))).join('')||'Belum ada aktivitas.'}</details>`
 }
 function movements(r){
  const detail=m=>{
   const type=m.reversal?'Refund':m.kind==='topup'?'Isi ulang':'Produk'
   const sign=m.reversal?'−':''
   const fee=m.net==null?'Menunggu':rp(m.gross-m.net)
   return `<div class="row"><div class="name"><strong>${type} · ${esc(m.channel.toUpperCase())}</strong>
    <small>${time(m.t)} · ${esc(m.reference)}</small><small>Bruto ${sign}${rp(m.gross)} · ${m.reversal?'Biaya awal':'Biaya'} ${fee}</small></div>
    <b>${m.net==null?'Menunggu':sign+rp(m.net)}<small>Bersih</small></b>${invoice(m.reference)}</div>`
  }
  return '<section class="ops-block"><details class="cash-list"><summary>Rincian penerimaan per transaksi</summary><small>Maksimal 100 mutasi terakhir pada periode ini. Belanja dengan saldo kredit tidak menambah uang masuk.</small>'+(r.movements.map(detail).join('')||empty('Belum ada penerimaan.','Wallet'))+'</details></section>'
 }
 function maintenance(r){
  const job=r.maintenance
  const late=job&&Date.now()/1000-job.started_at>1500
  const title=!job?'Menunggu jadwal pertama':late?'Terlambat':({ok:'Normal',running:'Berjalan',failed:'Gagal',warning:'Perlu diperiksa'})[job.result]
  return pair('Pemeriksaan otomatis',status(title,!late&&job?.result==='ok'))+
   (job?'<small>'+time(job.started_at)+' · '+n(job.checked)+' diperiksa · '+n(job.repaired)+' dipulihkan · '+n(job.issues)+' kendala</small>':'')+
   (r.pending?'<a href="#payments" class="paper-link">Periksa transaksi →</a>':'')
 }
 let alertTimer
 function watch(){
  clearTimeout(alertTimer)
  const box=document.createElement('div')
  box.setAttribute('aria-live','polite')
  box.className='mt-alerts'
  panel.append(box)
  const poll=async()=>{
   if(!box.isConnected)return
   try{
    if(document.hidden)return
    const {items}=await api('admin/alerts')
    if(!box.isConnected)return
    const active=items.filter(x=>!x.resolved_at)
    const history=items.filter(x=>x.resolved_at)
    const content=active.map(x=>'<div class="mt-incident" role="alert"><b>Perlu perhatian</b><p>'+esc(x.message)+'</p>'+(x.opened_at?'<small>Sejak '+time(x.opened_at)+'</small>':'')+'</div>').join('')+
     (tab==='overview'&&history.length?'<details><summary>Gangguan yang sudah pulih</summary>'+history.map(x=>'<p>'+esc(x.message)+'</p><small>'+time(x.opened_at)+' → '+time(x.resolved_at)+'</small>').join('')+'</details>':'')
    if(box.dataset.last!==content){box.innerHTML=content;box.dataset.last=content}
   }catch{
    box.innerHTML='<div class="mt-incident">Status layanan belum dapat diperiksa. Mencoba kembali dalam satu menit.</div>'
    delete box.dataset.last
   }finally{if(box.isConnected)alertTimer=setTimeout(poll,60000)}
  }
  poll()
 }
 let period=30
 async function overview(el){
  const r=await api('admin/report?days='+period)
  const card=(title,value,sub,href,icon)=>`<a href="#${href}" class="op-card"><span>${ico(icon)}${title}</span><strong>${value}</strong><small>${sub}</small></a>`
  const net=r.missing?'Belum lengkap':rp(r.net)
  el.innerHTML=`<div class="ops-toolbar"><b>Kinerja toko · WIB</b><select aria-label="Periode laporan">${[1,7,30,90,365].map(d=>'<option value="'+d+'" '+(d===period?'selected':'')+'>'+(d===1?'Hari ini':d+' hari terakhir')+'</option>').join('')}</select></div>
   <div class="op-cards">
   ${card('Penerimaan bersih',net,r.missing?n(r.missing)+' transaksi perlu sinkronisasi':'Setelah biaya kanal dan pembalikan','payments','Wallet')}
   ${card('Penjualan produk',rp(r.sales),n(r.orders)+' transaksi · '+n(r.buyers)+' pembeli','orders','ShoppingBag')}
   ${card('Pengguna',n(r.users),n(r.joined)+' baru · '+n(r.active)+' masuk','customers','UserRound')}
   ${card('Kredit beredar',n(r.outstanding),n(r.holders)+' pemilik saldo saat ini','customers','Layers')}
   </div>
   <div class="ops-grid">
   ${block('Tren penjualan',chart(r))}
   ${block('Arus pembayaran',pair('Diterima dari pembeli',rp(r.cash))+pair('Termasuk isi ulang',rp(r.topups))+pair('Biaya kanal',r.missing?'Menunggu data':rp(r.fees))+pair('Refund · '+n(r.refunds),rp(r.refund_value))+pair('Bersih',net)+
   '<small>Top up dihitung saat uang masuk. Belanja kredit hanya masuk penjualan. Refund membalik penerimaan awal. Belum termasuk pajak dan biaya operasional.</small>'+(r.missing||r.pending?'<button id="sync-money">Sinkronkan transaksi</button>':''))}
   ${block('Produk terlaris',r.top.map(p=>pair(esc(p.name)+' · '+n(p.quantity)+'×',rp(p.sales))).join('')||empty('Belum ada penjualan.','ShoppingBag'))}
   ${block('Operasional',maintenance(r)+pair('Pesanan manual menunggu',n(db.stats.pending))+pair('Tagihan perlu diperiksa',n(r.pending))+pair('Saldo negatif',n(r.debt))+pair('Email Resend',status(r.ready?'Dikonfigurasi':'Belum disetel',r.ready))+pair('Drive privat',status(r.privateDrive?'Dikonfigurasi':'Belum disetel',r.privateDrive))+'<small>Email diterima penyedia '+n(r.mail.sent)+' · Antre '+n(r.mail.queued)+' · Gagal '+n(r.mail.failed)+'</small>')}
   </div>
   ${movements(r)}
   ${block('Pengembalian dana',r.refundList.map(p=>`<div class="row"><div class="name"><strong>${esc(p.email)}</strong><small>${time(p.refunded)} · ${esc(p.reference)}</small></div>${rp(p.gross)}${invoice(p.reference)}</div>`).join('')||empty('Tidak ada refund pada periode ini.','RotateCcw'))}
   <div class="section-title"><h2>Produk terbaru</h2><a href="#products">Kelola ${n(db.products.length)} produk →</a></div><section>${db.products.slice(0,5).map(p=>row(p,'products')).join('')||empty('Belum ada produk.','Package')}</section>`
  el.querySelector('select').onchange=e=>{period=+e.target.value;overview(el).catch(error)}
  const sync=el.querySelector('#sync-money')
  if(sync)sync.onclick=async()=>{
   sync.disabled=true
   try{const d=await api('admin/sync','POST',{});notify(d.count+' diperbarui · '+d.issues+' kendala.');await overview(el)}catch(e){error(e);sync.disabled=false}
  }
 }
 function customers(el){
  el.innerHTML='<form class="ops-search"><input type="search" placeholder="Nama atau email" aria-label="Nama atau email"><button>Cari</button></form><section></section>'
  let offset=0,seq=0
  const show=async()=>{
   const cur=++seq
   const {users}=await api('admin/customers?q='+encodeURIComponent(el.querySelector('input').value)+'&offset='+offset)
   if(cur!==seq)return
   el.querySelector('section').innerHTML=(users.slice(0,30).map(x=>`<div class="row"><div class="name"><strong>${esc(x.name)}</strong><small>${esc(x.email)} · ${esc(x.role)}</small><small>Daftar ${date(x.created_at)} · Masuk ${time(x.last_login)}</small></div><div>${n(x.owned)} produk<small>${n(x.credits)} kredit</small></div><b>${rp(x.cash)}<small>Total pembayaran</small></b></div>`).join('')||empty('Akun tidak ditemukan.','Search'))+
    `<div class="paginate"><button aria-label="Sebelumnya" ${offset?'':'disabled'}>‹</button><button aria-label="Berikutnya" ${users.length>30?'':'disabled'}>›</button></div>`
   el.querySelectorAll('.paginate button').forEach((b,i)=>b.onclick=()=>{offset+=i?30:-30;show().catch(error)})
  }
  el.querySelector('form').onsubmit=e=>{e.preventDefault();offset=0;show().catch(error)}
  return show()
 }
 async function downloads(el){
  const {logs}=await api((admin?'admin/':'')+'downloads')
  el.innerHTML='<p class="intro">100 permintaan terakhir · Waktu dalam WIB. “Dikirim” berarti server mulai mengirim file.</p><section>'+
   (logs.map(l=>`<div class="row"><div class="name"><strong>${esc(l.name)}</strong><small>${admin?esc(l.email)+' · ':''}${time(l.created_at)}</small></div>${status(({served:'Dikirim',error:'Gagal',revoked:'Dicabut',started:'Diproses'})[l.result],l.result==='served')}</div>`).join('')||empty('Belum ada unduhan.','Download'))+'</section>'
 }
 async function favorites(el){
  const {items}=await api('favorites')
  el.innerHTML='<section>'+(items.map(p=>`<div class="row">${pic({...p,visible:true},true)}<div class="name"><strong>${esc(p.name)}</strong><small>${esc(p.format)} · ${money(p.price)}</small></div><a href="/#item-${p.id}" class="btn primary">Lihat produk</a><button data-remove="${p.id}" aria-label="Hapus favorit ${esc(p.name)}">${ico('Trash2')}</button></div>`).join('')||empty('Simpan produk dari toko dengan ikon penanda.','Bookmark'))+'</section><a href="/#produk-digital" class="btn">Jelajahi produk</a>'
  el.querySelectorAll('[data-remove]').forEach(b=>b.onclick=async()=>{try{await api('favorites','POST',{id:+b.dataset.remove,active:false});await favorites(el)}catch(e){error(e)}})
 }
 async function profile(el){
  const u=await api('profile')
  el.innerHTML=block('Akun Google',`<p>${esc(u.name)} · ${esc(u.email)}</p><small>Bergabung ${date(u.created_at)} · Terakhir masuk ${time(u.last_login)}</small>`)+
   block('Informasi profil',`<form><label>Nama untuk invoice berikutnya<input required name="display" maxlength="70" value="${esc(u.display||u.name)}"></label><label>Organisasi (opsional)<input name="company" maxlength="100" value="${esc(u.company)}"></label><button class="btn primary">Simpan profil</button></form>`)
  el.querySelector('form').onsubmit=async e=>{e.preventDefault();try{await api('profile','POST',Object.fromEntries(new FormData(e.target)));notify('Profil tersimpan.')}catch(err){error(err)}}
 }
 async function help(el){
  const path=(admin?'admin/':'')+'tickets'
  const {tickets}=await api(path)
  const faq=[['Di mana tautan unduhan saya?','Masuk ke Koleksi dengan akun pembeli. Tautan berlaku selama akses aktif, maksimal 10 permintaan per produk dalam satu jam.'],['Apakah harus isi ulang dulu?','Pilih Bayar langsung untuk QRIS. Pakai kredit hanya jika ingin memakai saldo.'],['Tagihan saya belum lunas, padahal saldo terpotong.','Periksa transaksi di aplikasi pembayaran, lalu perbarui Pesanan. Jangan membayar ulang. Kirim nomor pesanan dan waktu pembayaran di bawah.'],['Bagaimana mendapatkan invoice?','Buka Pesanan dan pilih Invoice pada transaksi yang sudah lunas. Gunakan Cetak untuk menyimpan PDF.']]
  el.innerHTML=(admin?'':block('Pertanyaan umum',faq.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join(''))+
   block('Hubungi admin',`<form><label>Subjek<input name="subject" required maxlength="100"></label><label>Pesan<textarea name="question" rows="4" required maxlength="1500"></textarea></label><small>Jawaban muncul di sini. Jangan kirim PIN, OTP atau kata sandi.</small><button class="btn primary">Kirim tiket</button></form>`))+
   block('Tiket bantuan',tickets.map(t=>`<article class="ticket">${status(t.answer?'Dijawab':'Terbuka',!!t.answer)}<h3>#${t.id} · ${esc(t.subject)}</h3><small>${time(t.created_at)} ${admin?esc(t.email):''}</small><p>${esc(t.question)}</p>
   ${t.answer?'<p class="file-note">'+esc(t.answer)+'</p>':admin?'<form data-id="'+t.id+'"><textarea name="answer" required maxlength="2000" aria-label="Jawaban"></textarea><button>Kirim jawaban</button></form>':''}</article>`).join('')||empty('Belum ada tiket.','CircleHelp'))
  el.querySelectorAll('form').forEach(f=>f.onsubmit=async e=>{
   e.preventDefault();f.querySelector('button').disabled=true
   try{await api(path,'POST',{...Object.fromEntries(new FormData(f)),id:Number(f.dataset.id)});await help(el);notify('Pesan tersimpan.')}catch(err){error(err);f.querySelector('button').disabled=false}
  })
 }
 function count(link,total){
  if(!link)return
  link.querySelector('.unread')?.remove()
  if(total)link.insertAdjacentHTML('beforeend','<b class="unread" aria-label="'+n(total)+' belum dibaca">'+(total>99?'99+':n(total))+'</b>')
 }
 async function notifications(el){
  const {items,total}=await api('notifications')
  if(!el.isConnected)return
  count(nav.querySelector('a[href="#notifications"]'),total)
  const row=r=>{
   const refund=r.event==='refund',top=r.kind==='topup',free=r.method==='free'
   const title=refund?'Dana dikembalikan':top?'Isi ulang berhasil':free?'Produk gratis diambil':'Pembayaran berhasil'
   const sum=r.method==='credit'?n(r.gross)+' kredit':money(r.gross)
   const detail=top?n(r.units)+' kredit':esc(r.items.map(p=>p.name).join(', '))
   const open=!refund&&!top&&!r.refunded&&r.items.length?'<a class="btn" href="/dashboard/?file='+r.items[0].id+'">Buka koleksi</a>':''
   return `<article class="ticket">${r.read_at?'':status('Baru',true)}<h3>${title} · ${sum}</h3><small>${time(r.created_at)}</small><p>${detail}</p><div class="file-actions">${open}${invoice(r.reference)}</div></article>`
  }
  el.innerHTML=block('Kabar transaksi',(total?'<button id="mark-read">Tandai semua sudah dibaca</button>':'')+(items.map(row).join('')||empty('Belum ada notifikasi baru.','Mail')))
  const button=el.querySelector('#mark-read')
  if(button&&items.length)button.onclick=async()=>{
   button.disabled=true
   try{await api('notifications','POST',{through:items[0].id});await notifications(el)}catch(e){button.disabled=false;error(e)}
  }
 }
 const views={notifications,overview,customers,downloads,profile,favorites,help}
 function view(key){
  if(!views[key])return false
  const el=document.createElement('div')
  el.className='ops'
  panel.append(el)
  el.textContent='Memuat…'
  views[key](el).catch(e=>{el.textContent=e.message})
  return true
 }
 return {view,invoice,count,watch}
})()
