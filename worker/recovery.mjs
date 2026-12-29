// Only authenticated webhook events enter applyEvent. Provider lookups cannot grant access.
const now=()=>Math.floor(Date.now()/1000)
const idr=x=>/^\d+(?:\.0+)?$/.test(String(x))&&Number.isSafeInteger(Number(x))?Number(x):NaN
export function settlement(b,gross){
 const net=idr(b.amount_received),fee=idr(b.total_fee)
 if(!Number.isSafeInteger(net)||!Number.isSafeInteger(fee)||net+fee!==gross)return [null,null]
 return [net,fee]
}
export function paymentLink(p,data,lookup=false){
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

const current=(db,ref)=>db.prepare('SELECT * FROM invoices WHERE reference=?').bind(ref).first()
const states=['paid','pending','cancelled','failed','expired','refunded']
export async function applyEvent(env,row,b){
 const status=b.status
 if(!states.includes(status))return 400
 if(row.state==='creating'){
  if(row.channel!==b.payment_channel||idr(b.amount)<row.base||!Number.isSafeInteger(idr(b.amount))||typeof b.trx_id!=='string'||!b.trx_id.startsWith(row.mode==='live'?'IDP':'SBOX'))return 409
  if(status==='pending')return 200
  // Persist only signed fields until the create response or authenticated lookup
  // supplies the independent transaction ID and exact gross amount.
  const [amount_received,total_fee]=settlement(b,idr(b.amount))
  const event=JSON.stringify({trx_id:b.trx_id,payment_channel:b.payment_channel,amount:idr(b.amount),status,amount_received,total_fee})
  const saved=await env.DB.prepare(`UPDATE invoices SET early_event=CASE
     WHEN early_event IS NULL OR ?='refunded' OR (?='paid' AND json_extract(early_event,'$.status')!='refunded') THEN ? ELSE early_event END,
     checked_at=0 WHERE reference=? AND state='creating'`).bind(status,status,event,row.reference).run()
  if(saved.meta.changes)return 200
  row=await current(env.DB,row.reference)
 }
 if(row.trx!==b.trx_id||row.gross!==idr(b.amount)||row.channel!==b.payment_channel)return 409
 // A verified payment retry may fill a missing fee, never repeat fulfilment.
 if(status==='paid'&&row.state==='paid'&&row.received==null){
  const [net,fee]=settlement(b,row.gross)
  if(net!==null)await env.DB.prepare("UPDATE invoices SET received=?,fee=?,check_note=NULL WHERE reference=? AND received IS NULL").bind(net,fee,row.reference).run()
 }
 if(status==='pending'||row.state===status||row.state==='refunded')return 200
 if(row.state==='paid'&&status!=='refunded')return 200
 // An unexpected late settlement requires reconciliation. Never issue twice.
 let next=status
 if(row.state!=='pending'&&row.state!=='paid'){
  if(status!=='paid')return 200
  next='review'
 }
 if(status==='refunded'&&row.state!=='paid')next='review'
 // Validate the reserved revision and grant access in a single statement.
 const [net,fee]=status==='paid'?settlement(b,row.gross):[null,null]
 const effect=await env.DB.prepare(`UPDATE invoices SET early_event=NULL,check_note=NULL,state=CASE
   WHEN ?='paid' AND kind='product' AND EXISTS (
    SELECT 1 FROM invoice_items i JOIN products p ON i.product_id=p.id WHERE i.reference=invoices.reference
    AND (p.status<>'published' OR p.revision<>i.revision OR p.price<>i.price)
   ) THEN 'review' ELSE ? END,updated_at=?,received=COALESCE(?,received),fee=COALESCE(?,fee)
   WHERE reference=? AND state=?`).bind(next,next,now(),net,fee,row.reference,row.state).run()
 if(!effect.meta.changes)return 503
 return 200
}

async function replay(env,row){
 if(row?.state!=='pending'||!row.early_event)return row
 const code=await applyEvent(env,row,JSON.parse(row.early_event))
 if(code===409)await env.DB.prepare("UPDATE invoices SET check_note='mismatch',pay_url=NULL WHERE reference=? AND state='pending' AND early_event IS NOT NULL").bind(row.reference).run()
 return current(env.DB,row.reference)
}
export async function savePending(env,p,link,note=null){
 const saved=await env.DB.prepare(`UPDATE invoices SET state='pending',trx=?,pay_url=?,gross=?,updated_at=?,check_note=?
  WHERE reference=? AND state='creating' RETURNING *`).bind(link.trx,link.url,link.amount,now(),note,p.reference).first()
 return replay(env,saved||await current(env.DB,p.reference))
}
const valid=(row,b)=>b?.reference_id===row.reference&&b.is_sandbox===(row.mode==='sandbox')&&
 (b.payment_channel?.code??b.payment_channel)===row.channel&&states.includes(b.status)&&
 typeof b.trx_id==='string'&&b.trx_id.startsWith(row.mode==='sandbox'?'SBOX':'IDP')&&
 idr(b.amount)>=row.base&&(row.state==='creating'||(row.trx===b.trx_id&&row.gross===idr(b.amount)))

// Lookup never initiates a charge. A terminal status without a matching webhook
// suppresses the pay link and requests a merchant replay.
export async function recoverOne(env,row,b){
 if(!valid(row,b))return 'mismatch'
 if(['paid','refunded'].includes(row.state)){
  if(row.state!==b.status)return 'mismatch'
  const [net,fee]=settlement(b,row.gross)
  if(net===null)return 'fee'
  const result=await env.DB.prepare('UPDATE invoices SET received=?,fee=?,check_note=NULL WHERE reference=? AND state=? AND received IS NULL')
   .bind(net,fee,row.reference,row.state).run()
  return result.meta.changes?'repaired':'unchanged'
 }
 const terminal=b.status!=='pending'
 if(row.state==='creating'){
  const link=terminal?{trx:b.trx_id,amount:idr(b.amount),url:null}:paymentLink(row,b,true)
  if(!link)return 'mismatch'
  const result=await savePending(env,row,link,terminal?'webhook':null)
  return result.check_note||'repaired'
 }
 if(terminal){
  await env.DB.prepare("UPDATE invoices SET check_note='webhook',pay_url=NULL WHERE reference=? AND state='pending'").bind(row.reference).run()
  return 'webhook'
 }
 return row.check_note==='webhook'?'webhook':'unchanged'
}
async function inspect(env,send,row){
 if(row.state==='pending'&&row.early_event){
  const updated=await replay(env,row)
  return updated.state==='pending'?'mismatch':'repaired'
 }
 let body
 try{
  const r=await send('https://paymenku.com/api/v1/check-status/'+encodeURIComponent(row.reference),{headers:{Authorization:'Bearer '+env.PAYMENKU_API_KEY,'Content-Type':'application/json'},redirect:'manual',signal:AbortSignal.timeout(6500)})
  if(!r.ok)return 'network'
  body=await r.json()
 }catch{return 'network'}
 if(body?.status!=='success')return 'network'
 return recoverOne(env,row,body.data)
}
export async function checkInvoices(env,send,manual=false){
 const stats={count:0,checked:0,issues:0}
 if(env.PAYMENKU_MODE!=='live'||!env.PAYMENKU_API_KEY?.startsWith('sk_live_'))return stats
 // Rotate the worklist so a persistent upstream failure cannot block older invoices.
 const batches=await env.DB.batch([
  env.DB.prepare(`SELECT * FROM invoices WHERE mode='live' AND method='paymenku' AND state IN ('creating','pending')
   AND (created_at<=unixepoch()-? OR early_event IS NOT NULL)
   AND checked_at<=unixepoch()-? ORDER BY checked_at,created_at LIMIT 5`).bind(manual?10:120,manual?10:120),
  env.DB.prepare(`SELECT * FROM invoices WHERE mode='live' AND method='paymenku' AND state IN ('paid','refunded')
   AND received IS NULL ORDER BY checked_at,created_at LIMIT 5`)
 ])
 const rows=batches.flatMap(b=>b.results)
 async function next(){
  while(rows.length){
   const row=rows.shift()
   const lock=await env.DB.prepare('UPDATE invoices SET checked_at=max(unixepoch(),checked_at+1) WHERE reference=? AND state=? AND checked_at=? RETURNING checked_at')
    .bind(row.reference,row.state,row.checked_at).first()
   if(!lock)continue
   stats.checked++
   let outcome
   try{outcome=await inspect(env,send,row)}
   catch{outcome='storage'}
   if(outcome==='repaired'){stats.count++;continue}
   const issue=outcome!=='unchanged'
   if(issue)stats.issues++
   if((issue||row.check_note)&&outcome!=='webhook'){
    await env.DB.prepare(`UPDATE invoices SET check_note=? WHERE reference=? AND state=? AND checked_at=?
      AND COALESCE(check_note,'')!='webhook' AND (received IS NULL OR state='pending')`)
     .bind(issue?outcome:null,row.reference,row.state,lock.checked_at).run()
   }
  }
 }
 await Promise.all([next(),next(),next()])
 return stats
}

