import {SignJWT,importPKCS8} from 'jose'
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}
const fail=(error,status)=>Response.json({error},{status,headers})
async function token(secret,send){
 const {client_email,private_key}=JSON.parse(secret)
 const url='https://oauth2.googleapis.com/token'
 const assertion=await new SignJWT({scope:'https://www.googleapis.com/auth/drive.readonly'})
  .setProtectedHeader({alg:'RS256'}).setIssuer(client_email).setAudience(url).setIssuedAt().setExpirationTime('5m')
  .sign(await importPKCS8(private_key,'RS256'))
 const r=await send(url,{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),redirect:'manual',signal:AbortSignal.timeout(8000)})
 const data=await r.json()
 if(!r.ok||!data.access_token)throw Error('token')
 return data.access_token
}
async function drive(p,env,send){
 const src=new URL(p.drive_url),id=src.pathname.match(/^\/file\/d\/([\w-]+)\//)?.[1]
 if(src.origin!=='https://drive.google.com'||!id)throw Error('file')
 const resource=src.searchParams.get('resourcekey')
 const init={headers:{},redirect:'manual'}
 let url
 if(env.DRIVE_SERVICE_ACCOUNT_JSON){
  url='https://www.googleapis.com/drive/v3/files/'+id+'?alt=media&supportsAllDrives=true'
  init.headers.Authorization='Bearer '+await token(env.DRIVE_SERVICE_ACCOUNT_JSON,send)
  if(resource)init.headers['X-Goog-Drive-Resource-Keys']=id+'/'+resource
 }else{
  url='https://drive.usercontent.google.com/download?export=download&confirm=t&id='+id+(resource?'&resourcekey='+encodeURIComponent(resource):'')
 }
 // Only retry the idempotent file GET before a stream has been handed to the client.
 let res
 for(let attempt=0;attempt<2;attempt++){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),15000)
  try{
   res=await send(url,{...init,signal:controller.signal})
   if(attempt||![502,503,504].includes(res.status))break
   await res.body?.cancel()
  }catch(e){if(attempt)throw e}finally{clearTimeout(timer)}
  await new Promise(resolve=>setTimeout(resolve,250))
 }
 if(res.status!==200||!res.body||res.headers.get('content-length')==='0'||/html|json|xml/i.test(res.headers.get('content-type')||'')&&!res.headers.get('content-disposition')){
  await res.body?.cancel()
  throw Error('drive')
 }
 const remote=res.headers.get('content-disposition')?.match(/filename="([^"]+)"/i)?.[1]
 const file=(remote||p.name+'.'+p.format.split(/[^a-z0-9]/i)[0]).replace(/[^\p{L}\p{N}._ -]/gu,'_').slice(-140)
 return new Response(res.body,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(file)}})
}
export async function download(env,send,user,id,builtin){
 const db=env.DB
 const p=await db.prepare(`SELECT p.drive_url,p.name,p.format,o.id,p.revision FROM orders o JOIN products p ON p.id=o.product_id
 WHERE o.user_id=? AND p.id=? AND o.status='approved' AND p.status IN ('published','archived')`).bind(user.id,id).first()
 if(!p)return fail('Akses unduhan tidak tersedia.',403)
 const log=await db.prepare(`INSERT INTO downloads(user_id,product_id,created_at,result)
 SELECT ?,?,unixepoch(),'started' WHERE (SELECT COUNT(*) FROM downloads WHERE user_id=? AND product_id=?
 AND created_at>unixepoch()-3600 AND result IN ('started','served'))<10 RETURNING id`).bind(user.id,id,user.id,id).first()
 if(!log)return fail('Batas 10 unduhan per produk per jam tercapai. Coba lagi nanti.',429)
 const mark=state=>db.prepare('UPDATE downloads SET result=? WHERE id=?').bind(state,log.id).run()
 try{
  const response=builtin(p.drive_url)||await drive(p,env,send)
  const allowed=await db.prepare(`UPDATE downloads SET result='served' WHERE id=? AND EXISTS (
   SELECT 1 FROM orders o JOIN products p ON p.id=o.product_id WHERE o.id=? AND o.user_id=? AND o.status='approved'
   AND p.status IN ('published','archived') AND p.revision=?) RETURNING id`).bind(log.id,p.id,user.id,p.revision).first()
  if(!allowed){
   await response.body?.cancel()
   await mark('revoked')
   return fail('Akses dicabut.',403)
  }
  return response
 }catch{
  await mark('error')
  return fail('File belum bisa dibuka. Hubungi admin lewat Pusat bantuan.',502)
 }
}
