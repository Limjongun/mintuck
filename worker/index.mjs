import {advance} from './advance.mjs'
import {audit,health,alerts} from './health.mjs'
import {networkLimit,userLimit} from './limits.mjs'
import {checkInvoices} from './recovery.mjs'
import {operations,deliver} from './operations.mjs'
import {billing,billingMode} from './billing.mjs'
import {storeApi} from './store.mjs'
import {createRemoteJWKSet, jwtVerify, base64url} from 'jose'

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const FLOW = '__Host-mt_flow', SESSION = '__Host-mt_session'
const TTL = 7 * 86400, FLOW_TTL = 600
const callback = '/api/auth/google/callback'
const now = () => Math.floor(Date.now()/1000)
const random = () => base64url.encode(crypto.getRandomValues(new Uint8Array(32)))
const hash = async text => base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))))
const headers = {'Cache-Control':'private, no-store', 'Referrer-Policy':'no-referrer', 'X-Content-Type-Options':'nosniff'}
const json = (body,status=200) => Response.json(body,{headers,status})
const cookie = (key,value,age) => key+'='+value+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Lax'
function readCookie(req,key){
  const pair = (req.headers.get('Cookie')||'').split(';').find(v=>v.trim().startsWith(key+'='))
  return pair?.trim().slice(key.length+1) || ''
}
function redirect(location,...cookies){
  const h = new Headers({...headers,Location:location})
  for(const c of cookies) h.append('Set-Cookie',c)
  return new Response(null,{status:302,headers:h})
}
const clearFlow = cookie(FLOW,'',0)
const failure = reason => redirect('/#login?error='+reason,clearFlow)

function returnTarget(q){
  const target=q.get('next')
  if(target==='invoice'&&/^MT-[a-f0-9-]{1,60}$/i.test(q.get('ref')))return 'invoice-'+q.get('ref')
 if(target==='download'&&/^\d{1,10}$/.test(q.get('product')))return 'download-'+q.get('product')
 if(target==='product'&&/^\d{1,10}$/.test(q.get('product')))return 'item-'+q.get('product')
  return ['admin','dashboard'].includes(target)?target:''
}
async function start(env,next){
  const state = random(), nonce = random(), verifier = random()
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id:env.GOOGLE_CLIENT_ID, redirect_uri:env.APP_ORIGIN+callback,
    response_type:'code', scope:'openid email profile', state, nonce,
    code_challenge:await hash(verifier), code_challenge_method:'S256', prompt:'select_account'
  })
  return redirect(url.href,cookie(FLOW,[state,nonce,verifier,now(),...(next?[next]:[])].join('.'),FLOW_TTL))
}

async function complete(req,env,params,keys,send){
  const [state,nonce,verifier,time,next] = readCookie(req,FLOW).split('.')
  const age = now()-Number(time)
  if(!state || state!==params.get('state') || !nonce || !verifier ||
     !Number.isInteger(age) || age<0 || age>=FLOW_TTL) return failure('expired')
  if(params.has('error')) return failure(params.get('error')==='access_denied'?'cancelled':'failed')
  const code = params.get('code')
  if(!code) return failure('failed')
  // Workers on our compatibility date rejects redirect:'error'. Never forward
  // the code or client secret to another URL, even for a 307/308.
  let response
  try{
    response = await send('https://oauth2.googleapis.com/token',{
      method:'POST',redirect:'manual',signal:AbortSignal.timeout(10000),
      body:new URLSearchParams({
        client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,
        code,code_verifier:verifier,grant_type:'authorization_code',redirect_uri:env.APP_ORIGIN+callback
      })
    })
  }catch{return failure('exchange')}
  if(!response.ok){
    const result = response.status===400 || response.status===401 ? await response.json().catch(()=>null) : null
    if(result?.error==='invalid_client') return failure('client')
    if(result?.error==='invalid_grant') return failure('grant')
    return failure('exchange')
  }
  let p
  try{
    const {id_token} = await response.json()
    const verified = await jwtVerify(id_token,keys,{
      algorithms:['RS256'], issuer:['https://accounts.google.com','accounts.google.com'],
      audience:env.GOOGLE_CLIENT_ID, requiredClaims:['exp','iat','nonce','sub','email'],maxTokenAge:'10m',clockTolerance:10
    })
    p = verified.payload
  }catch{return failure('identity')}
  if(p.nonce!==nonce || p.email_verified!==true || typeof p.email!=='string' || !p.email ||
     typeof p.sub!=='string' || !p.sub || (p.azp && p.azp!==env.GOOGLE_CLIENT_ID)) return failure('identity')

  const name = (typeof p.name==='string' && p.name.trim() || p.email).slice(0,120)
  const token = random(), db = env.DB, t = now()
  const statements = [
    db.prepare('INSERT INTO users(id,google_sub,email,name,created_at,last_login) VALUES(?,?,?,?,?,?) '+
      'ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email,name=excluded.name,last_login=excluded.last_login')
      .bind(crypto.randomUUID(),p.sub,p.email,name,t,t),
    db.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(t)
  ]
  const previous = readCookie(req,SESSION)
  if(previous) statements.push(db.prepare('DELETE FROM sessions WHERE digest=?').bind(await hash(previous)))
  statements.push(db.prepare('INSERT INTO sessions(digest,user_id,expires_at) SELECT ?,id,? FROM users WHERE google_sub=?')
    .bind(await hash(token),t+TTL,p.sub))
  try{await db.batch(statements)}catch{return failure('storage')}
  if(/^invoice-MT-[a-f0-9-]{1,60}$/i.test(next))return redirect('/api/invoice/'+next.slice(8),clearFlow,cookie(SESSION,token,TTL))
 if(/^download-\d{1,10}$/.test(next))return redirect('/dashboard/?file='+next.slice(9),clearFlow,cookie(SESSION,token,TTL))
 return redirect(next==='admin'?'/admin/':next==='dashboard'?'/dashboard/':/^item-\d+$/.test(next)?'/#'+next:'/#home',clearFlow,cookie(SESSION,token,TTL))
}

