// Do not store IPs in D1 or use client-supplied forwarding chains.
const headers={'Content-Type':'application/json','Cache-Control':'no-store','Retry-After':'60'}
const deny=(status,error)=>Response.json({error},{status,headers})
async function check(env,binding,key,critical=false){
 const limiter=env[binding]
 if(!limiter&&!env.ENFORCE_LIMITS)return null
 try{
  const {success}=await limiter.limit({key:'mt:'+key})
  if(!success)return deny(429,'Terlalu banyak permintaan. Coba lagi dalam satu menit.')
 }catch{
  if(critical)return deny(503,'Pemeriksaan transaksi belum tersedia. Periksa riwayat sebelum mencoba lagi.')
 }
 return null
}
export function networkLimit(req,path,env){
 const ip=req.headers.get('CF-Connecting-IP')||'local'
 if(path==='/api/auth/google')return check(env,'LOGIN_LIMIT',ip,true)
 if(path==='/api/auth/google/callback'||path==='/api/auth/logout')return null
 if(path==='/api/health')return check(env,'STATUS_LIMIT',ip)
 if(path.startsWith('/api/cover/'))return check(env,'IMAGE_LIMIT',ip)
 return check(env,'API_LIMIT',ip)
}
export function userLimit(req,path,env,user){
 if(!user)return null
 const key=user.id
 if((path==='/api/advance/prompt'||path==='/api/advance/analyze'||path==='/api/advance/design')&&req.method==='POST')return check(env,'ADVANCE_LIMIT',key,true)
 if(path==='/api/admin/sync'&&req.method==='POST')return check(env,'SYNC_LIMIT',key,true)
 if(path==='/api/billing/checkout'||path==='/api/billing/resume')return check(env,'PAYMENT_LIMIT',key,true)
 if(path.startsWith('/api/download/'))return check(env,'FILE_LIMIT',key,true)
 if(path==='/api/billing/channels'||req.method!=='GET')return check(env,'WRITE_LIMIT',key,true)
 return null
}
export function invalidWebhook(req,env){
 return check(env,'INVALID_LIMIT',req.headers.get('CF-Connecting-IP')||'local')
}
