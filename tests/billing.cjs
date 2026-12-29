// Node 24, Miniflare and esbuild. Every outbound request is intercepted.
const {Miniflare,convertV4MiniflareOptions,Response:MFResponse}=require('miniflare')
const {buildSync}=require('esbuild')
const {test}=require('node:test')
const {readFileSync}=require('fs')
const {createHash,createHmac,randomUUID}=require('crypto')
const assert=require('node:assert/strict')
const origin='https://minttuck.test',secret='test-only'
const script=buildSync({entryPoints:['worker/index.mjs'],bundle:true,format:'esm',write:false}).outputFiles[0].text
for(const mode of ['live','sandbox','off'])test('Hybrid checkout / '+mode, async t=>{
 const sandbox=mode==='sandbox',key=sandbox?'sk_test_fake':'sk_live_fake'
 const calls=new Map()
 let partial=false,lookups=0,invalidLookup=false
 const worker={name:'test',modules:true,compatibilityDate:'2026-01-01',script,
  bindings:{APP_ORIGIN:origin,PAYMENKU_MODE:mode,PAYMENKU_API_KEY:key,PAYMENKU_WEBHOOK_SECRET:secret},d1Databases:['DB'],
  outboundService:async req=>{
   assert.equal(req.headers.get('Authorization'),'Bearer '+key)
   if(req.url==='https://paymenku.com/api/v1/payment-channels')return MFResponse.json({status:'success',data:[{code:'qris',name:'QRIS',min_amount:1000,max_amount:10000000}]})
   if(req.url.startsWith('https://paymenku.com/api/v1/check-status/')){
    lookups++
    const data=calls.get(req.url.split('/').pop())
    assert.equal(req.method,'GET')
    return MFResponse.json({status:'success',data:{...data,is_sandbox:sandbox,payment_channel:{code:invalidLookup?'other':'qris'}}})
   }
   assert.equal(req.url,'https://paymenku.com/api/v1/transaction/create')
   const b=await req.json(),id=b.reference_id
   assert.equal(req.headers.get('Idempotency-Key'),id)
   assert.equal(b.return_url,origin+(!sandbox&&[6000,12000].includes(b.amount)?'/dashboard/#history':'/dashboard/#credit'))
   assert.equal(b.channel_code,'qris')
   const trx_id=calls.get(id)?.trx_id||(sandbox?'SBOX':'IDP')+(calls.size+1)
   const data={trx_id,reference_id:id,status:'pending',amount:(b.amount===1000?1000:b.amount+305)+'.00',pay_url:'https://paymenku.com/pay/'+trx_id}
   calls.set(id,data)
   if(partial)return MFResponse.json({status:'success',data:{trx_id,pay_url:data.pay_url}})
   return MFResponse.json({status:'success',data})
  }}
 const mf=new Miniflare(convertV4MiniflareOptions({workers:[worker]}))
 t.after(()=>mf.dispose())
 const db=await mf.getD1Database('DB')
 for(const file of ['0001_google','0002_catalog','0003_payments','0004_operations','0005_reliability','0006_alerts']){
  const parts=readFileSync('migrations/'+file+'.sql','utf8').split(file>='0003'?/(?=^(?:CREATE|ALTER|UPDATE|INSERT) )/m:';')
  for(const stmt of parts.filter(v=>v.trim()))await db.prepare(stmt).run()
 }
 for(const user of ['admin','user']){
  await db.prepare('INSERT INTO users VALUES(?,?,?,?,1,1,?)').bind(user,user,user+'@example.org',user,user).run()
  await db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(createHash('sha256').update(user).digest('base64url'),user,Math.floor(Date.now()/1000)+600).run()
 }
 for(let i=1;i<=6;i++)await db.prepare("INSERT INTO products(subcategory_id,name,description,format,price,license,status,position,drive_url,updated_at) VALUES(40,?,'test','SVG',?,'test','published',?,'https://drive.google.com/file/d/example/view',1)").bind('Kaos '+i,i===6?0:6000,i).run()
 const call=async(path='billing',body,user='admin',headers={})=>{
  const r=await mf.dispatchFetch(origin+'/api/'+path,{method:body?'POST':'GET',headers:{Origin:origin,Cookie:'__Host-mt_session='+user,'Content-Type':'application/json',...headers},body:body&&JSON.stringify(body)})
  return {status:r.status,...await r.json()}
 }
 const checkout=(b,user)=>call('billing/checkout',{mode,method:'paymenku',channel:'qris',key:randomUUID(),...b},user)
 const notify=(p,overrides={},sign=secret,age=0)=>{
  const b={...calls.get(p.reference),event:'payment.status_updated',status:'paid',payment_channel:'qris',is_sandbox:sandbox,...overrides}
  const ts=String(Math.floor(Date.now()/1000)-age)
  return call('paymenku/webhook',b,'',{'X-PaymenKu-Timestamp':ts,'X-PaymenKu-Signature':createHmac('sha256',sign).update(ts+'.'+JSON.stringify(b)).digest('hex')})
 }
 const items=(...ids)=>ids.map(id=>({id,price:6000,revision:1}))
 const spend=(...ids)=>checkout({method:'credit',items:items(...ids)})
 assert.equal((await call('billing',undefined,'')).status,401)
 assert.equal((await call('billing/admin',undefined,'user')).status,403)
 assert.equal((await call('billing/admin')).mode,mode)
 assert.equal((await call('orders',{product_id:6,price:0,revision:1})).status,'approved')
 if(mode==='off'){
  assert.equal((await checkout({pack:'mini'})).status,503)
  assert.equal((await call('orders',{product_id:1,price:6000,revision:1})).status,'pending')
  return
 }
 if(sandbox)assert.equal((await checkout({pack:'mini'},'user')).status,503)
 assert.equal((await call('orders',{product_id:1,price:6000,revision:1})).status,409)
 assert.equal((await checkout({items:[{id:1,price:5,revision:1}]})).status,409)
 assert.equal((await spend(1)).status,409)
 assert.equal((await call()).bills.length,0)
 const order={pack:'mini',key:randomUUID()}
 const top=await checkout(order)
 assert.equal(top.state,'pending',JSON.stringify(top))
 assert.equal(top.gross,10305)
 assert.equal((await checkout(order)).reference,top.reference)
 assert.equal((await checkout({...order,pack:'max'})).status,409)
 assert.equal(calls.size,1)
 assert.equal((await notify(top,{},'bad')).status,401)
 assert.equal((await notify(top,{},secret,600)).status,401)
 assert.equal((await notify(top,{is_sandbox:!sandbox})).status,400)
 assert.equal((await notify(top,{amount:10000})).status,409)
 assert.equal((await notify(top,{trx_id:'other'})).status,409)
 assert.equal((await call()).balance,0)
 assert.equal((await notify(top,{amount_received:'10000.00',total_fee:'305.00'})).status,200)
 assert.equal((await notify(top)).status,200)
 assert.equal((await call()).balance,11000)
 const race=await Promise.all([spend(1),spend(2)])
 assert.equal(race.filter(x=>x.state==='paid').length,1,JSON.stringify(race))
 assert.equal((await call()).balance,5000)
 assert.equal((await call('library')).orders.length,sandbox?1:2)
 await db.prepare("UPDATE products SET drive_url='minttuck:sales-csv-v1' WHERE id=3").run()
 const download=(user='admin')=>mf.dispatchFetch(origin+'/api/download/3',{headers:{Cookie:'__Host-mt_session='+user}})
 partial=true
 const p=await checkout({items:items(3,4)})
 assert.equal(p.state,'pending')
 assert.equal(lookups,1)
 assert.deepEqual((await call()).bills.find(x=>x.reference===p.reference).reservedIds.sort(),[3,4])
 const history=async (user='admin')=>(await call('library?history=1',undefined,user)).history
 const entry=async bill=>(await history()).find(x=>x.reference===bill.reference)
 const pending=await entry(p)
 assert.equal((await history('user')).length,0)
 assert.equal((await history()).filter(x=>x.method==='free').length,1)
 if(sandbox)assert.equal(pending,undefined)
 else{
  assert.equal(pending.pay_url,p.pay_url)
  assert.equal(pending.items.length,2)
  assert.equal((await entry(top)).kind,'topup')
  assert.equal((await history()).filter(x=>x.method==='credit').length,1)
 }
 if(!sandbox){
  const product=(await call('admin/store')).products.find(x=>x.id===3)
  const change=await mf.dispatchFetch(origin+'/api/admin/products',{method:'PUT',
    headers:{Origin:origin,Cookie:'__Host-mt_session=admin','Content-Type':'application/json'},
    body:JSON.stringify({...product,discount:50})})
  assert.equal(change.status,409)
  assert.equal((await call('admin/store')).products.find(x=>x.id===3).revision,1)
 }
 assert.equal(p.gross,12305)
 assert.ok(p.pay_url.startsWith('https://paymenku.com/pay/'))
 invalidLookup=true
 const before=calls.size
 assert.equal((await checkout({pack:'plus'})).status,503)
 const unknown=(await call()).bills[0]
 assert.equal(unknown.state,'creating')
 assert.equal(unknown.pay_url,null)
 invalidLookup=false
 const recovered=await call('billing/resume',{mode,reference:unknown.reference})
 assert.equal(recovered.state,'pending')
 assert.equal(calls.size,before+1)
 partial=false
 assert.equal((await download()).status,403)
 assert.equal((await checkout({items:items(3)})).status,409)
 assert.equal((await notify(p,{amount_received:'12000.00',total_fee:'305.00'})).status,200)
 assert.equal((await notify(p)).status,200)
 assert.equal((await call('library')).orders.length,sandbox?1:4)
 assert.equal((await download('user')).status,403)
 const file=await download()
 assert.equal(file.status,sandbox?403:200)
 if(!sandbox){
  const paid=await entry(p)
  assert.equal(paid.state,'paid')
  assert.equal(paid.pay_url,null)
  assert.equal((await history()).filter(x=>x.reference===p.reference).length,1)
  const access=(await call('library?history=1')).orders.filter(o=>o.source_ref===p.reference)
  assert.deepEqual(access.map(o=>o.download_url).sort(),['/api/download/3','/api/download/4'])
  assert.match(file.headers.get('Content-Disposition'),/MintTuck-Penjualan.csv/)
  assert.match(await file.text(),/=SUM\(H2:H51\)/)
 }
 assert.equal((await notify(p,{status:'refunded'})).status,200)
 assert.equal((await download()).status,403)
 assert.equal((await call('library')).orders.filter(o=>o.status==='revoked').length,sandbox?0:2)
 if(!sandbox){
  assert.equal((await entry(p)).state,'refunded')
  assert.ok((await call('library')).orders.filter(o=>o.source_ref===p.reference).every(o=>!o.download_url))
 }
 assert.equal((await notify(top,{status:'refunded'})).status,200)
 assert.equal((await notify(top,{status:'refunded'})).status,200)
 assert.equal((await call()).balance,-6000)
 assert.equal((await call()).ledger.length,3)
 const exp=await checkout({items:items(5)})
 assert.equal((await notify(exp,{status:'expired'})).status,200)
 const changed=await checkout({items:items(5)})
 assert.equal(changed.state,'pending')
 await db.prepare("UPDATE products SET revision=2 WHERE id=5").run()
 assert.equal((await notify(changed)).status,200)
 assert.equal((await call()).bills.find(x=>x.reference===changed.reference).state,'review')
 assert.equal((await notify(exp)).status,200)
 assert.equal((await call()).bills.find(x=>x.reference===exp.reference).state,'review')
 if(mode==='live')await t.test('Starter QRIS, then a 1,000 credit purchase from a zero balance',async()=>{
  await db.prepare("INSERT INTO products(subcategory_id,name,description,format,price,license,status,position,drive_url,updated_at) VALUES(5,'Biaya Cetak','test','CSV',1000,'test','published',2,'minttuck:print-cost-csv-v1',1)").run()
  const wallet=()=>call('billing',undefined,'user')
  const before=await wallet()
  assert.equal(before.balance,0)
  assert.deepEqual(before.packages[0],{id:'starter',price:1000,units:1050})
  const purchase={method:'credit',key:randomUUID(),items:[{id:7,price:1000,revision:1}]}
  assert.equal((await checkout(purchase,'user')).status,409)
  const topup={pack:'starter',key:randomUUID()}
  const invoice=await checkout(topup,'user')
  assert.equal(invoice.base,1000)
  assert.equal(invoice.gross,1000)
  assert.equal(invoice.units,1050)
  assert.equal((await checkout(topup,'user')).reference,invoice.reference)
  assert.equal((await wallet()).balance,0)
  assert.equal((await notify(invoice,{amount_received:'793.00',total_fee:'207.00'})).status,200)
  assert.equal((await notify(invoice)).status,200)
  assert.equal((await wallet()).balance,1050)
  const external=calls.size
  const paid=await checkout(purchase,'user')
  assert.equal(paid.state,'paid')
  assert.equal((await checkout(purchase,'user')).reference,paid.reference)
  assert.equal(calls.size,external)
  const after=await wallet()
  assert.equal(after.balance,50)
  assert.deepEqual(after.ledger.map(x=>x.delta),[-1000,1050])
  const lib=await call('library?history=1',undefined,'user')
  assert.equal(lib.history.length,2)
  assert.equal(lib.orders[0].download_url,'/api/download/7')
  const getCsv=user=>mf.dispatchFetch(origin+'/api/download/7',{headers:{Cookie:'__Host-mt_session='+user}})
  assert.equal((await getCsv('admin')).status,403)
  const file=await getCsv('user')
  assert.equal(file.status,200)
  assert.match(file.headers.get('content-disposition'),/Biaya-Cetak-Jersey.csv/)
  const lines=(await file.text()).split('\r\n')
  assert.equal(lines.length,52)
  assert.ok(lines.every(x=>x.split(',').length===12))
  assert.match(lines[1],/Contoh jersey/)
  assert.match(lines[51],/=SUM\(L2:L51\)/)
  const receipt=ref=>mf.dispatchFetch(origin+'/api/invoice/'+ref,{headers:{Cookie:'__Host-mt_session=user'}})
  assert.equal((await receipt(top.reference)).status,404)
  assert.match(await (await receipt(paid.reference)).text(),/Biaya Cetak/)
  const report=await call('admin/report')
  assert.equal(report.refunds,2)
  assert.equal(report.refund_value,22610)
  assert.equal(report.net,793)
  assert.equal(report.movements.length,5)
  assert.equal(report.movements.reduce((a,m)=>a+(m.reversal?-m.net:m.net),0),793)
  await db.prepare('UPDATE invoices SET received=NULL,fee=NULL WHERE reference=?').bind(invoice.reference).run()
  assert.equal((await call('admin/report')).missing,1)
  Object.assign(calls.get(invoice.reference),{status:'paid',amount_received:793,total_fee:207})
  invalidLookup=true
  assert.equal((await call('admin/sync',{})).count,0)
  invalidLookup=false
  assert.equal((await call('admin/sync',{})).count,1)
  assert.equal((await call('admin/sync',{})).count,0)
  assert.equal((await call('admin/report')).net,793)
  await db.prepare('UPDATE invoices SET received=NULL,fee=NULL WHERE reference=?').bind(invoice.reference).run()
  assert.equal((await notify(invoice)).status,200)
  assert.equal((await call('admin/report')).net,793)
  assert.equal((await wallet()).balance,50)
  assert.equal(report.outstanding,50)
  assert.equal(report.debt,-6000)
  assert.equal(report.missing,0)
  assert.equal((await call('admin/report',undefined,'user')).status,403)
  const news=await call('notifications',undefined,'user')
  assert.equal(news.total,2)
  assert.equal(news.items[0].reference,paid.reference)
  assert.equal((await call('notifications',{through:news.items[0].id},'user')).status,200)
  assert.equal((await call('notifications?count',undefined,'user')).total,0)
  assert.ok((await call('notifications?count')).total>0)
  const {deliver,settlement}=await import('../worker/operations.mjs')
  assert.deepEqual(settlement({amount_received:'800',total_fee:207},1000),[null,null])
  const mail=new Map(),env={DB:db,APP_ORIGIN:origin,RESEND_API_KEY:'mock',RESEND_FROM:'noreply@example.org'}
  async function send(url,init){
   const id=init.headers['Idempotency-Key']
   mail.set(id,[...(mail.get(id)||[]),JSON.parse(init.body)])
   return Response.json({id})
  }
  for(let i=0;i<4;i++)await Promise.all([deliver(env,send),deliver(env,send)])
  assert.ok([...mail.values()].every(x=>x.length===1))
  assert.doesNotMatch(JSON.stringify([...mail]),/drive.google.com/)
  assert.match(mail.get('minttuck/'+paid.reference+'/receipt')[0].text,/dashboard\/\?file=7/)
  assert.match(mail.get('minttuck/'+invoice.reference+'/receipt')[0].text,/1.050 kredit/)
  assert.match(mail.get('minttuck/'+top.reference+'/refund')[0].text,/dikembalikan/)
  const item=await db.prepare("SELECT id,updated_at FROM orders WHERE product_id=3").first()
  const restore=await mf.dispatchFetch(origin+'/api/admin/orders',{method:'PUT',headers:{Origin:origin,Cookie:'__Host-mt_session=admin','Content-Type':'application/json'},body:JSON.stringify({...item,status:'restore'})})
  assert.equal(restore.status,409)
 })
 if(mode==='live')await t.test('Overlapping top-ups, lost create responses and early signed callbacks',async()=>{
  const initial=(await call()).balance, count=calls.size
  const [one,two]=await Promise.all([checkout({pack:'starter'}),checkout({pack:'starter'})])
  assert.equal(one.reference,two.reference)
  assert.ok(one.reference)
  assert.equal(calls.size,count+1)
  assert.equal((await notify(one,{status:'cancelled'})).status,200)
  partial=true;invalidLookup=true
  assert.equal((await checkout({pack:'starter'})).status,503)
  const pending=(await call()).bills[0]
  assert.equal(pending.state,'creating')
  const confirmed={amount_received:'793.00',total_fee:'207.00'}
  assert.equal((await notify(pending,confirmed,'bad')).status,401)
  assert.equal((await notify(pending,confirmed)).status,200)
  assert.equal((await notify(pending,confirmed)).status,200)
  assert.equal((await call()).balance,initial)
  invalidLookup=false
  Object.assign(calls.get(pending.reference),confirmed,{status:'paid'})
  const result=await call('admin/sync',{})
  assert.equal(result.count,1)
  assert.equal((await call()).balance,initial+1050)
  assert.equal((await notify(pending,confirmed)).status,200)
  assert.equal((await call()).balance,initial+1050)
  assert.equal((await db.prepare("SELECT count(*) n FROM receipts WHERE reference=?").bind(pending.reference).first()).n,1)
  partial=false
 })
 if(mode==='live')await t.test('Scheduled recovery retires pay links without granting unverified credit',async()=>{
  const {makeWorker}=await import('../worker/index.mjs')
  const invoice=await checkout({pack:'starter'})
  const initial=(await call()).balance
  const env={DB:db,PAYMENKU_MODE:'live',PAYMENKU_API_KEY:key}
  await db.prepare('UPDATE invoices SET created_at=unixepoch()-180 WHERE reference=?').bind(invoice.reference).run()
  const app=makeWorker(null,async url=>{
   const d=calls.get(url.split('/').pop())
   return Response.json({status:'success',data:{...d,status:'paid',is_sandbox:false,payment_channel:'qris'}})
  })
  await app.scheduled({},env)
  const state=(await call()).bills.find(b=>b.reference===invoice.reference)
  assert.equal(state.pay_url,null)
  assert.equal(state.hold,true)
  assert.equal((await call()).balance,initial)
  assert.equal((await call('admin/report')).maintenance.result,'warning')
  assert.equal((await entry(invoice)).pay_url,null)
  assert.equal((await notify(invoice,{amount_received:793,total_fee:207})).status,200)
  assert.equal((await call()).balance,initial+1050)
  assert.equal((await call()).bills.find(b=>b.reference===invoice.reference).hold,false)
  await db.prepare("UPDATE maintenance SET started_at=0").run()
  await app.scheduled({},env)
  assert.equal((await call('admin/report')).maintenance.result,'ok')
  const {deliver}=await import('../worker/operations.mjs')
  const emailEnv={...env,APP_ORIGIN:origin,RESEND_API_KEY:'mock',RESEND_FROM:'test@example.org'}
  const attempts=[]
  const fake=async(url,options)=>{
   attempts.push(options.headers['Idempotency-Key'])
   return attempts.length===1?new Response(null,{status:503}):Response.json({id:'mock-id'})
  }
  await deliver(emailEnv,fake)
  const retry=await db.prepare("SELECT * FROM mail_queue WHERE error='503'").first()
  assert.ok(retry.next_at>Math.floor(Date.now()/1000))
  await deliver(emailEnv,fake)
  assert.equal(attempts.filter(k=>k===attempts[0]).length,1)
  await db.prepare('UPDATE mail_queue SET next_at=0 WHERE id=?').bind(retry.id).run()
  await deliver(emailEnv,fake)
  assert.equal(attempts.filter(k=>k===attempts[0]).length,2)
  const sent=await db.prepare('SELECT * FROM mail_queue WHERE id=?').bind(retry.id).first()
  assert.ok(sent.sent_at)
  assert.equal(sent.error,null)
 })
})
