// No external traffic, remote databases, user files or production credentials.
const {Miniflare,convertV4MiniflareOptions}=require('miniflare')
const {buildSync}=require('esbuild')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const origin='https://load.test'
const conf=JSON.parse(fs.readFileSync('wrangler.jsonc'))
const script=buildSync({entryPoints:['worker/index.mjs'],bundle:true,format:'esm',write:false}).outputFiles[0].text
async function fixture(size=2){
 const bindings={APP_ORIGIN:origin,ENFORCE_LIMITS:'1',GOOGLE_CLIENT_ID:'local',GOOGLE_CLIENT_SECRET:'local',
  PAYMENKU_API_KEY:'sk_live_fake',PAYMENKU_WEBHOOK_SECRET:'fake',PAYMENKU_MODE:'live'}
 const ratelimits=Object.fromEntries(conf.ratelimits.map(({name,...opts})=>[name,opts]))
 const worker={name:'load',script,modules:true,compatibilityDate:conf.compatibility_date,d1Databases:['DB'],bindings,ratelimits,
  outboundService:async()=>{throw Error('External request denied')}}
 const mf=new Miniflare(convertV4MiniflareOptions({workers:[worker]}))
 const db=await mf.getD1Database('DB')
 const batch=async list=>{for(let i=0;i<list.length;i+=50)await db.batch(list.slice(i,i+50))}
 const q=(sql,...args)=>db.prepare(sql).bind(...args)
 try{
  for(const file of fs.readdirSync('migrations').filter(x=>x.endsWith('.sql')).sort()){
   const parts=fs.readFileSync('migrations/'+file,'utf8').split(file>='0003'?/(?=^(?:CREATE|ALTER|UPDATE|INSERT) )/m:';')
   for(const part of parts.filter(v=>v.trim()))await db.prepare(part).run()
  }
  await db.prepare("INSERT INTO maintenance(task,started_at,finished_at,result) VALUES('cron',unixepoch(),unixepoch(),'ok')").run()
  await batch(Array.from({length:100},(_,i)=>q("INSERT INTO products(subcategory_id,name,description,format,price,list_price,license,status,position,drive_url,updated_at) VALUES(5,?,'Contoh','CSV',1000,1000,'Uji','published',?,'minttuck:sales-csv-v1',unixepoch())",'Local '+i,i+1)))
  const seed=[]
  for(let i=1;i<=size;i++){
   const id='u'+i,ref='MT-'+i+'-0000'
   seed.push(q("INSERT INTO users VALUES(?,?,?, ?,1,1,?)",id,id,id+'@example.org',id,i===1?'admin':'user'),
    q('INSERT INTO sessions VALUES(?,?,unixepoch()+3600)',createHash('sha256').update(id).digest('base64url'),id),
    q("INSERT INTO invoices(reference,user_id,mode,request_key,intent,kind,method,channel,base,gross,units,label,state,created_at,updated_at,trx,received,fee) VALUES(?,?,'live',?,'','topup','paymenku','qris',1000,1000,1050,'Test','pending',unixepoch(),unixepoch(),?,793,207)",ref,id,ref,'IDP'+i),
    q("UPDATE invoices SET state='paid' WHERE reference=?",ref))
  }
  await batch(seed)
  const request=(path,i=1,body,headers={})=>mf.dispatchFetch(origin+'/api/'+path,{method:body?'POST':'GET',headers:{
    Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.'+i,Cookie:'__Host-mt_session=u'+i,...headers},body:body?JSON.stringify(body):undefined,redirect:'manual'})
  return {db,request,close:()=>mf.dispose()}
 }catch(e){await mf.dispose();throw e}
}
module.exports={fixture,conf}
