// Run after npm run build. Uses local fixtures only.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {createServer}=require('node:http')
const {readFile}=require('node:fs/promises')
const {resolve,extname,sep}=require('node:path')
const root=resolve(__dirname,'../dist')
const types={'.wasm':'application/wasm','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.woff':'font/woff','.svg':'image/svg+xml'}
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost')
  const f=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname))
  if(req.method!=='GET'||!f.startsWith(root+sep)){res.writeHead(403);return res.end()}
  if(url.pathname.startsWith('/api/')){
    res.setHeader('Content-Type','application/json')
    return res.end(JSON.stringify({user:null,categories:[],products:[],subcategories:[]}))
  }
  try{res.setHeader('Content-Type',types[extname(f)]||'application/octet-stream');res.end(await readFile(f))}
  catch{res.writeHead(404);res.end()}
})
async function run(){
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
  const origin='http://127.0.0.1:'+server.address().port
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write']})
    p.setDefaultTimeout(6000)
    const errors=[],calls=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    const url=origin+'/#advance-ai/generator',deep=url+'/jersey-pattern'
    await p.goto(deep)
    await p.waitForSelector('#genLogin')
    assert.equal(await p.locator('#genRun').count(),0)
    await p.route('**/api/auth/session',async r=>{
     await new Promise(done=>setTimeout(done,220))
     await r.fulfill({json:{user:{id:'a',role:'admin',name:'Fixture'}}})
    })
    await p.route('**/api/advance/design',r=>{
     const data=r.request().postDataJSON()
     calls.push(data)
     return data.prompt==='fail'?r.fulfill({status:502,json:{error:'output'}}):r.fulfill({json:{svg:'<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000"><circle cx="500" cy="500" r="350" fill="#43a"/></svg>'}})
    })
    await p.goto(origin+'/')
    await p.goto(deep)
    await p.waitForSelector('#genRun')
    await p.keyboard.press('Escape')
    await p.waitForSelector('dialog[open]',{state:'detached'})
    const tools=await p.locator('.advTile button[data-action^="open:"]').evaluateAll(a=>a.map(el=>el.dataset.action))
    assert.equal(tools.length,7)
    for(const [i,action] of tools.entries()){
     await p.setViewportSize({width:[390,320,731,1024,1280,375,1440][i],height:844})
     await p.locator('.advTile [data-action="'+action+'"]').click()
     await p.waitForSelector('#genRun')
     assert.ok(await p.isDisabled('#genRun'))
     assert.ok(await p.evaluate(()=>document.querySelector('.gen').scrollWidth<=document.querySelector('.gen').clientWidth+1))
     if(i===0){
      await p.setInputFiles('#genFile',{name:'broken.png',mimeType:'image/png',buffer:Buffer.from('broken')})
      await p.waitForFunction(()=>document.querySelector('#genStatus').textContent.includes('tidak terbaca'))
      assert.ok(await p.isDisabled('#genRun'))
     }
     for(const kind of ['prompt','both','image']){
      const selected=kind==='both'?'gpt-6-luna':kind==='image'?'quick':'deepseek-v4.1-flash'
      await p.selectOption('#genModel',selected)
      assert.equal(await p.isVisible('#genPrivacy'),kind==='both')
      if(kind==='prompt')await p.click('#genExample')
      if(kind==='both'){
       await p.setInputFiles('#genFile',resolve(root,'advance/sample-4.webp'))
       await p.waitForSelector('#genThumb')
      }
      if(kind==='image')await p.fill('#genPrompt','')
      const prev=calls.length
      assert.equal(prev,3*i+['prompt','both','image'].indexOf(kind))
      await p.click('#genRun')
      await p.waitForSelector('#genSvg')
      const last=calls.at(-1)
      assert.equal(last.model,selected==='quick'?'deepseek-v4.1-flash':selected)
      assert.equal(!!last.quick,kind==='image')
      assert.equal(last.colors,0)
      assert.equal('open:adv-'+last.tool,action)
      assert.equal(Boolean(last.prompt),kind!=='image')
      assert.equal(Boolean(last.image),kind!=='prompt')
      if(last.image)assert.match(last.image,/^data:image\/jpeg;base64,/)
      if(i===0&&kind==='both'){
       await p.click('#genRepeat')
       await p.waitForFunction(()=>document.querySelector('#genArt').naturalWidth===1440)
       for(const id of ['genSvg','genPng']){
        const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)])
        const bytes=await readFile(await dl.path())
        if(id==='genSvg')assert.match(bytes.toString(),/<circle/)
        else assert.equal(bytes.readUInt32BE(16),2000)
       }
      }
     }
     await p.click('#genClear')
     assert.ok(await p.isHidden('#genFiles'))
     assert.ok(await p.isDisabled('#genRun'))
     if(i===6){
      await p.fill('#genPrompt','fail')
      await p.click('#genRun')
      await p.waitForFunction(()=>document.querySelector('#genStatus').textContent.includes('tidak lengkap'))
      assert.ok(await p.isHidden('#genFiles'))
     }
     await p.keyboard.press('Escape')
     await p.waitForSelector('dialog[open]',{state:'detached'})
    }
    assert.deepEqual(errors,[])
    console.log('7 generators × 3 input modes, guest/admin, repeat, invalid output and SVG/PNG downloads passed')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
