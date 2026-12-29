// Node 24. See README for optional runtime test dependencies.
// All outbound requests are intercepted. The D1 database is ephemeral.
const {Miniflare,convertV4MiniflareOptions,Response:MFResponse}=require('miniflare')
const {buildSync}=require('esbuild')
const {SignJWT,generateKeyPair,exportJWK}=require('jose')
const {test}=require('node:test')
const {readFileSync}=require('fs')
const assert=require('node:assert/strict')
test('Google callback, session and logout on workerd', async()=>{
  const {privateKey,publicKey}=await generateKeyPair('RS256')
  const conf=JSON.parse(readFileSync('wrangler.jsonc'))
  const origin='https://minttuck.test'
  let params
  const options={name:'test',modules:true,compatibilityDate:conf.compatibility_date,script:buildSync({entryPoints:['worker/index.mjs'],bundle:true,format:'esm',write:false}).outputFiles[0].text,
    bindings:{APP_ORIGIN:origin,GOOGLE_CLIENT_ID:'mock-id',GOOGLE_CLIENT_SECRET:'test-only'},d1Databases:['DB'],
    outboundService:async req=>{
      if(req.url==='https://oauth2.googleapis.com/token'){
        const data=new URLSearchParams(await req.text())
        assert.equal(data.get('client_secret'),'test-only')
        assert.equal(data.get('code'),'test')
        assert.equal(require('crypto').createHash('sha256').update(data.get('code_verifier')).digest('base64url'),params.get('code_challenge'))
        const token=await new SignJWT({iss:'https://accounts.google.com',aud:'mock-id',nonce:params.get('nonce'),email:'test@example.org',email_verified:true,name:'Example',sub:'123'}).setProtectedHeader({alg:'RS256',kid:'test1'}).setIssuedAt().setExpirationTime('3m').sign(privateKey)
  
        return MFResponse.json({id_token:token})
      }
      if(req.url==='https://www.googleapis.com/oauth2/v3/certs'){
  
        return MFResponse.json({keys:[{...await exportJWK(publicKey),kid:'test1',alg:'RS256',use:'sig'}]})
      }
      throw Error('Unexpected URL')
    }}
  const mf=new Miniflare(convertV4MiniflareOptions({workers:[options]}))
  try{
  const db=await mf.getD1Database('DB')
  for(const stmt of readFileSync('migrations/0001_google.sql','utf8').split(';').filter(v=>v.trim()))await db.prepare(stmt).run()
  const call=(p,c='',method='GET')=>mf.dispatchFetch(origin+'/api/auth/'+p,{redirect:'manual',method,headers:{Cookie:c,Origin:origin}})
  const login=await call('google')
  params=new URL(login.headers.get('location')).searchParams
  const cb=await call('google/callback?state='+params.get('state')+'&code=test',login.headers.get('set-cookie').split(';')[0])
  assert.equal(cb.headers.get('location'),'/#home')
  const cookie=cb.headers.getSetCookie().find(x=>x.startsWith('__Host-mt_session')).split(';')[0]
  assert.equal((await (await call('session',cookie)).json()).user.name,'Example')
  assert.equal((await call('logout',cookie,'POST')).status,200)
  assert.equal((await (await call('session',cookie)).json()).user,null)
  
  }finally{await mf.dispose()}
})
