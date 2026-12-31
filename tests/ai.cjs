// Run with Playwright + Chromium. Loads real AI models, with no external app API.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {createServer}=require('node:http')
const {readFile}=require('node:fs/promises')
const {resolve,extname,sep}=require('node:path')
const root=resolve(__dirname,'../dist')
const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.woff':'font/woff','.svg':'image/svg+xml'}
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost')
  const f=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname))
  if(req.method!=='GET'||!f.startsWith(root+sep)){res.writeHead(403);return res.end()}
  if(url.pathname.startsWith('/api/')){
    res.setHeader('Content-Type','application/json')
    return res.end(JSON.stringify({user:null,categories:[],products:[],subcategories:[]}))
  }
  try{
    res.setHeader('Content-Type',types[extname(f)]||'application/octet-stream')
    if(process.env.ART_MODELS&&/^\/fixtures\/\w+$/.test(url.pathname))
      return res.end(await readFile(resolve(process.env.ART_MODELS,url.pathname.slice(10))))
    let data=await readFile(f)
    if(process.env.ART_MODELS&&url.pathname==='/ai/models.js')
      data=data.toString().replace('const names =', "for(const k of Object.keys(assets))assets[k][0]='/fixtures/'+k;const names =")
    res.end(data)
  }
  catch{res.writeHead(404);res.end()}
})
async function testAudio(p,origin,fixture,network){
  await p.goto(origin+'/#ai-tools/audio')
  await p.waitForSelector('.sound-art')
  if(await p.locator('#more').isVisible())await p.click('#more')
  const items=await p.evaluate(()=>MiniAI.items.filter(a=>a.audio).map(({mode,ext})=>({mode,ext})))
  assert.equal(items.length,15)
  for(const {mode,ext} of items){
    await p.click('[data-action="open:ai-'+mode+'"]')
    await p.waitForSelector('#sndGo')
    if(mode==='record'){
      await p.click('#sndMic')
      await p.waitForSelector('.recording')
      await p.waitForTimeout(5500)
      await p.click('#sndMic')
      await p.waitForSelector('#sndPreview')
    }else{
      if(mode==='transcript'){
        await p.setInputFiles('#sndFile',{name:'empty.wav',mimeType:'audio/wav',buffer:Buffer.alloc(0)})
        await p.waitForSelector('#sndStatus.bad')
        assert.ok(await p.isDisabled('#sndGo'))
      }
      await p.setInputFiles('#sndFile',mode==='video'&&process.env.VIDEO_FIXTURE||fixture)
    }
    if(mode==='transcript'){
      await p.click('#sndGo')
      await p.click('#sndStop')
      await p.waitForSelector('#sndGo:enabled')
    }
    const before=network.length
    await p.click('#sndGo')
    await p.waitForSelector('#soundSave:visible,#sndStatus.bad',{timeout:240000})
    assert.equal(await p.locator('#sndStatus.bad').count(),0,mode+' '+await p.textContent('#sndStatus'))
    if(mode!=='transcript')assert.equal(network.length,before,'Unexpected re-download')
    if(mode==='subtitle'){
      await p.locator('[data-key=text]').first().fill('Teks untuk dibagi')
      await p.locator('[data-split]').first().click()
      const start=p.locator('[data-key=start]').nth(1)
      const valid=await start.inputValue()
      await start.fill('0')
      await p.click('#soundSave')
      await p.waitForSelector('#sndStatus.bad')
      await start.fill(valid)
    }
    if(mode==='interview')await p.locator('[data-key=speaker]').first().fill('Peneliti')
    if(ext==='WAV'){
      await p.waitForFunction(()=>document.querySelector('#trimPlayer').duration>0)
      await p.evaluate(()=>document.querySelector('#trimPlayer').play())
      await p.waitForFunction(()=>document.querySelector('#trimPlayer').currentTime>0)
    }
    assert.ok(await p.evaluate(()=>document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth+2))
    const dl=p.waitForEvent('download')
    await p.click('#soundSave')
    const download=await dl
    assert.ok(download.suggestedFilename().endsWith('.'+ext.toLowerCase()))
    const bytes=await readFile(await download.path())
    assert.ok(bytes.length>0)
    if(ext==='WAV')assert.equal(bytes.readUInt32LE(40),bytes.length-44)
    if(mode==='subtitle')assert.match(bytes.toString(),/ --> .*\nTeks\n/)
    if(mode==='interview')assert.match(bytes.toString(),/Peneliti: /)
    await p.click('#modal [data-action=close]')
    await p.waitForSelector('#sndGo',{state:'detached'})
    console.log('Audio OK',mode,ext)
  }
}

