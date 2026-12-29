const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
const json=(data,status=200)=>Response.json(data,{headers,status})
const fail=(error,status=400)=>json({error},status)
const now=()=>Math.floor(Date.now()/1000)
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const amount=n=>Number(n).toLocaleString('id-ID')
const idr=n=>'Rp'+amount(n)
const label=r=>r.method==='credit'?amount(r.base)+' kredit':idr(r.gross)
const channel=r=>({manual:'Manual',free:'Gratis',credit:'Kredit MintTuck'}[r.method]||r.channel.toUpperCase())
const date=t=>new Date(t*1000).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'long',timeStyle:'short'})+' WIB'
export const emailReady=env=>!!(env.RESEND_API_KEY&&env.RESEND_FROM)
export function settlement(b,gross){
 const parse=x=>/^\d+(?:\.0+)?$/.test(String(x))&&Number.isSafeInteger(+x)?+x:NaN
 const net=parse(b.amount_received),fee=parse(b.total_fee)
 if(!Number.isSafeInteger(net)||!Number.isSafeInteger(fee)||net+fee!==gross)return [null,null]
 return [net,fee]
}
export async function reconcile(env,send){
 if(env.PAYMENKU_MODE!=='live'||!env.PAYMENKU_API_KEY?.startsWith('sk_live_'))return 0
 const db=env.DB
 const {results}=await db.prepare("SELECT reference,trx,gross,channel FROM invoices WHERE mode='live' AND method='paymenku' AND state IN ('paid','refunded') AND received IS NULL ORDER BY paid_at DESC LIMIT 5").all()
 let count=0
 for(const row of results){
  try{
   const r=await send('https://paymenku.com/api/v1/check-status/'+encodeURIComponent(row.reference),{headers:{Authorization:'Bearer '+env.PAYMENKU_API_KEY},redirect:'manual',signal:AbortSignal.timeout(7000)})
   if(!r.ok)continue
   const body=await r.json()
   if(body?.status!=='success')continue
   const b=body.data
   if(b?.reference_id!==row.reference||b.trx_id!==row.trx||b.is_sandbox!==false||Number(b.amount)!==row.gross||(b.payment_channel?.code??b.payment_channel)!==row.channel||!['paid','refunded'].includes(b.status))continue
   const [net,fee]=settlement(b,row.gross)
   if(net===null)continue
   const result=await db.prepare('UPDATE invoices SET received=?,fee=? WHERE reference=? AND received IS NULL').bind(net,fee,row.reference).run()
   count+=result.meta.changes
  }catch{}
 }
 return count
}
async function report(env,url){
 const days=Number(url.searchParams.get('days')||30)
 if(![1,7,30,90,365].includes(days))return fail('Rentang tidak valid.')
 const start=(Math.floor((now()+25200)/86400)-days+1)*86400-25200
 const q=(s,...args)=>args.length?env.DB.prepare(s).bind(...args):env.DB.prepare(s)
 // Recognise cash once on collection. Credit redemptions are product sales, never cash.
 const flow=`WITH movements AS (
 SELECT r.issued AS t,r.kind,r.method,r.base,r.gross,r.user_id,r.reference,r.channel,
 CASE WHEN r.method='manual' THEN r.gross WHEN r.method='paymenku' THEN i.received ELSE 0 END AS net,0 AS reversal
 FROM receipts r LEFT JOIN invoices i USING(reference) WHERE r.issued>=?
 UNION ALL
 SELECT r.refunded,r.kind,r.method,r.base,r.gross,r.user_id,r.reference,r.channel,i.received,1 FROM receipts r JOIN invoices i USING(reference) WHERE r.refunded>=?
 ) `
 const data=await env.DB.batch([
 q(flow+`SELECT
 SUM(CASE WHEN kind='product' AND reversal=0 THEN base ELSE 0 END) sales,
 SUM(kind='product' AND reversal=0 AND base>0) orders,
 SUM(kind='product' AND base=0 AND reversal=0) free,
 COUNT(DISTINCT CASE WHEN kind='product' AND reversal=0 AND base>0 THEN user_id END) buyers,
 SUM(CASE WHEN kind='topup' AND reversal=0 THEN base ELSE 0 END) topups,
 SUM(CASE WHEN method IN ('manual','paymenku') AND reversal=0 THEN gross ELSE 0 END) cash,
 SUM(CASE WHEN method='paymenku' AND reversal=0 THEN gross-net ELSE 0 END) fees,
 SUM(CASE WHEN reversal=1 THEN -net ELSE net END) net,
 SUM(net IS NULL) missing,SUM(reversal) refunds,SUM(reversal*gross) refund_value FROM movements`,start,start),
 q(flow+`SELECT date(t+25200,'unixepoch') day,SUM(CASE WHEN kind='product' AND reversal=0 THEN base ELSE 0 END) sales,
 SUM(CASE WHEN reversal=1 THEN -net ELSE net END) net,SUM(net IS NULL) missing FROM movements GROUP BY day ORDER BY day`,start,start),
 q('SELECT COUNT(*) users,SUM(created_at>=?) joined,SUM(last_login>=?) active FROM users',start,start),
 q(`SELECT SUM(max(balance,0)) outstanding,SUM(min(balance,0)) debt, SUM(balance>0) holders FROM (SELECT SUM(delta) balance FROM credit_log WHERE mode='live' GROUP BY user_id)`),
 q(`SELECT r.reference,r.refunded,r.email,r.gross,r.kind FROM receipts r WHERE refunded>=? ORDER BY refunded DESC LIMIT 100`,start),
 q(`SELECT json_extract(j.value,'$.id') product_id,MAX(json_extract(j.value,'$.name')) name,COUNT(*) quantity,SUM(json_extract(j.value,'$.price')) sales
 FROM receipts r,json_each(r.items) j WHERE r.issued>=? AND r.kind='product' AND r.refunded IS NULL GROUP BY product_id ORDER BY sales DESC LIMIT 8`,start),
 q(`SELECT SUM(sent_at IS NOT NULL) sent,SUM(sent_at IS NULL AND attempts<5 AND created_at>unixepoch()-86400) queued,SUM(sent_at IS NULL AND (attempts>=5 OR created_at<=unixepoch()-86400)) failed FROM mail_queue`),
 q(`SELECT count(*) pending FROM invoices WHERE mode='live' AND state IN ('creating','review')`),
 q(flow+`SELECT reference,channel,method,t,kind,gross,net,reversal FROM movements WHERE method IN ('manual','paymenku') ORDER BY t DESC,reversal DESC,reference DESC LIMIT 100`,start,start)
 ])
 return json({start,days,movements:data[8].results,...data[0].results[0],series:data[1].results,...data[2].results[0],...data[3].results[0],refundList:data[4].results,top:data[5].results,mail:data[6].results[0],...data[7].results[0],ready:emailReady(env),privateDrive:!!env.DRIVE_SERVICE_ACCOUNT_JSON})
}
function invoice(r){
 const currency=n=>r.method==='credit'?amount(n)+' kredit':idr(n)
 const items=JSON.parse(r.items)
 const rows=items.map(i=>`<tr><td>${safe(i.name)}</td><td>${currency(i.price)}</td></tr>`).join('')
 return new Response(`<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Invoice ${safe(r.reference)} · MintTuck</title>
 <style>body{background:#f3f2fa;font:16px/1.5 system-ui;color:#1d192e;margin:0;padding:5vw 4vw;overflow-wrap:anywhere}main{max-width:730px;margin:auto;background:white;border-radius:24px;padding:5vw}header,footer{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}strong{font-size:26px;letter-spacing:-1px}b{color:#5534b4}h1{font-size:36px;margin:32px 0 0}small{color:#55516a}table{border-collapse:collapse;width:100%;margin:25px 0}th,td{text-align:left;border-bottom:1px solid #ddd;padding:14px 0}th:last-child,td:last-child{text-align:right}button{border:0;padding:14px 20px;background:#d4ff3f;border-radius:30px;cursor:pointer;font-weight:bold}a{color:#5635bf}@media print{body,main{padding:0;background:white}footer{display:none}}</style></head>
 <body><main><header><strong>MintTuck</strong><b>${r.refunded?'Dana dikembalikan':r.method==='free'?'Gratis':'Lunas'}</b></header>
 <h1>Invoice</h1><small>${safe(r.reference)}<br>${date(r.issued)}</small>
 <p>${safe(r.buyer)}<br>${safe(r.email)}</p>Metode pembayaran · ${safe(channel(r))}
 <table><thead><tr><th>Rincian</th><th>Jumlah</th></tr></thead><tbody>${rows||'<tr><td>Isi ulang '+amount(r.units)+' kredit</td><td>'+idr(r.base)+'</td></tr>'}
 ${r.gross>r.base?'<tr><td>Biaya kanal</td><td>'+idr(r.gross-r.base)+'</td></tr>':''}<tr><th>Total</th><th>${label(r)}</th></tr></tbody></table>
 ${r.refunded?'<p>Pengembalian penuh · '+date(r.refunded)+'</p>':''}
 <footer><a href="/dashboard/#history">Riwayat pesanan</a><button type="button">Cetak / Simpan PDF</button></footer></main><script src="/invoice.js"></script></body></html>`,
 {headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}})
}

