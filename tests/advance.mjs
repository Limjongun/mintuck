import test from 'node:test'
import assert from 'node:assert/strict'
import {makeWorker} from '../worker/index.mjs'

const origin='https://minttuck.ekoalem55.workers.dev'
const input={tool:'dtf-enhance',brief:'Kain hitam, 30 cm, PNG transparan'}
const secret='dummy-fixture'
async function call({route='prompt',role='admin',session=null,allowed=true,source=origin,body=input,type='application/json',provider=200,finish='stop',output='Rapikan tepi.',method='POST'}={}){
 let received
 const env={APP_ORIGIN:origin,OPENCODE_API_KEY:secret,
  DB:{prepare:()=>({bind:()=>({first:async()=>({id:'test',role})})})},
  ADVANCE_LIMIT:{limit:async()=>({success:allowed})}}
 const req=new Request(origin+'/api/advance/'+route,{method,headers:{Origin:source,'Content-Type':type,
  ...(session?{'X-Advance-Session':session}:{}),Cookie:role?'__Host-mt_session=fixture':''},body:method==='POST'?JSON.stringify(body):undefined})
 const worker=makeWorker(undefined,async(url,opts)=>{
  received={url,opts}
  if(!provider)throw Error('offline')
  return Response.json({choices:[{finish_reason:finish,message:{content:output}}],debug:secret},{status:provider})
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

const design={tool:'jersey-pattern',style:'Racing',ratio:'3:2',colors:5,transparent:true,prompt:'Motif bintang'}
const artwork=JSON.stringify({elements:[{tag:'path',d:'M0 0L100 30L10 80Z',fill:'#dfff66'},{tag:'text',x:5,y:10,text:'<toko> & Jaya'}]})
test('Generator validates admin, origin, limits, settings and optional JPEG before model access',async()=>{
 for(const [over,expected] of [[{role:null},401],[{role:'user'},403],[{source:'https://invalid.test'},403],[{allowed:false},429],[{method:'GET'},405],
 ...[{image:frame(769,1)},{image:'https://example.org/x'},{image:''},{prompt:'   '},{prompt:'x'.repeat(5001)},{tool:'image-upscale'},{model:'other'},{model:'gpt-6-luna',quick:true},{quick:'x'},{colors:-2},{style:'unknown'},{ratio:'auto'},{transparent:null},{extra:1}].map(change=>[{body:{...design,...change}},400]),
 [{body:{...design,image:'x'.repeat(625000)}},413]]){
  const r=await call({route:'design',body:design,...over})
  assert.equal(r.status,expected)
  assert.equal(r.received,undefined)
 }
})
test('DeepSeek generates geometry from prompt, image and both for every generator',async()=>{
 for(const tool of ['logo-redraw','vectorizer','typography','jersey-pattern','sticker','banner','dtf-design']){
  for(const settings of [{},{image:frame(768,600),prompt:''},{image:frame(300,300)}]){
   const body={...design,tool,...settings}
   const {received,status,data}=await call({route:'design',body,output:artwork})
   assert.equal(status,200)
   assert.equal(data.model,'deepseek-v4.1-flash')
   assert.match(data.svg,/viewBox="0 0 1200 800"/)
   assert.match(data.svg,/&lt;toko&gt; &amp; Jaya/)
   assert.match(data.svg,/<path d="M0 0L100 30L10 80Z"/)
   const {messages,model}=JSON.parse(received.opts.body)
   assert.ok(!('max_tokens' in JSON.parse(received.opts.body)))
   assert.equal(model,data.model)
   assert.match(messages[0].content,/1200 × 800/)
   const item=messages[1].content
   if(body.image)assert.equal(item[1].image_url.url,body.image)
   else assert.equal(typeof item,'string')
   if(body.prompt)assert.ok(JSON.stringify(item).includes(body.prompt))
  }
 }
})
test('Design output rejects markup, links, active content, invalid shapes and provider failures',async()=>{
 const path={tag:'path',d:'M0 0L10 10'}
 assert.equal((await call({route:'design',body:design,finish:'length'})).data.error,'truncated')
 for(const output of ['<svg></svg>','{}','{"elements":[]}',...[
  {tag:'script'},{tag:'foreignObject'},{tag:'image',href:'https://invalid.test'},{tag:'__proto__'},
  {...path,onclick:'x'},{...path,style:'fill:red'},{...path,fill:'url(https://invalid.test)'},{...path,d:'M0 0L10 10" onload="x'},
  {...path,transform:'translate(1) url(x)'},{tag:'rect',width:10,height:'10px'},{tag:'text',text:'\u0000'}
 ].map(el=>JSON.stringify({elements:[el]}))]){
  const r=await call({route:'design',body:design,output})
  assert.equal(r.status,502)
  assert.equal(r.data.error,'output')
 }
 assert.equal((await call({route:'design',body:design,provider:429})).status,429)
})

test('Common model SVG property variants become canonical attributes, duplicate names rejected',async()=>{
 const shape={tag:'circle',r:20,stroke:'#111',strokeWidth:4,fill:'none'}
 const request=el=>call({route:'design',body:design,output:JSON.stringify({elements:[el]})})
 assert.match((await request(shape)).data.svg,/stroke-width="4"/)
 assert.equal((await request({...shape,'stroke-width':5})).status,502)
})

test('Luna and DeepSeek support complex art with strictly local gradients',async()=>{
 const g={id:'ink',type:'linear',stops:[[0,'#000000'],[1,'#ffaa66']]}
 const elements=Array.from({length:650},(_,cx)=>({tag:'circle',cx,cy:200,r:10,fill:'url(#ink)',opacity:0.9}))
 for(const model of ['gpt-6-luna','deepseek-v4.1-flash']){
  const go=gradient=>call({route:'design',body:{...design,colors:0,model},output:JSON.stringify({elements,gradients:[gradient]})})
  const {received,data}=await go(g)
  assert.equal(JSON.parse(received.opts.body).model,model)
  assert.equal(data.svg.match(/<circle/g).length,650)
  assert.match(data.svg,/<linearGradient/)
  assert.equal((await go({...g,id:'bad" onclick="run'})).status,502)
  assert.equal((await go({...g,stops:[[0,'#ffffff'],[1,'url(x)']]})).status,502)
 }
})

test('Only explicit DeepSeek fast mode disables design reasoning, without a token cap',async()=>{
 for(const quick of [true,false]){
  const body={...design,model:'deepseek-v4.1-flash',quick}
  const r=await call({route:'design',body,output:artwork})
  const request=JSON.parse(r.received.opts.body)
  assert.equal(r.status,200)
  assert.equal(request.thinking?.type,quick?'disabled':undefined)
  assert.equal('max_tokens' in request,false)
 }
})