async function run(){
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
  const fixture=process.env.AUDIO_FIXTURE
  const flags=fixture?['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+resolve(fixture)]:[]
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader',...flags]})
  try{
    const p=await browser.newPage()
    const errors=[],network=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(r.url().startsWith('https:'))network.push(r.method())})
    const origin='http://127.0.0.1:'+server.address().port
    await p.goto(origin+'/#ai-tools')
    await p.waitForSelector('.ai-tile')
    for(const width of [320,390,730,731,860,1024,1440]){
      await p.setViewportSize({width,height:844})
      assert.equal(await p.evaluate(()=>document.body.scrollWidth),width)
    }
    await p.setViewportSize({width:390,height:844})
    while(await p.locator('#more').isVisible())await p.click('#more')
    assert.equal(await p.locator('.sound-art').count(),15)
    assert.equal(await p.locator('.scan-art').count(),8)
    assert.equal(await p.locator('.sign-art').count(),1)
    assert.equal(await p.locator('.batch-art').count(),1)
    assert.equal(await p.locator('.creative-art').count(),2)
    const ids=await p.locator('.ai-tile:not(:has(.sound-art,.scan-art,.sign-art,.batch-art,.creative-art))>button:first-child').evaluateAll(bs=>bs.map(b=>b.dataset.action))
    assert.equal(new Set(ids).size,20)
    assert.equal(network.length,0)
    const close=async()=>{
      await p.click('#modal [data-action=close]')
      await p.waitForSelector('#modal .content',{state:'detached'})
    }
    for(const id of ids){
      const start=network.length
      await p.click('[data-action="'+id+'"]')
      await p.click('#aiSample')
      await p.click('#aiGo')
      await p.waitForSelector('#aiSave:visible,#aiStatus.bad',{timeout:240000})
      assert.equal(await p.locator('#aiStatus.bad').count(),0,id+' '+await p.textContent('#aiStatus'))
      if(id==='open:ai-sticker')assert.equal(network.length,start,'Cached U2NetP was fetched again')
      if(id==='open:ai-pas'){
        await p.selectOption('#tool','erase')
        await p.locator('#aiOutput').click()
        await p.selectOption('#tool','')
        await p.click('#compare')
        await p.click('#compare')
      }
      const download=p.waitForEvent('download')
      await p.click('#aiSave')
      const bytes=await readFile(await (await download).path())
      assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
      const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20)
      assert.ok(width>0&&height>0)
      if(id==='open:ai-sr')assert.equal(width,160)
      console.log(id,width,height)
      await close()
    }
    if(fixture)await testAudio(p,origin,fixture,network)
    assert.ok(network.every(method=>method==='GET'))
    await p.click('[data-action=models]')
    await p.click('[data-clear=mod]')
    await p.waitForSelector('[data-get=mod]')
    await close()
    await p.goto(origin+'/#ai-tools/privasi')
    await p.waitForSelector('.a-hide')
    assert.equal(await p.locator('.ai-tile').count(),2)
    await p.goto(origin+'/#tools')
    await p.waitForSelector('#grid .tile:not(.ai-tile)')
    assert.match(await p.textContent('#tally'),/134 alat/)
    assert.deepEqual(errors,[])
    console.log('MintTuck AI OK')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
