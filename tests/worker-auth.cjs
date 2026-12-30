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
  const aiCalls=[]
  const options={name:'test',modules:true,compatibilityDate:conf.compatibility_date,script:buildSync({entryPoints:['worker/index.mjs'],bundle:true,format:'esm',write:false}).outputFiles[0].text,
    bindings:{APP_ORIGIN:origin,OPENCODE_API_KEY:'unit-test-token',GOOGLE_CLIENT_ID:'mock-id',GOOGLE_CLIENT_SECRET:'test-only'},d1Databases:['DB'],
    outboundService:async req=>{
      if(req.url.startsWith('https://opencode.ai/')){
        aiCalls.push(req.url)
        const body=await req.json()
        assert.equal(body.model,'deepseek-v4.1-flash')
        assert.equal(req.headers.get('authorization'),'Bearer unit-test-token')
        assert.ok(req.headers.has('x-opencode-session'))
        if(aiCalls.length===2)return new MFResponse(null,{status:307,headers:{Location:'https://opencode.ai/unexpected'}})
        return MFResponse.json({choices:[{message:{content:'Pulihkan foto asli.'},finish_reason:'stop'}]})
      }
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
      if(req.url.startsWith('https://drive.usercontent.google.com/download?')){
       assert.ok(req.url.includes('id=LocalExampleABC'))
       assert.ok(req.url.includes('resourcekey=sharedExample'))
       return new MFResponse('protected content',{headers:{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="file.zip"'}})
      }
      throw Error('Unexpected URL')
    }}
  const mf=new Miniflare(convertV4MiniflareOptions({workers:[options]}))
  try{
  const db=await mf.getD1Database('DB')
  for(const stmt of ['0001_google','0002_catalog'].map(f=>readFileSync('migrations/'+f+'.sql','utf8')).join('\n').split(';').filter(v=>v.trim()))await db.prepare(stmt).run()
  for(const stmt of readFileSync('migrations/0003_payments.sql','utf8').split(/(?=^(?:CREATE|ALTER) )/m).filter(v=>v.trim()))await db.prepare(stmt).run()
  for(const stmt of readFileSync('migrations/0004_operations.sql','utf8').split(/(?=^(?:CREATE|ALTER|UPDATE|INSERT) )/m).filter(v=>v.trim()))await db.prepare(stmt).run()
  for(const stmt of readFileSync('migrations/0005_reliability.sql','utf8').split(/(?=^(?:CREATE|ALTER|UPDATE|INSERT) )/m).filter(v=>v.trim()))await db.prepare(stmt).run()
  for(const stmt of readFileSync('migrations/0006_alerts.sql','utf8').split(/(?=^(?:CREATE|ALTER|UPDATE|INSERT) )/m).filter(v=>v.trim()))await db.prepare(stmt).run()
  const call=(p,c='',method='GET')=>mf.dispatchFetch(origin+'/api/auth/'+p,{redirect:'manual',method,headers:{Cookie:c,Origin:origin}})
  const login=await call('google')
  params=new URL(login.headers.get('location')).searchParams
  const cb=await call('google/callback?state='+params.get('state')+'&code=test',login.headers.get('set-cookie').split(';')[0])
  assert.equal(cb.headers.get('location'),'/#home')
  const cookie=cb.headers.getSetCookie().find(x=>x.startsWith('__Host-mt_session')).split(';')[0]
  assert.equal((await (await call('session',cookie)).json()).user.name,'Example')
  const session=cookie
  const send=(path,c=session,method='GET',body,site=origin)=>mf.dispatchFetch(origin+'/api/'+path,{
    redirect:'manual',method,headers:{Cookie:c,Origin:site,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined
  })
  const goods=await (await send('catalog','')).json()
  assert.equal(goods.categories.length,11)
  assert.equal(goods.subcategories.length,100)
  assert.equal((await send('admin/store','')).status,401)
  assert.equal((await send('admin/store')).status,403)
  assert.equal((await send('admin/products',session,'POST',{role:'admin'})).status,403)
  const admin='__Host-mt_session=local-admin'
  await db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?,?)').bind('worker-test','2','owner@example.org','Admin',1,1,'admin').run()
  await db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(require('crypto').createHash('sha256').update('local-admin').digest('base64url'),'worker-test',9999999999).run()
  // Exercise native workerd fetch semantics, including rejection of provider redirects.
  const prompt=()=>send('advance/prompt',admin,'POST',{tool:'image-restoration',brief:'Foto 619 × 305 px'})
  const generated=await prompt()
  assert.equal(generated.status,200)
  assert.equal((await generated.json()).prompt,'Pulihkan foto asli.')
  assert.equal((await prompt()).status,502)
  assert.deepEqual(aiCalls,Array(2).fill('https://opencode.ai/inference/go/openai/v1/chat/completions'))
  const change=(table,body,method='POST')=>send('admin/'+table,admin,method,body)
  assert.equal((await send('admin/categories',admin,'POST',{name:'X',position:1},'https://other.test')).status,403)
  const {id:cat}=await (await change('categories',{name:'Test',position:55})).json()
  assert.ok(cat)
  const {id:sub}=await (await change('subcategories',{name:'Test',position:30,category_id:cat,format:'SVG'})).json()
  assert.ok(sub)
  assert.equal((await change('categories',{id:cat},'DELETE')).status,409)
  const sample={name:'Test Shirt',position:5,subcategory_id:sub,description:'Demo',format:'SVG',price:3000,license:'Personal',status:'draft',drive_url:'https://drive.google.com/file/d/LocalExampleABC/view?resourcekey=sharedExample'}
  assert.equal((await change('products',{...sample,drive_url:'https://example.org/file/d/LocalExampleABC/view'})).status,400)
  const {id}=await (await change('products',sample)).json()
  assert.ok(id)
  assert.equal((await (await send('catalog','')).json()).products.length,0)
  assert.equal((await send('orders',session,'POST',{product_id:id,price:3000,revision:1})).status,409)
  const live={...sample,id,revision:1,status:'published'}
  assert.equal((await change('products',live,'PUT')).status,200)
  assert.equal((await change('products',live,'PUT')).status,409)
  const catalog=await (await send('catalog','')).json()
  assert.equal(catalog.products.length,1)
  assert.ok(!JSON.stringify(catalog).includes('LocalExampleABC'))
  const access='download/'+id
  assert.equal((await send(access,'')).status,401)
  const signIn=await mf.dispatchFetch(origin+'/api/'+access,{redirect:'manual',headers:{Accept:'text/html'}})
  assert.equal(signIn.status,302)
  assert.equal(signIn.headers.get('location'),'/dashboard/?file='+id)
  assert.equal((await send(access)).status,403)
  const order={product_id:id,price:3000,revision:2,status:'approved',role:'admin'}
  assert.equal((await send('orders',session,'POST',{...order,price:0})).status,409)
  const result=await (await send('orders',session,'POST',order)).json()
  assert.equal(result.status,'pending')
  const waiting=await (await send('library?history=1')).json()
  assert.equal(waiting.orders[0].download_url,null)
  assert.equal(waiting.history[0].method,'manual')
  assert.equal(waiting.history[0].state,'pending')
  assert.equal((await send(access)).status,403)
  assert.equal((await (await send('orders',session,'POST',order)).json()).id,result.id)
  const approval={...(await (await send('admin/store',admin)).json()).orders[0],status:'approved'}
  assert.equal((await send('admin/orders',session,'PUT',approval)).status,403)
  assert.equal((await change('orders',approval,'PUT')).status,200)
  const link=await send(access)
  assert.equal(link.status,200)
  assert.equal(link.headers.get('location'),null)
  assert.equal(await link.text(),'protected content')
  assert.equal((await (await send('downloads')).json()).logs[0].result,'served')
  assert.equal((await (await send('downloads',admin)).json()).logs.length,0)
  assert.equal((await send('admin/report')).status,403)
  assert.equal((await send('admin/report',admin)).status,200)
  assert.equal((await send('favorites',session,'POST',{id,active:true})).status,200)
  assert.equal((await (await send('favorites')).json()).items[0].id,id)
  assert.equal((await (await send('favorites',admin)).json()).items.length,0)
  assert.equal((await send('profile',session,'POST',{display:'Pembeli',company:'Studio'})).status,200)
  assert.equal((await (await send('profile')).json()).display,'Pembeli')
  const ticket=await (await send('tickets',session,'POST',{subject:'Bantuan',question:'Cara akses?'})).json()
  assert.equal((await change('tickets',{id:ticket.id,answer:'Buka Koleksi'})).status,200)
  assert.equal((await (await send('tickets')).json()).tickets[0].answer,'Buka Koleksi')
  const extra={...sample,position:77,tags:'cetak, jersey',discount:25}
  const invalid=await (await change('import',{rows:[extra,extra],confirm:true})).json()
  assert.equal(invalid.errors.length,1)
  assert.equal((await change('import',{rows:[extra],confirm:true})).status,201)
  const inserted=(await (await send('admin/store',admin)).json()).products.find(x=>x.position===77)
  assert.equal(inserted.price,2250)
  assert.equal(inserted.list_price,3000)
  assert.equal((await change('products',{...extra,id:inserted.id,revision:1,previews:['data:image/jpeg;base64,/9j/']},'PUT')).status,200)
  assert.equal((await send('admin/cover/'+inserted.id+'?slide=1',admin)).status,200)
  assert.equal((await send('cover/'+inserted.id+'?slide=1','')).status,404)
  assert.equal((await send(access,admin)).status,403)
  const library=await (await send('library')).json()
  assert.equal(library.orders[0].status,'approved')
  assert.equal(library.orders[0].download_url,'/api/'+access)
  assert.equal((await (await send('library?history=1',admin)).json()).history.length,0)
  assert.ok(!JSON.stringify(library).includes('LocalExampleABC'))
  assert.equal((await change('products',{id,revision:2},'DELETE')).status,409)
  assert.equal((await change('orders',{...library.orders[0],status:'revoked'},'PUT')).status,200)
  assert.equal((await send(access)).status,403)
  assert.equal((await send('orders',session,'POST',order)).status,409)
  assert.equal((await change('products',{...sample,status:'published',position:2,price:0,drive_url:'https://drive.google.com/drive/u/0/folders/FolderExample123'})).status,400)
  const {id:free}=await (await change('products',{...sample,status:'published',position:2,price:0})).json()
  assert.equal((await (await send('orders',session,'POST',{product_id:free,price:0,revision:1})).json()).status,'approved')
  assert.equal((await send('download/'+free)).status,200)
  const revoked=(await (await send('library')).json()).orders.find(o=>o.product_id===id)
  assert.equal((await change('orders',{...revoked,status:'restore'},'PUT')).status,200)
  for(let i=1;i<10;i++)assert.equal((await send(access)).status,200)
  assert.equal((await send(access)).status,429)
  const {id:unused}=await (await change('products',{...sample,position:3})).json()
  assert.equal((await change('products',{id:unused,revision:1},'DELETE')).status,200)
  assert.equal((await call('logout',cookie,'POST')).status,200)
  assert.equal((await (await call('session',cookie)).json()).user,null)
  
  }finally{await mf.dispose()}
})

test('Drive service account streams only file contents and rejects redirects',async()=>{
 const {download}=await import('../worker/delivery.mjs')
 const {exportPKCS8,jwtVerify}=require('jose')
 const {privateKey,publicKey}=await generateKeyPair('RS256',{extractable:true})
 const client_email='service@example.org',private_key=await exportPKCS8(privateKey)
 const doc={id:55,drive_url:'https://drive.google.com/file/d/ExampleID12345/view',name:'Sample',format:'ZIP'}
 const DB={prepare:()=>({bind:()=>({first:async()=>doc,run:async()=>{}})})}
 const env={DB,DRIVE_SERVICE_ACCOUNT_JSON:JSON.stringify({client_email,private_key})}
 let redirect=false
 async function send(url,init){
  assert.equal(init.redirect,'manual')
  if(url==='https://oauth2.googleapis.com/token'){
   const {payload}=await jwtVerify(init.body.get('assertion'),publicKey,{issuer:client_email,audience:url})
   assert.equal(payload.scope,'https://www.googleapis.com/auth/drive.readonly')
   return Response.json({access_token:'mock'})
  }
  assert.equal(url,'https://www.googleapis.com/drive/v3/files/ExampleID12345?alt=media&supportsAllDrives=true')
  assert.equal(init.headers.Authorization,'Bearer mock')
  if(redirect)return Response.redirect(doc.drive_url)
  return new Response('mock binary',{headers:{'X-Origin':doc.drive_url}})
 }
 const get=()=>download(env,send,{id:1},2,()=>null)
 const file=await get()
 assert.equal(file.status,200)
 assert.equal(file.headers.get('X-Origin'),null)
 assert.equal(await file.text(),'mock binary')
 redirect=true
 const denied=await get()
 assert.equal(denied.status,502)
 assert.equal(denied.headers.get('location'),null)
 assert.doesNotMatch(await denied.text(),/ExampleID12345/)
})

test('Single download reservation across a transient outage, zero bytes and mid-flight revocation',async()=>{
 const {download}=await import('../worker/delivery.mjs')
 const row={id:12,revision:1,drive_url:'https://drive.google.com/file/d/ExampleID12345/view',name:'Kain',format:'ZIP'}
 let reserved=0,permitted=true,attempt=0,result=''
 const DB={prepare:sql=>({bind:(...params)=>({
  first:async()=>{
   if(sql.startsWith('INSERT INTO downloads'))return {id:++reserved}
   if(sql.includes("SET result='served'"))return permitted&&params.at(-1)===row.revision?{id:1}:null
   return {...row}
  },
  run:async()=>{result=params[0]}
 })})}
 const get=send=>download({DB},send,{id:1},10,()=>null)
 const response=await get(async()=>++attempt===1?new Response('offline',{status:503}):new Response('valid'))
 assert.equal(await response.text(),'valid')
 assert.equal(reserved,1)
 assert.equal(attempt,2)
 assert.equal((await get(async()=>new Response(null))).status,502)
 assert.equal(result,'error')
 assert.equal((await get(async()=>{row.revision++;return new Response('old')})).status,403)
 assert.equal(result,'revoked')
 assert.equal((await get(async()=>{permitted=false;return new Response('revoked')})).status,403)
 assert.equal(result,'revoked')
})