export async function deliver(env,send){
 if(!emailReady(env))return
 const q=s=>env.DB.prepare(s)
 const {results}=await q(`SELECT m.id FROM mail_queue m WHERE sent_at IS NULL AND attempts<5 AND next_at<=unixepoch()
 AND created_at>unixepoch()-86400 ORDER BY id LIMIT 4`).all()
 for(const {id} of results){
  const job=await q(`UPDATE mail_queue SET attempts=attempts+1,next_at=unixepoch()+300 WHERE id=? AND sent_at IS NULL AND next_at<=unixepoch() RETURNING *`).bind(id).first()
  if(!job)continue
  const r=await q('SELECT * FROM receipts WHERE reference=?').bind(job.reference).first()
  if(r.refunded&&job.event==='receipt'){
   await q("UPDATE mail_queue SET attempts=5,error='refunded' WHERE id=?").bind(id).run()
   continue
  }
  const title=r.refunded?'Dana dikembalikan':r.kind==='topup'?'Isi ulang berhasil':r.method==='free'?'Produk tersedia':'Pembayaran berhasil'
  const details=r.refunded?'Pengembalian penuh telah dicatat.':r.kind==='topup'?amount(r.units)+' kredit masuk ke akunmu.':
   JSON.parse(r.items).map(i=>i.name+'\n'+env.APP_ORIGIN+'/dashboard/?file='+i.id).join('\n\n')
  const text=[title+' · '+label(r),details,'Invoice '+r.reference+'\n'+env.APP_ORIGIN+'/api/invoice/'+r.reference,'Masuk dengan akun Google pemilik pesanan.\nMintTuck'].join('\n\n')
  let status='network'
  try{
   const res=await send('https://api.resend.com/emails',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'minttuck/'+job.reference+'/'+job.event},
    body:JSON.stringify({from:env.RESEND_FROM,to:[r.email],subject:'MintTuck · '+title,text})})
   status=res.status
   if(res.ok&&(await res.json()).id){
    await q('UPDATE mail_queue SET sent_at=unixepoch(),error=NULL WHERE id=?').bind(id).run()
    continue
   }
  }catch{}
  await q('UPDATE mail_queue SET next_at=unixepoch()+?,error=? WHERE id=?').bind(60*2**job.attempts,String(status),id).run()
 }
}
export async function operations(req,env,user,send){
 const u=new URL(req.url),path=u.pathname,admin=user?.role==='admin',get=req.method==='GET'
 const ref=path.match(/^\/api\/invoice\/(MT-[\da-f-]{1,60})$/i)?.[1]
 if(!user){
  if(ref&&get&&req.headers.get('accept')?.includes('text/html'))return new Response(null,{status:302,headers:{...headers,Location:'/dashboard/?invoice='+ref+'#history'}})
  return fail('Masuk dengan Google.',401)
 }
 if(path.startsWith('/api/admin/')&&!admin)return fail('Khusus admin.',403)
 const q=(s,...a)=>a.length?env.DB.prepare(s).bind(...a):env.DB.prepare(s)
 const rows=async(...args)=>(await q(...args).all()).results
 const uid=user.id
 if(get){
  if(ref){
   const r=await q('SELECT * FROM receipts WHERE reference=? AND (user_id=? OR ?=1)',ref,uid,Number(admin)).first()
   return r?invoice(r):fail('Invoice tidak tersedia.',404)
  }
  if(path==='/api/admin/report')return report(env,u)
  if(path==='/api/admin/customers'){
   const search='%'+(u.searchParams.get('q')||'').trim().slice(0,90)+'%'
   const offset=Math.max(0,parseInt(u.searchParams.get('offset'))||0)
   return json({users:await rows(`SELECT u.email,u.role,COALESCE(NULLIF(p.display,''),u.name) name,u.created_at,u.last_login,
    (SELECT COUNT(*) FROM orders WHERE user_id=u.id AND status='approved') owned,
    (SELECT COALESCE(SUM(delta),0) FROM credit_log WHERE user_id=u.id AND mode='live') credits,
    (SELECT COALESCE(SUM(gross),0) FROM receipts WHERE user_id=u.id AND method IN ('paymenku','manual') AND refunded IS NULL) cash
    FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.email LIKE ? OR u.name LIKE ? OR p.display LIKE ?
    ORDER BY u.last_login DESC,u.id LIMIT 31 OFFSET ?`,search,search,search,offset)})
  }
  if(path==='/api/notifications'){
   const unread=await q('SELECT COUNT(*) AS total FROM receipts r JOIN mail_queue m ON r.reference=m.reference WHERE r.user_id=? AND m.read_at IS NULL',uid).first()
   if(u.searchParams.has('count'))return json(unread)
   const items=await rows(`SELECT m.id,m.created_at,m.event,m.read_at,r.reference,r.kind,r.gross,r.method,r.units,r.refunded,r.items
    FROM receipts r JOIN mail_queue m ON r.reference=m.reference WHERE r.user_id=? ORDER BY m.id DESC LIMIT 100`,uid)
   return json({...unread,items:items.map(r=>({...r,items:JSON.parse(r.items)}))})
  }
  if(path==='/api/profile')return json(await q(`SELECT u.email,u.name,u.created_at,u.last_login,p.display,p.company FROM users u LEFT JOIN profiles p ON u.id=p.user_id WHERE u.id=?`,uid).first())
  if(path==='/api/favorites')return json({items:await rows(`SELECT p.id,p.name,p.price,p.format,p.revision,p.thumbnail IS NOT NULL has_image FROM favorites f JOIN products p ON p.id=f.product_id WHERE f.user_id=? AND p.status='published' ORDER BY f.created_at DESC,f.rowid DESC`,uid)})
  if(path==='/api/downloads'||path==='/api/admin/downloads'){
   const all=path.startsWith('/api/admin/')
   return json({logs:await rows(`SELECT d.created_at,d.result,p.name,u.email FROM downloads d JOIN products p ON d.product_id=p.id JOIN users u ON d.user_id=u.id `+(all?'':'WHERE d.user_id=? ')+`ORDER BY d.id DESC LIMIT 100`,...(all?[]:[uid]))})
  }
  if(path==='/api/tickets'||path==='/api/admin/tickets'){
   const all=path.startsWith('/api/admin/')
   return json({tickets:await rows('SELECT t.*,u.email FROM tickets t JOIN users u ON u.id=t.user_id '+(all?'':'WHERE t.user_id=? ')+'ORDER BY (t.answer IS NULL) DESC,t.updated_at DESC LIMIT 100',...(all?[]:[uid]))})
  }
 }
 if(req.method!=='POST')return fail('Tidak ditemukan.',404)
 if(req.headers.get('Origin')!==env.APP_ORIGIN||req.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail('Origin',403)
 const raw=await req.text()
 if(raw.length>8000)return fail('Data terlalu besar.')
 let b
 try{b=JSON.parse(raw)}catch{return fail('Data tidak valid.')}
 const str=(k,n)=>typeof b?.[k]==='string'&&b[k].length<=n?b[k].trim():''
 if(path==='/api/notifications'&&Number.isSafeInteger(b?.through)){
  await q('UPDATE mail_queue SET read_at=? WHERE id<=? AND read_at IS NULL AND reference IN (SELECT reference FROM receipts WHERE user_id=?)',now(),b.through,uid).run()
  return json({ok:true})
 }
 if(path==='/api/admin/sync')return json({count:await reconcile(env,send)})
 if(path==='/api/profile'){
  if(!str('display',70)||typeof b.company!=='string'||b.company.length>100)return fail('Periksa nama dan organisasi.')
  await q('INSERT INTO profiles VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET display=excluded.display,company=excluded.company,updated_at=excluded.updated_at',uid,str('display',70),str('company',100),now()).run()
  return json({ok:true})
 }
 if(path==='/api/favorites'&&Number.isSafeInteger(b?.id)&&typeof b.active==='boolean'){
  if(b.active){
   const item=await q("INSERT INTO favorites SELECT ?,id,? FROM products WHERE id=? AND status='published' ON CONFLICT(user_id,product_id) DO UPDATE SET created_at=excluded.created_at RETURNING product_id",uid,now(),b.id).first()
   if(!item)return fail('Produk tidak tersedia.',404)
  }else await q('DELETE FROM favorites WHERE user_id=? AND product_id=?',uid,b.id).run()
  return json({ok:true})
 }
 if(path==='/api/tickets'&&str('subject',100)&&str('question',1500)){
  const ticket=await q('INSERT INTO tickets(user_id,subject,question,created_at,updated_at) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM tickets WHERE user_id=? AND created_at>?)<5 RETURNING id',uid,str('subject',100),str('question',1500),now(),now(),uid,now()-3600).first()
  return ticket?json(ticket,201):fail('Batas lima tiket per jam tercapai.',429)
 }
 if(path==='/api/admin/tickets'&&str('answer',2000)&&Number.isSafeInteger(b.id)){
  const ticket=await q('UPDATE tickets SET answer=?,updated_at=? WHERE id=? AND answer IS NULL RETURNING id',str('answer',2000),now(),b.id).first()
  return ticket?json(ticket):fail('Tiket sudah dijawab.',409)
 }
 return fail('Periksa data formulir.')
}
