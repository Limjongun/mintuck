import test from 'node:test'
import assert from 'node:assert/strict'
import {makeWorker} from '../worker/index.mjs'

const origin='https://minttuck.ekoalem55.workers.dev'
const input={tool:'dtf-enhance',brief:'Kain hitam, 30 cm, PNG transparan'}
const secret='dummy-fixture'
async function call({route='prompt',role='admin',session=null,allowed=true,source=origin,body=input,type='application/json',provider=200,output='Rapikan tepi.',method='POST'}={}){
 let received
 const env={APP_ORIGIN:origin,OPENCODE_API_KEY:secret,
  DB:{prepare:()=>({bind:()=>({first:async()=>({id:'test',role})})})},
  ADVANCE_LIMIT:{limit:async()=>({success:allowed})}}
 const req=new Request(origin+'/api/advance/'+route,{method,headers:{Origin:source,'Content-Type':type,
  ...(session?{'X-Advance-Session':session}:{}),Cookie:role?'__Host-mt_session=fixture':''},body:method==='POST'?JSON.stringify(body):undefined})
 const worker=makeWorker(undefined,async(url,opts)=>{
  received={url,opts}
  if(!provider)throw Error('offline')
  return Response.json({choices:[{message:{content:output}}],debug:secret},{status:provider})
 })
 const res=await worker.fetch(req,env)
 const data=await res.json()
 assert.match(res.headers.get('Cache-Control'),/no-store/)
 assert.ok(!JSON.stringify(data).includes(secret))
 return {status:res.status,data,received}
}
test('Advance AI requires admin, same origin, POST, valid bounded JSON and available quota',async()=>{
 for(const [opts,code] of [[{role:null},401],[{role:'user'},403],[{source:'https://example.org'},403],
  [{session:'no-uuid'},400],[{allowed:false},429],[{method:'GET'},405],[{type:'image/png'},415],[{body:{...input,image:'xyz'}},400],
  [{body:{...input,brief:'x'.repeat(6400)}},413],[{body:{...input,tool:'other'}},400],
  [{body:{...input,brief:'data:image/png;base64,xyz'}},400]]){
  const {status,received}=await call(opts)
  assert.equal(status,code)
  assert.equal(received,undefined)
 }
})
test('Advance AI uses only the fixed OpenCode Go model and sends text without account data',async()=>{
 const session=crypto.randomUUID()
 const {status,data,received:{url,opts}}=await call({session})
 assert.equal(opts.headers['x-opencode-session'],session)
 assert.equal(opts.headers['User-Agent'],'MintTuck-Advance-AI/1.0')
 assert.equal(opts.headers.Cookie,undefined)
 assert.equal(status,200)
 assert.equal(url,'https://opencode.ai/inference/go/openai/v1/chat/completions')
 assert.equal(opts.headers.Authorization,'Bearer '+secret)
 assert.equal(opts.redirect,'manual')
 assert.equal(JSON.parse(opts.body).model,'deepseek-v4.1-flash')
 assert.ok(!opts.body.includes(secret)&&!opts.body.includes('fixture'))
 assert.equal(data.prompt,'Rapikan tepi.')
})
test('Advance AI handles limits, provider errors and malformed responses',async()=>{
 for(const [opts,expected] of [[{provider:429},429],[{provider:401},503],[{provider:500},502],[{provider:0},502],[{output:''},502],[{output:secret},502]]){
  const {status,data}=await call(opts)
  assert.equal(status,expected)
  assert.ok(!data.prompt)
  if(opts.provider===429)assert.equal(data.error,'quota')
 }
})
const frame=(height,width)=>{
 const bytes=Buffer.from('ffd8ffc0000b080001000101011100ffd9','hex')
 bytes.writeUInt16BE(height,7)
 bytes.writeUInt16BE(width,9)
 return 'data:image/jpeg;base64,'+bytes.toString('base64')
}
test('Analysis gates preview, origin, size and image type before calling OpenCode',async()=>{
 const route='analyze',body={...input,image:frame(320,200)}
 for(const [opts,expected] of [
  [{role:null},401],[{role:'user'},403],[{source:'https://example.org'},403],[{allowed:false},429],
  [{body:input},400],[{body:{...body,image:frame(120,385)}},400],
  [{body:{...body,image:'https://example.org/preview'}},400],[{body:{...body,image:'data:image/jpeg;base64,QQ=='}},400],
  [{body:{...body,image:'a'.repeat(196608)}},413],[{body:{...body,filename:'name'}},400]]){
   const r=await call({route,body,...opts})
   assert.equal(r.status,expected)
   assert.equal(r.received,undefined)
 }
})
test('Analysis forwards one JPEG, clamps numeric settings and drops extra fields',async()=>{
 const route='analyze',body={...input,image:frame(384,260)}
 const plan={kind:'illustration',light:'right',issue:'normal',contrast:70,warmth:-70,saturation:0,edge:71,colors:6}
 const res=await call({route,body,output:JSON.stringify({...plan,extra:'ignored'})})
 assert.equal(res.status,200)
 assert.deepEqual(res.data.plan,{...plan,contrast:15,warmth:-15})
 assert.equal(JSON.parse(res.received.opts.body).messages[1].content[1].image_url.url,body.image)
 for(const output of ['not JSON',JSON.stringify({...plan,light:'<script>'}),JSON.stringify({...plan,edge:null})]){
  assert.equal((await call({route,body,output})).status,502)
 }
})
