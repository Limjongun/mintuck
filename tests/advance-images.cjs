// Real local inference and downloads with mocked admin and DeepSeek responses.
// Set ART_MODELS to a directory containing manifest assets by key. Without it, GET the pinned public assets for the image models.
const {chromium}=require('playwright')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
const {createServer}=require('node:http')
const dist=resolve(__dirname,'../dist')
const {assets}=Function(readFileSync(dist+'/ai/models.js','utf8').replace('return {names,','return {assets,names,')+';return MintModels')()
const requests=[]
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname
 if(path.startsWith('/api/')){res.setHeader('Content-Type','application/json');return res.end('{"products":[],"subcategories":[]}')}
 const file=path==='/'?'/index.html':path
 try{
  if(process.env.ART_MODELS&&file.startsWith('/fixtures/')){
   const key=file.slice(10)
   if(!Object.hasOwn(assets,key))throw Error()
   requests.push(key)
   return res.end(readFileSync(resolve(process.env.ART_MODELS,key)))
  }
  let bytes=readFileSync(dist+file)
  if(process.env.ART_MODELS&&file==='/ai/models.js'){
   bytes=bytes.toString().replace('const names =', "for(const k of Object.keys(assets))assets[k][0]='/fixtures/'+k;const names =")
  }
  res.setHeader('Content-Type',({html:'text/html',js:'text/javascript',mjs:'text/javascript',webp:'image/webp',css:'text/css'})[file.split('.').pop()]||'application/octet-stream')
  res.end(bytes)
 }catch{res.writeHead(404);res.end()}
})
async function run(){
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
 const origin='http://127.0.0.1:'+server.address().port
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}})
  const errors=[],calls=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/api/auth/session',r=>r.fulfill({json:{user:{id:'test',role:'admin',name:'Test'}}}))
  await p.route('**/api/advance/analyze',r=>{
   const body=r.request().postDataJSON()
   calls.push(body)
   return r.fulfill({json:{plan:{kind:'photo',issue:'normal',colors:6,edge:65,contrast:4,saturation:2,warmth:1,light:'right'}}})
  })
  await p.goto(origin+'/#advance-ai')
  await p.waitForSelector('#entry[aria-label="Akun Google"]')
  const tools=['image-extend','logo-rebuild','product-studio','portrait-retouch','background-replace','image-upscale','image-restoration','dtf-enhance']
  for(const tool of tools){
   const start=Date.now()
   await p.click('#grid [data-action="open:adv-'+tool+'"]')
   await p.waitForSelector('#advRun:enabled')
   if(['image-upscale','dtf-enhance','image-restoration'].includes(tool)){
    const src=await p.evaluate(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=137;canvas.height=210
      const ctx=canvas.getContext('2d')
      ctx.fillStyle='black';ctx.fillRect(0,0,137,210)
      ctx.fillStyle='white';ctx.fillRect(15,25,105,165)
      ctx.fillStyle='red';ctx.font='bold 35px Arial';ctx.fillText('Test',24,105)
      return canvas.toDataURL().split(',')[1]
    })
    await p.setInputFiles('#advFile',{name:'private.png',mimeType:'image/png',buffer:Buffer.from(src,'base64')})
    await p.waitForFunction(()=>document.querySelector('#advDimensions').innerText.startsWith('137 × 210'))
   }
   if(tool==='image-upscale'){
    await p.click('[name=factor][value="4"]')
    await p.fill('#advRange','71')
    await p.click('#advRun')
    await p.click('#advCancel')
    assert.equal(await p.isVisible('#advDownload'),false)
    assert.equal(calls.length,tools.indexOf(tool))
   }
   if(tool==='dtf-enhance')await p.fill('#advWidth','5')
   assert.equal(await p.isChecked('#advVision'),false)
   await p.check('#advVision')
   await p.click('#advRun')
   await p.waitForSelector('#advDownload:visible,.advFailed',{timeout:180000})
   assert.equal(await p.isVisible('#advDownload'),true,await p.innerText('#advProcessing'))
   assert.equal(calls.length,tools.indexOf(tool)+1)
   const body=calls.at(-1)
   assert.equal(body.tool,tool)
   assert.match(body.image,/^data:image\/jpeg;base64,/)
   assert.ok(!body.brief.includes('private.png'))
   const dims=await p.evaluate(async url=>{const im=new Image();im.src=url;await im.decode();return Math.max(im.width,im.height)},body.image)
   assert.ok(dims<=384)
   await p.fill('#advCompare','25')
   assert.equal(await p.locator('.advFrame').evaluate(c=>c.style.getPropertyValue('--split')),'25%')
   const [file]=await Promise.all([p.waitForEvent('download'),p.click('#advDownload')])
   const b=readFileSync(await file.path())
   assert.ok(b.length>200)
   if(tool==='logo-rebuild'){
    assert.match(b.toString(),/<path /)
    assert.ok(!b.toString().includes('<image'))
   }else{
    const w=b.readUInt32BE(16),h=b.readUInt32BE(20)
    assert.equal(b.subarray(1,4).toString(),'PNG')
    if(tool==='dtf-enhance'){
     assert.equal(w,591)
     assert.equal(b.readUInt32BE(b.indexOf('pHYs')+4),11811)
     const alpha=await p.evaluate(()=>{const ctx=document.querySelector('.advFrame canvas').getContext('2d');return [ctx.getImageData(1,1,1,1).data[3],ctx.getImageData(210,210,1,1).data[3]]})
     assert.deepEqual(alpha,[0,255])
    }
    if(tool==='image-upscale')assert.deepEqual([w,h],[548,840])
    if(tool==='image-restoration')assert.deepEqual([w,h],[137,210])
    if(tool==='image-extend')assert.deepEqual([w,h],[619,348])
   }
   console.log(tool,file.suggestedFilename(),b.length+' bytes',Date.now()-start+'ms')
   await p.fill('#advNotes','Revisi')
   assert.equal(await p.isVisible('#advDownload'),false)
   await p.keyboard.press('Escape')
   await p.waitForSelector('dialog[open]',{state:'detached'})
  }
  assert.deepEqual(errors,[])
  await p.close()
  {
   const p=await browser.newPage({viewport:{width:360,height:760}})
  const submitted=[]
  p.on('request',r=>{if(r.method()==='POST')submitted.push(r.url())})
  await p.goto(origin+'/#advance-ai')
  for(const [tool,format,magic] of [['image-extend','JPG','ffd8'],['image-extend','WebP','52494646'],['logo-rebuild','PDF vektor','25504446'],['logo-rebuild','PNG transparan','89504e47']]){
   await p.click('#grid [data-action="open:adv-'+tool+'"]')
   await p.waitForSelector('#advRun:enabled')
   assert.equal(await p.locator('#advVision').count(),0)
   await p.selectOption('#advFormat',{label:format})
   await p.click('#advRun')
   await p.waitForSelector('#advDownload:visible,.advFailed',{timeout:60000})
   assert.equal(await p.isVisible('#advDownload'),true,await p.innerText('#advProcessing'))
   const [file]=await Promise.all([p.waitForEvent('download'),p.click('#advDownload')])
   const b=readFileSync(await file.path())
   assert.equal(b.subarray(0,magic.length/2).toString('hex'),magic)
   console.log(tool,format,b.length)
   await p.keyboard.press('Escape')
   await p.waitForSelector('dialog[open]',{state:'detached'})
  }
  assert.deepEqual(submitted,[])
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
