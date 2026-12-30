// Optional browser inference smoke test. With ART_MODELS, use previously downloaded
// manifest assets by key. Without it, GET the pinned public assets (~516 MB).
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
  for(const slug of (process.env.REDRAW_ONLY?['redraw']:['redraw','restorasi','x4plus','pewarnaan','image-to-prompt'])){
   const name=slug==='x4plus'?'restorasi':slug
   const p=await browser.newPage({viewport:{width:360,height:760}})
   requests.length=0
   p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))})
   await p.goto(origin+'/#ai-tools/studio/'+name)
   const data=await p.evaluate(async name=>{
     const image=new Image()
     image.src='/ai/sample.webp';await image.decode()
     const c=document.createElement('canvas'),ctx=c.getContext('2d')
     c.width=c.height=['redraw','restorasi'].includes(name)?96:352
     if(name==='pewarnaan')ctx.filter='grayscale(1)'
     ctx.drawImage(image,0,0,c.width,c.height)
     return c.toDataURL().split(',')[1]
   },name)
   await p.setInputFiles('#artFile',{name:'sample.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')})
   assert.equal(requests.length,0)
   if(name==='redraw'){
    await p.click('#rdAll')
    await p.selectOption('[name=bg]','keep')
    await p.click('#rdProcess')
    await p.waitForSelector('#rdPalette input,.artError',{timeout:900000})
    assert.equal(await p.locator('.artError').count(),0,await p.textContent('#rdStatus'))
    assert.equal(await p.locator('#rdCompare canvas').last().evaluate(c=>c.width),192)
    if(process.env.ART_MODELS)assert.ok(requests.includes('anime'))
    await p.close()
    console.log('ReDraw Anime 6B OK')
    continue
   }
   if(slug==='x4plus')await p.selectOption('[name=engine]','restore')
   await p.click('#artRun')
   await p.waitForSelector('[data-ext],.artError',{timeout:900000})
   const msg=await p.textContent('#artStatus')
   assert.equal(await p.locator('.artError').count(),0,msg)
   if(name==='image-to-prompt')assert.ok((await p.inputValue('#artResult textarea')).length>30)
   else{
    const [side,changes]=await p.evaluate(()=>{
     const c=document.querySelector('.artStage canvas')
     const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
     return [c.width,data.filter((v,i)=>i%4===0&&Math.abs(v-data[i+1])>5).length]
    })
    assert.equal(side,name==='restorasi'?192:352)
    assert.ok(changes>100)
   }
   console.log(slug,msg)
   await p.close()
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