export function makeWorker(keys=googleKeys,send=fetch){
  return {
   async scheduled(event,env){
    const started=now()
    const lock=await env.DB.prepare(`INSERT INTO maintenance(task,started_at,result) VALUES('cron',?,'running')
     ON CONFLICT(task) DO UPDATE SET started_at=excluded.started_at,result='running'
     WHERE maintenance.started_at<excluded.started_at-120 RETURNING started_at`).bind(started).first()
    if(!lock)return
    const [checks,mail]=await Promise.allSettled([checkInvoices(env,send),deliver(env,send)])
    let failed=checks.status==='rejected'||mail.status==='rejected'
    const {checked=0,count=0,issues=0}=checks.value||{}
    try{await audit(env,failed)}catch{failed=true}
    await env.DB.prepare(`UPDATE maintenance SET finished_at=unixepoch(),result=?,checked=?,repaired=?,issues=?
     WHERE task='cron' AND started_at=?`).bind(failed?'failed':issues?'warning':'ok',checked,count,issues,started).run()
    if(failed)throw Error('Periodic maintenance failed')
   },
   async fetch(req,env,ctx){
    const finish=async task=>{
     const result=await task
     if(result.ok&&req.method!=='GET'&&env.RESEND_API_KEY&&env.RESEND_FROM){
      const job=deliver(env,send).catch(()=>{})
      if(ctx?.waitUntil)ctx.waitUntil(job)
      else await job
     }
     return result
    }
    const url = new URL(req.url), path = url.pathname
    if(!path.startsWith('/api/')) return env.ASSETS.fetch(req)
    if(url.origin!==env.APP_ORIGIN) return json({error:'origin'},403)
    const logout = path==='/api/auth/logout'
    if(path.startsWith('/api/auth/')&&req.method!==(logout?'POST':'GET')) return json({error:'method'},405)
    try{
      if(path==='/api/paymenku/webhook')return await finish(billing(req,env,null,send))
      const blocked=await networkLimit(req,path,env)
      if(blocked)return blocked
      if(path==='/api/health'&&req.method==='GET')return health(env)
      const token = readCookie(req,SESSION)
      if(!path.startsWith('/api/auth/')||path==='/api/auth/session'){
        if(path==='/api/catalog'||path.startsWith('/api/cover/'))return storeApi(req,url,env.DB,null)
        const user = token ? await env.DB.prepare('SELECT u.id,u.email,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.digest=? AND s.expires_at>?')
          .bind(await hash(token),now()).first() : null
        const restricted=await userLimit(req,path,env,user)
        if(restricted)return restricted
        if(path==='/api/advance/prompt'||path==='/api/advance/analyze'||path==='/api/advance/design')return await advance(req,env,user,send)
        if(path==='/api/admin/alerts'&&req.method==='GET')return await alerts(env,user)
        if(path==='/api/billing'||path.startsWith('/api/billing/'))return await finish(billing(req,env,user,send))
        if(/^\/api\/(?:notifications|profile|favorites|tickets|downloads|invoice\/[^/]+|admin\/(?:report|sync|customers|downloads|tickets))$/.test(path))return await operations(req,env,user,send)
        const automatic=billingMode(env)==='live'||(billingMode(env)==='sandbox'&&user?.role==='admin')
        return path==='/api/auth/session'?json({user}):await finish(storeApi(req,url,env.DB,user,automatic,env,send))
      }
      if(logout){
        if(req.headers.get('Origin')!==env.APP_ORIGIN) return json({error:'origin'},403)
        if(token) await env.DB.prepare('DELETE FROM sessions WHERE digest=?').bind(await hash(token)).run()
        const res = json({user:null})
        res.headers.append('Set-Cookie',cookie(SESSION,'',0))
        res.headers.append('Set-Cookie',clearFlow)
        return res
      }
      if(path!=='/api/auth/google' && path!==callback) return json({error:'not_found'},404)
      if(!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.DB) return failure('unavailable')
      return path===callback ? await complete(req,env,url.searchParams,keys,send) : await start(env,returnTarget(url.searchParams))
    }catch{
      return path===callback ? failure('failed') : json({error:'unavailable'},503)
    }
  }}
}
export default makeWorker()
