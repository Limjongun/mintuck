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
    p.setDefaultTimeout(5000)
    const errors=[],unexpected=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.route('**/*',route=>{
      const req=route.request(),url=new URL(req.url())
      if(url.origin!==origin||req.method()!=='GET'){
        unexpected.push(req.method()+' '+url.pathname)
        return route.abort()
      }
      return route.continue()
    })
    const open=id=>p.click('#grid [data-action="open:adv-'+id+'"]')
    const close=async()=>{
      await p.keyboard.press('Escape')
      await p.waitForSelector('dialog[open]',{state:'detached'})
    }
    await p.goto(origin+'/#advance-ai')
    await p.waitForSelector('.advTile')
    assert.equal(await p.locator('.advTile').count(),15)
    assert.equal(await p.isVisible('#aiBar'),false)
    assert.equal(await p.isVisible('#bundle'),false)
    assert.equal(await p.isVisible('#advanceBar'),true)
    for(const width of [320,390,731,1024,1152,1440]){
      await p.setViewportSize({width,height:844})
      for(const hash of ['#home','#advance-ai']){
        await p.goto(origin+'/'+hash)
        await p.waitForSelector('#advanceBar',{state:hash==='#home'?'hidden':'visible'})
        const overflow=await p.evaluate(()=>[document.body,...document.querySelectorAll('header,.segments a')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>[x.tagName,x.scrollWidth,x.clientWidth]))
        assert.deepEqual(overflow,[],hash+' width '+width)
      }
      await open('dtf-enhance')
      await p.waitForFunction(()=>document.querySelector('#advSize')?.innerText.includes('3543 ×'))
      assert.equal(await p.evaluate(()=>{const x=document.querySelector('.advWorkspace');return x.scrollWidth<=x.clientWidth+1}),true)
      await close()
    }
    await p.setViewportSize({width:390,height:844})
    await p.click('header [data-action="search"]')
    await p.fill('#query','dtf')
    await p.click('#hits [data-action="open:adv-dtf-enhance"]')
    await p.fill('#advWidth','25.4')
    await p.selectOption('#advDpi',{label:'150 DPI'})
    await p.waitForFunction(()=>document.querySelector('#advSize').innerText.startsWith('1500 ×'))
    await p.fill('#advNotes','Pertahankan garis putih.')
    await p.click('.advManual summary')
    await p.click('#advManualCopy')
    await p.waitForFunction(()=>document.querySelector('#advFeedback').textContent.includes('tersalin'))
    const copied=await p.evaluate(()=>navigator.clipboard.readText())
    assert.match(copied,/25\.4 cm pada 150 DPI/)
    assert.match(copied,/Pertahankan garis putih/)
    await close()
    await p.goto(origin+'/#advance-ai/foto/image-upscale')
    await p.waitForFunction(()=>document.querySelector('#advSize')?.innerText==='1238 × 610 px · PNG')
    await p.click('[name=factor][value="4"]')
    assert.match(await p.innerText('#advSize'),/^2476 × 1220/)
    const png=await p.evaluate(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=90;canvas.height=70
      return canvas.toDataURL().split(',')[1]
    })
    await p.setInputFiles('#advFile',{name:'test.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
    await p.waitForFunction(()=>document.querySelector('#advSize').innerText.startsWith('360 × 280'))
    await p.setInputFiles('#advFile',{name:'bad.png',mimeType:'image/png',buffer:Buffer.from('broken')})
    await p.waitForSelector('#advError:not(:empty)')
    await p.click('.advOptions button[type=reset]')
    await p.waitForFunction(()=>document.querySelector('#advSize').innerText.startsWith('180 × 140'))
    await p.click('#advClear')
    await p.waitForFunction(()=>document.querySelector('#advSize').innerText.startsWith('1238 × 610'))
    await close()
    await p.goto(origin+'/#advance-ai/desain-cetak/dtf-enhance')
    await p.waitForSelector('#advWidth')
    await close()
    assert.equal(await p.locator('.advTile').count(),2)
    await p.goto(origin+'/#advance-ai')
    await p.waitForSelector('[data-action="save:adv-image-upscale"]')
    await p.click('[data-action="save:adv-image-upscale"]')
    await p.click('[data-action="saved"]')
    await p.click('dialog [data-action="open:adv-image-upscale"]')
    await p.waitForSelector('#advPhoto')
    await close()
    for(const id of ['image-restoration','product-studio','logo-rebuild','image-extend','background-replace','portrait-retouch']){
      await open(id)
      await p.waitForFunction(()=>document.querySelector('#advPhoto')?.naturalWidth>0)
      assert.ok(await p.innerText('#advSize'))
      await close()
    }
    for(const segment of ['ai-tools','produk-digital','tools']){
      await p.click('header [data-segment="'+segment+'"]')
      await p.waitForSelector('header [data-segment="'+segment+'"][aria-current]')
      assert.equal(await p.isVisible('#advanceBar'),false)
      assert.equal(await p.isVisible('#aiBar'),segment==='ai-tools')
    }
    await p.goto(origin+'/#advance-ai')
    await open('image-upscale')
    await p.waitForSelector('#advPhoto')
    assert.equal(await p.locator('#advGenerate').count(),0)
    await close()
    await p.route('**/api/auth/session',route=>route.fulfill({json:{user:{id:'fixture',role:'admin',name:'Test'}}}))
    const sessions=[]
    let calls=0,params
    await p.route('**/api/advance/prompt',route=>{
      sessions.push(route.request().headers()['x-advance-session'])
      params=route.request().postDataJSON()
      calls++
      return calls===1?route.fulfill({status:429,json:{error:'quota'}}):route.fulfill({json:{prompt:'Rapikan tepi putih.'}})
    })
    await p.reload()
    await p.waitForSelector('#entry[aria-label="Akun Google"]')
    await open('dtf-enhance')
    await p.waitForSelector('#advVision')
    await p.click('.advManual summary')
    assert.match(await p.innerText('#advDisclosure'),/OpenCode Go/)
    assert.match(await p.innerText('.advGenerate strong'),/V4.1 Flash 1214/)
    await p.setInputFiles('#advFile',{name:'private.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
    await p.waitForFunction(()=>document.querySelector('#advDimensions').textContent.startsWith('90 × 70'))
    assert.equal(calls,0)
    await p.click('#advGenerate')
    await p.waitForFunction(()=>document.querySelector('#advStatus').textContent.includes('Batas penggunaan OpenCode Go'))
    assert.equal(calls,1)
    assert.deepEqual(Object.keys(params).sort(),['brief','tool'])
    assert.ok(!JSON.stringify(params).includes('private.png'))
    assert.match(params.brief,/90 × 70/)
    await p.click('#advGenerate')
    await p.waitForSelector('#advPrompt')
    assert.match(await p.innerText('#advStatus'),/Gambar belum diproses/)
    await p.click('#advCopyAI')
    await p.waitForFunction(()=>document.querySelector('#advStatus').textContent.includes('tersalin'))
    assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),'Rapikan tepi putih.')
    await p.fill('#advNotes','Jaga detail')
    assert.equal(await p.isVisible('#advPrompt'),false)
    assert.equal(calls,2)
    assert.match(sessions[0],/^[a-f0-9-]{36}$/)
    assert.equal(sessions[0],sessions[1])
    await close()
    assert.deepEqual(errors,[])
    assert.deepEqual(unexpected,[])
    console.log('Advance AI: eight previews, navigation, six widths, search, saved items, input, size, clipboard and network checks passed')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
