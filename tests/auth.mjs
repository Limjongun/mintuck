import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {SignJWT,generateKeyPair} from 'jose'
import {makeWorker} from '../worker/index.mjs'

const origin='https://example.test'
const db=new DatabaseSync(':memory:')
db.exec(['0001_google','0002_catalog'].map(f=>readFileSync('migrations/'+f+'.sql','utf8')).join('\n'))
const env={APP_ORIGIN:origin,GOOGLE_CLIENT_ID:'test',GOOGLE_CLIENT_SECRET:'test-only',DB:{
  prepare(sql){return {bind(...args){
    const stmt=db.prepare(sql)
    return {first:()=>stmt.get(...args)??null,run:()=>stmt.run(...args)}
  }}},
  batch:queries=>queries.map(q=>q.run())
}}
const {publicKey,privateKey}=await generateKeyPair('RS256')
let authorization,claims,exchanges=0
const app=makeWorker(publicKey,async (url,{body,redirect})=>{
  assert.equal(redirect,'manual')
  exchanges++
  assert.equal(url,'https://oauth2.googleapis.com/token')
  assert.equal(body.get('redirect_uri'),origin+'/api/auth/google/callback')
  assert.equal(body.get('client_secret'),env.GOOGLE_CLIENT_SECRET)
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.get('code_verifier')))
  assert.equal(Buffer.from(digest).toString('base64url'),authorization.get('code_challenge'))
  const token=await new SignJWT({
    iss:'https://accounts.google.com',sub:'11',aud:'test',nonce:authorization.get('nonce'),
    email_verified:true,name:'Test',email:'test@example.org',...claims
  }).setProtectedHeader({alg:'RS256'}).setIssuedAt().setExpirationTime('5m').sign(privateKey)
  return Response.json({id_token:token})
})
function request(path,cookie='',method='GET',site=origin){
  return app.fetch(new Request(origin+'/api/auth/'+path,{method,headers:{Cookie:cookie,Origin:site}}),env)
}
async function start(){
  const r=await request('google')
  assert.equal(r.status,302)
  const url=new URL(r.headers.get('location'))
  assert.equal(url.host,'accounts.google.com')
  authorization=url.searchParams
  assert.equal(authorization.get('redirect_uri'),origin+'/api/auth/google/callback')
  assert.equal(authorization.get('code_challenge_method'),'S256')
  const cookie=r.headers.get('set-cookie')
  assert.match(cookie,/Secure; HttpOnly; SameSite=Lax/)
  return cookie.split(';')[0]
}
const complete=c=>request('google/callback?code=mock&state='+authorization.get('state'),c)
test('State, expiry, cancellation and missing cookie block token exchange',async()=>{
  const c=await start()
  for(const x of [await complete(''),await complete(c.replace(/\.\d+$/,'.1')),await request('google/callback?code=mock&state=no',c)]){
    assert.equal(x.headers.get('location'),'/#login?error=expired')
  }
  const r=await request('google/callback?error=access_denied&state='+authorization.get('state'),c)
  assert.equal(r.headers.get('location'),'/#login?error=cancelled')
  assert.equal(exchanges,0)
})
test('Reject invalid Google claims',async()=>{
  for(const bad of [{nonce:'other'},{aud:'wrong'},{iss:'wrong'},{email_verified:false},{azp:'wrong'}]){
    claims=bad
    assert.equal((await complete(await start())).headers.get('location'),'/#login?error=identity')
  }
  assert.equal(db.prepare('SELECT count(*) n FROM users').get().n,0)
})
test('New and returning user, session rotation, logout and expiry',async()=>{
  let session=''
  const profile=async c=>(await (await request('session',c)).json()).user
  async function login(name){
    claims={name}
    const c=await start()
    const res=await complete(c+'; '+session)
    assert.equal(res.headers.get('location'),'/#home')
    assert.equal(await profile(session),null)
    session=res.headers.getSetCookie()[1].split(';')[0]
    assert.ok(session.startsWith('__Host-mt_session='))
    assert.equal(db.prepare('SELECT length(digest) n FROM sessions').get().n,43)
    assert.equal(await profile('__Host-mt_session=unrelated'),null)
    assert.notEqual(db.prepare('SELECT digest FROM sessions').get().digest,session.split('=')[1])
    const user=await profile(session)
    assert.equal(user.name,name)
    return user.id
  }
  const id=await login('One')
  assert.equal(await login('Two'),id)
  assert.equal(db.prepare('SELECT count(*) n FROM users').get().n,1)
  assert.equal((await request('logout',session)).status,405)
  assert.equal((await request('logout',session,'POST','https://wrong.test')).status,403)
  assert.ok(await profile(session))
  assert.equal((await request('logout',session,'POST')).status,200)
  assert.equal(await profile(session),null)
  await login('Three')
  db.exec('UPDATE sessions SET expires_at=1')
  assert.equal(await profile(session),null)
})

test('Token exchange never follows redirects or exposes the response body',async()=>{
  const c=await start()
  for(const [status,reason,expected] of [[307,'redirect','exchange'],[400,'invalid_grant','grant'],[401,'invalid_client','client']]){
    let calls=0
    const worker=makeWorker(publicKey,async (url,init)=>{
      calls++
      assert.equal(init.redirect,'manual')
      return Response.json({error:reason,error_description:'private detail'},{status,headers:{Location:'https://example.test/other'}})
    })
    const result=await worker.fetch(new Request(origin+'/api/auth/google/callback?code=mock&state='+authorization.get('state'),{headers:{Cookie:c}}),env)
    assert.equal(result.headers.get('location'),'/#login?error='+expected)
    assert.equal(calls,1)
  }
})
