import {settlement} from './operations.mjs'
const api='https://paymenku.com/api/v1'
const packages=[
 {id:'starter',price:1000,units:1050},
 {id:'mini',price:10000,units:11000},
 {id:'plus',price:25000,units:30000},
 {id:'max',price:50000,units:65000}
]
const now=()=>Math.floor(Date.now()/1000)
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
const error=(message,status=400)=>reply({error:message},status)
const sandbox=env=>env.PAYMENKU_MODE==='sandbox'
export function billingMode(env){
 const mode=env.PAYMENKU_MODE
 if(!['live','sandbox'].includes(mode)||!env.PAYMENKU_WEBHOOK_SECRET||!env.PAYMENKU_API_KEY?.startsWith(sandbox(env)?'sk_test_':'sk_live_'))return 'off'
 return mode
}
const idr=x=>/^\d+(?:\.0+)?$/.test(String(x))&&Number.isSafeInteger(Number(x))?Number(x):NaN
const publicBill=p=>({reference:p.reference,state:p.state,kind:p.kind,method:p.method,base:p.base,gross:p.gross,units:p.units,label:p.label,created_at:p.created_at,mode:p.mode,channel:p.channel,pay_url:p.state==='pending'?p.pay_url:null})
const sumSql='SELECT COALESCE(SUM(delta),0) AS balance FROM credit_log WHERE user_id=? AND mode=?'
async function gateway(env,send,path,data){
 const headers={Authorization:'Bearer '+env.PAYMENKU_API_KEY,'Content-Type':'application/json'}
 if(data)headers['Idempotency-Key']=data.reference_id
 const r=await send(api+path,{method:data?'POST':'GET',headers,body:data?JSON.stringify(data):undefined,redirect:'manual',signal:AbortSignal.timeout(12000)})
 const body=await r.json().catch(()=>null)
 return {ok:r.ok&&body?.status==='success',status:r.status,data:body?.data}
}
async function channels(env,send){
 const res=await gateway(env,send,'/payment-channels')
 if(!res.ok||!Array.isArray(res.data))throw Error('provider')
 return res.data.filter(c=>c.code&&c.name&&!/ovo/i.test(c.code+' '+c.name)).map(c=>({
   code:c.code,name:c.name,min:Math.max(1000,Number(c.min_amount)||1000),max:Number(c.max_amount)||Number.MAX_SAFE_INTEGER
 }))
}
function paymentLink(p,data,lookup=false){
 if(!data||data.reference_id!==p.reference||data.status!=='pending')return null
 const amount=idr(data.amount),test=p.mode==='sandbox'
 if(!Number.isSafeInteger(amount)||amount<p.base||typeof data.trx_id!=='string'||!data.trx_id.startsWith(test?'SBOX':'IDP'))return null
 const channel=data.payment_channel?.code??data.payment_channel
 if((lookup||channel!=null)&&channel!==p.channel)return null
 if((lookup||data.is_sandbox!=null)&&data.is_sandbox!==test)return null
 let dest
 try{dest=new URL(data.pay_url)}catch{return null}
 if(dest.origin!=='https://paymenku.com'||dest.username||dest.password||dest.pathname!=='/pay/'+data.trx_id)return null
 if(test){
  const simulator=data.simulator_url||data.payment_info?.simulator_url
  if(simulator)try{
   const link=new URL(simulator)
   if(link.origin===dest.origin&&!link.username&&!link.password)dest=link
  }catch{}
 }
 return {trx:data.trx_id,url:dest.href,amount}
}
async function sendBill(env,send,user,p,resume=false){
 if(p.state!=='creating')return reply(publicBill(p))
 const query=env.DB.prepare.bind(env.DB)
 const lookup=()=>gateway(env,send,'/check-status/'+encodeURIComponent(p.reference))
 const waiting=()=>error('Tagihan belum terkonfirmasi. Lanjutkan transaksi yang sama dari riwayat.',503)
 let link
 if(resume){
  const prior=await lookup()
  if(prior.ok)link=paymentLink(p,prior.data,true)
  if(!link&&prior.status!==404)return waiting()
 }
 if(!link){
  if(now()-p.created_at>23*3600)return error('Transaksi perlu diperiksa admin. Jangan membuat pembayaran kedua.',409)
  const res=await gateway(env,send,'/transaction/create',{
   channel_code:p.channel,amount:p.base,reference_id:p.reference,customer_name:user.name,
   customer_email:user.email,return_url:env.APP_ORIGIN+(p.kind==='product'&&p.mode==='live'?'/dashboard/#history':'/dashboard/#credit')
  }).catch(()=>null)
  link=res?.ok&&paymentLink(p,res.data)
  if(!link){
   // A partial create response or timeout can still leave a valid invoice at Paymenku.
   const check=await lookup()
   link=check.ok&&paymentLink(p,check.data,true)
   if(!link&&check.status===404&&[400,401,403,404,422].includes(res?.status)){
    await query("UPDATE invoices SET state='failed',updated_at=? WHERE reference=? AND state='creating'").bind(now(),p.reference).run()
    return error('Paymenku menolak transaksi. Periksa konfigurasi, kanal dan nominal.',422)
   }
   if(!link)return waiting()
  }
 }
 const saved=await query("UPDATE invoices SET state='pending',trx=?,pay_url=?,gross=?,updated_at=? WHERE reference=? AND state='creating' RETURNING *")
  .bind(link.trx,link.url,link.amount,now(),p.reference).first()
 return reply(publicBill(saved||await query('SELECT * FROM invoices WHERE reference=?').bind(p.reference).first()))
}
async function verify(req,secret,raw){
 const ts=req.headers.get('X-PaymenKu-Timestamp'),sig=req.headers.get('X-PaymenKu-Signature')
 if(!/^\d{10}$/.test(ts)||Math.abs(now()-Number(ts))>300||!/^[0-9a-f]{64}$/i.test(sig))return false
 const enc=new TextEncoder()
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify'])
 const prefix=enc.encode(ts+'.'),msg=new Uint8Array(prefix.length+raw.byteLength)
 msg.set(prefix);msg.set(new Uint8Array(raw),prefix.length)
 return crypto.subtle.verify('HMAC',key,Uint8Array.from(sig.match(/../g),s=>parseInt(s,16)),msg)
}
async function webhook(req,env,mode){
 if(req.method!=='POST')return error('POST only',405)
 if(mode==='off')return error('Gateway nonaktif.',503)
 if(Number(req.headers.get('Content-Length'))>65536)return error('Payload',413)
 const raw=await req.arrayBuffer()
 if(raw.byteLength>65536||!await verify(req,env.PAYMENKU_WEBHOOK_SECRET,raw))return error('Signature',401)
 const b=JSON.parse(new TextDecoder().decode(raw))
 if(b?.event!=='payment.status_updated'||b.is_sandbox!==(mode==='sandbox')||typeof b.reference_id!=='string'||!b.trx_id)return error('Event',400)
 const row=await env.DB.prepare("SELECT * FROM invoices WHERE reference=? AND mode=? AND method='paymenku'").bind(b.reference_id,mode).first()
 if(!row)return error('Reference',404)
 if(row.state==='creating')return error('Retry',503)
 if(row.trx!==b.trx_id||row.gross!==idr(b.amount)||row.channel!==b.payment_channel)return error('Mismatch',409)
 const status=b.status
 if(!['paid','pending','cancelled','failed','expired','refunded'].includes(status))return error('Status',400)
 // A verified payment retry may fill a missing fee, never repeat fulfilment.
 if(status==='paid'&&row.state==='paid'&&row.received==null){
  const [net,fee]=settlement(b,row.gross)
  if(net!==null)await env.DB.prepare("UPDATE invoices SET received=?,fee=? WHERE reference=? AND received IS NULL").bind(net,fee,row.reference).run()
 }
 if(status==='pending'||row.state===status||row.state==='refunded')return reply({ok:true})
 if(row.state==='paid'&&status!=='refunded')return reply({ok:true})
 // An unexpected late settlement requires reconciliation. Never issue twice.
 let next=status
 if(row.state!=='pending'&&row.state!=='paid'){
  if(status!=='paid')return reply({ok:true})
  next='review'
 }
 if(status==='refunded'&&row.state!=='paid')next='review'
 // Validate the reserved revision and grant access in a single statement.
 const [net,fee]=status==='paid'?settlement(b,row.gross):[null,null]
 const effect=await env.DB.prepare(`UPDATE invoices SET state=CASE
   WHEN ?='paid' AND kind='product' AND EXISTS (
    SELECT 1 FROM invoice_items i JOIN products p ON i.product_id=p.id WHERE i.reference=invoices.reference
    AND (p.status<>'published' OR p.revision<>i.revision OR p.price<>i.price)
   ) THEN 'review' ELSE ? END,updated_at=?,received=COALESCE(?,received),fee=COALESCE(?,fee)
   WHERE reference=? AND state=?`).bind(next,next,now(),net,fee,row.reference,row.state).run()
 if(!effect.meta.changes)return error('Retry',503)
 return reply({ok:true})
}
async function create(env,user,send,mode,b){
 const db=env.DB
 if(!['paymenku','credit'].includes(b.method)||typeof b.key!=='string'||!/^[a-zA-Z0-9-]{16,80}$/.test(b.key))return error('Permintaan tidak valid.')
 const intent=JSON.stringify([b.method,b.method==='credit'?null:b.channel,b.pack,
  Array.isArray(b.items)?b.items.map(i=>[i?.id,i?.price,i?.revision]):null])
 const previous=await db.prepare('SELECT * FROM invoices WHERE user_id=? AND request_key=? AND mode=?').bind(user.id,b.key,mode).first()
 if(previous&&previous.intent!==intent)return error('Permintaan berubah. Periksa riwayat transaksi.',409)
 if(previous)return sendBill(env,send,user,previous,true)
 const pack=b.pack&&packages.find(p=>p.id===b.pack)
 const items=[]
 let base,units=0,label
 if(b.pack){
  if(!pack||b.method!=='paymenku'||b.items?.length)return error('Paket tidak valid.')
  base=pack.price;units=pack.units;label=units.toLocaleString('id-ID')+' kredit'
 }else{
  if(!Array.isArray(b.items)||!b.items.length||b.items.length>40)return error('Pilih 1 sampai 40 produk.')
  const ids=b.items.map(i=>i?.id)
  if(new Set(ids).size!==ids.length||!ids.every(Number.isSafeInteger))return error('Daftar produk tidak valid.')
  const ps=(await db.prepare("SELECT id,name,price,revision FROM products WHERE status='published' AND id IN ("+ids.map(()=>'?').join(',')+")").bind(...ids).all()).results
  for(const input of b.items){
   const p=ps.find(x=>x.id===input.id)
   if(!p||p.price!==input.price||p.revision!==input.revision)return error('Harga atau produk berubah. Muat ulang toko.',409)
   items.push(p)
  }
  base=items.reduce((a,p)=>a+p.price,0)
  if(!base)return error('Gunakan Ambil gratis.')
  label=items[0].name+(items.length>1?' + '+(items.length-1)+' produk':'')
 }
 const credit=b.method==='credit',channel=credit?'credit':b.channel
 if(!credit){
  const active=await channels(env,send)
  if(!active.some(c=>c.code===channel&&base>=c.min&&base<=c.max))return error('Pilih kanal yang sesuai dengan nominal.')
 }
 const stamp=now(),ref='MT-'+crypto.randomUUID()
 const batch=[db.prepare(`INSERT INTO invoices(reference,user_id,mode,request_key,intent,kind,method,channel,base,units,label,state,created_at,updated_at)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,'creating',?,?)`).bind(ref,user.id,mode,b.key,intent,pack?'topup':'product',b.method,channel,base,units,label,stamp,stamp)]
 for(const p of items){
  // The NOT NULL guard and unique reservation run in the same D1 transaction.
  batch.push(db.prepare(`INSERT INTO invoice_items(reference,user_id,mode,product_id,name,price,revision)
    VALUES(?,?,?,(SELECT id FROM products WHERE id=? AND status='published' AND revision=? AND price=?
     AND NOT EXISTS(SELECT 1 FROM orders WHERE user_id=? AND product_id=? AND status<>'rejected')),?,?,?)`)
   .bind(ref,user.id,mode,p.id,p.revision,p.price,user.id,p.id,p.name,p.price,p.revision))
 }
 if(credit)batch.push(db.prepare("UPDATE invoices SET state='paid',gross=base WHERE reference=? AND state='creating'").bind(ref))
 await db.batch(batch)
 const saved=await db.prepare('SELECT * FROM invoices WHERE reference=?').bind(ref).first()
 return sendBill(env,send,user,saved)
}
export async function billing(req,env,user,send){
 const path=new URL(req.url).pathname,mode=billingMode(env),db=env.DB
 try{
  if(path==='/api/paymenku/webhook')return await webhook(req,env,mode)
  if(!user)return error('Masuk dengan Google.',401)
  const enabled=mode==='live'||(mode==='sandbox'&&user.role==='admin')
  const scope=enabled?mode:'live'
  if(path==='/api/billing'&&req.method==='GET'){
   const data=await db.batch([
    db.prepare(sumSql).bind(user.id,scope),
    db.prepare(`SELECT i.*, (SELECT json_group_array(product_id) FROM invoice_items WHERE reference=i.reference AND reserved=1) AS reserved_ids
      FROM invoices i WHERE i.user_id=? AND i.mode=? ORDER BY i.rowid DESC LIMIT 50`).bind(user.id,scope),
    db.prepare('SELECT l.delta,l.event,l.created_at,i.label FROM credit_log l JOIN invoices i ON l.reference=i.reference WHERE l.user_id=? AND l.mode=? ORDER BY l.id DESC LIMIT 50').bind(user.id,scope)
   ])
   return reply({mode:enabled?mode:'off',packages,balance:data[0].results[0].balance,bills:data[1].results.map(p=>({...publicBill(p),reservedIds:JSON.parse(p.reserved_ids||'[]')})),ledger:data[2].results})
  }
  if(path==='/api/billing/admin'&&req.method==='GET'){
   if(user.role!=='admin')return error('Khusus admin.',403)
   const result=await db.prepare('SELECT i.*,u.email FROM invoices i JOIN users u ON u.id=i.user_id ORDER BY i.rowid DESC LIMIT 100').all()
   return reply({mode,apiKey:!!env.PAYMENKU_API_KEY,webhookSecret:!!env.PAYMENKU_WEBHOOK_SECRET,
    callback:env.APP_ORIGIN+'/api/paymenku/webhook',bills:result.results.map(p=>({...publicBill(p),email:p.email,trx:p.trx,pay_url:null}))})
  }
  if(!enabled)return error('Paymenku belum aktif.',503)
  if(path==='/api/billing/channels'&&req.method==='GET')return reply({channels:await channels(env,send)})
  if(req.method!=='POST')return error('Metode tidak tersedia.',405)
  if(req.headers.get('origin')!==env.APP_ORIGIN||req.headers.get('Content-Type')?.split(';')[0]!=='application/json')return error('Origin',403)
  if(Number(req.headers.get('Content-Length'))>16000)return error('Payload',413)
  const b=await req.json()
  if(!b||b.mode!==mode)return error('Mode pembayaran berubah. Muat ulang.',409)
  if(path==='/api/billing/checkout')return await create(env,user,send,mode,b)
  if(path==='/api/billing/resume'&&typeof b.reference==='string'){
   const p=await db.prepare("SELECT * FROM invoices WHERE reference=? AND user_id=? AND mode=? AND method='paymenku'").bind(b.reference,user.id,mode).first()
   if(!p)return error('Invoice tidak ditemukan.',404)
   return await sendBill(env,send,user,p,true)
  }
  return error('Tidak ditemukan.',404)
 }catch(e){
  if(/credit_low/.test(e.message))return error('Kredit tidak cukup. Isi ulang atau bayar langsung.',409)
  if(/constraint|ownership_conflict/i.test(e.message))return error('Cek koleksi dan invoice. Produk sudah dipesan atau sedang diproses.',409)
  if(e instanceof SyntaxError)return error('Data tidak valid.')
  return error('Transaksi belum terkonfirmasi. Periksa riwayat transaksi sebelum mencoba lagi.',503)
 }
}
