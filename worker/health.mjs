const now=()=>Math.floor(Date.now()/1000)
const headers={'Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff'}
const reply=(data,status=200)=>Response.json(data,{status,headers})
const messages={
 cron:'Pemeriksaan otomatis tertunda atau gagal. Periksa trigger dan log Worker.',
 storage:'Audit database gagal. Periksa koneksi D1 sebelum mengubah pesanan.',
 config:'Konfigurasi login, pembayaran live atau batas permintaan tidak lengkap.',
 payments:'Ada tagihan yang perlu ditinjau. Cocokkan transaksi dan pengiriman webhook di Pembayaran.',
 ledger:'Invoice, saldo atau akses tidak cocok. Periksa transaksi sebelum melakukan pemulihan.',
 downloads:'Sedikitnya 3 unduhan gagal dalam 15 menit. Periksa akses berkas Drive.',
 mail:'Email transaksi gagal atau tertahan. Periksa konfigurasi Resend dan antrean.',
 catalog:'Kategori toko tidak dapat ditemukan. Periksa data katalog.'
}
function configIssue(env){
 if(env.ENFORCE_LIMITS!=='1')return false
 return !env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET||env.PAYMENKU_MODE!=='live'||
  !env.PAYMENKU_API_KEY?.startsWith('sk_live_')||!env.PAYMENKU_WEBHOOK_SECRET||
  ['LOGIN','STATUS','API','IMAGE','SYNC','PAYMENT','FILE','WRITE','INVALID'].some(k=>!env[k+'_LIMIT']?.limit)
}
function realtime(env,job){
 const issues=[]
 if(configIssue(env))issues.push('config')
 if(!job?.finished_at||job.result==='failed'||now()-job.finished_at>1500)issues.push('cron')
 return issues
}
export async function health(env){
 try{
  const job=await env.DB.prepare(`SELECT result,finished_at,
   EXISTS(SELECT 1 FROM incidents WHERE resolved_at IS NULL) incident
   FROM maintenance WHERE task='cron'`).first()
  if(job&&!job.incident&&!realtime(env,job).length)return reply({status:'ok'})
 }catch{}
 return reply({status:'degraded'},503)
}
export async function alerts(env,user){
 if(!user)return reply({error:'Masuk dengan Google.'},401)
 if(user.role!=='admin')return reply({error:'Khusus admin.'},403)
 const [jobs,rows]=await env.DB.batch([
  env.DB.prepare("SELECT * FROM maintenance WHERE task='cron'"),
  env.DB.prepare("SELECT code,opened_at,resolved_at FROM incidents ORDER BY resolved_at IS NULL DESC,opened_at DESC LIMIT 12")
 ])
 const items=rows.results.map(r=>({...r,message:messages[r.code]}))
 for(const code of realtime(env,jobs.results[0])){
  if(!items.some(item=>item.code===code&&!item.resolved_at))items.unshift({code,message:messages[code]})
 }
 return reply({items})
}
// Run expensive checks in cron, never on a public probe. Store only transitions.
export async function audit(env,failed){
 const db=env.DB
 const found=new Set()
 if(failed)found.add('cron')
 if(configIssue(env))found.add('config')
 const q=sql=>db.prepare(sql)
 const [billing,checks,downloads,mail,catalog]=await db.batch([
  q(`SELECT 1 FROM invoices WHERE mode='live' AND (state='review'
    OR (state='creating' AND created_at<unixepoch()-1200)
    OR (state='pending' AND (check_note='webhook' OR created_at<unixepoch()-86400))
    OR (check_note IS NOT NULL AND updated_at<unixepoch()-1200)) LIMIT 1`),
  q(`SELECT 1 FROM invoices i LEFT JOIN receipts r USING(reference)
    WHERE i.mode='live' AND i.state IN ('paid','refunded') AND (
     r.reference IS NULL OR r.user_id<>i.user_id OR r.gross<>i.gross OR r.base<>i.base
     OR (i.state='refunded')<>(r.refunded IS NOT NULL)
     OR (i.kind='product' AND (SELECT COUNT(*) FROM orders o WHERE o.source_ref=i.reference AND o.user_id=i.user_id)
       <>(SELECT COUNT(*) FROM invoice_items t WHERE t.reference=i.reference))
     OR (i.kind='topup' AND (SELECT coalesce(sum(delta),0) FROM credit_log l WHERE l.reference=i.reference AND l.user_id=i.user_id)
       <>CASE WHEN i.state='refunded' THEN 0 ELSE i.units END)
     OR (i.method='credit' AND NOT EXISTS(SELECT 1 FROM credit_log l WHERE l.reference=i.reference AND l.user_id=i.user_id AND l.delta=-i.base))
    ) LIMIT 1`),
  q("SELECT id FROM downloads WHERE result='error' AND created_at>=unixepoch()-900 LIMIT 3"),
  q(`SELECT id FROM mail_queue WHERE sent_at IS NULL AND COALESCE(error,'')!='refunded'
      AND created_at>unixepoch()-86400 AND (attempts>=5 OR created_at<unixepoch()-1800) LIMIT 1`),
  q("SELECT id FROM subcategories LIMIT 1")
 ])
 if(billing.results.length)found.add('payments')
 if(checks.results.length)found.add('ledger')
 if(downloads.results.length===3)found.add('downloads')
 if(env.RESEND_API_KEY&&env.RESEND_FROM&&mail.results.length)found.add('mail')
 if(!catalog.results.length)found.add('catalog')
 const active=(await q('SELECT code FROM incidents WHERE resolved_at IS NULL').all()).results.map(r=>r.code)
 const updates=[]
 for(const code of found)if(!active.includes(code))updates.push(q('INSERT OR IGNORE INTO incidents(code,opened_at) VALUES(?,unixepoch())').bind(code))
 for(const code of active)if(!found.has(code))updates.push(q('UPDATE incidents SET resolved_at=unixepoch() WHERE code=? AND resolved_at IS NULL').bind(code))
 if(updates.length)await db.batch(updates)
 return found.size
}
