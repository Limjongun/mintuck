// Run with Playwright + Chromium. Loads real AI models, with no external app API.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {createServer}=require('node:http')
const {readFile}=require('node:fs/promises')
const {resolve,extname,sep}=require('node:path')
const root=resolve(__dirname,'../dist')
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.woff':'font/woff','.svg':'image/svg+xml'}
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
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader']})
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
    await p.click('#more')
    const ids=await p.locator('.ai-tile>button:first-child').evaluateAll(bs=>bs.map(b=>b.dataset.action))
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
    assert.match(await p.textContent('#tally'),/120 alat/)
    assert.deepEqual(errors,[])
    console.log('MintTuck AI OK')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
