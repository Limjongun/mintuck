// ART_MODELS may point to verified face, vision, loader and visionWasm assets.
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
  const p=await browser.newPage({viewport:{width:380,height:820}})
  const writes=[]
  p.on('request',r=>{if(r.method()!=='GET')writes.push(r.method())})
  p.on('pageerror',e=>console.error(e))
  p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,135))})
  await p.goto(origin+'/#ai-tools/privasi/sensor')
  assert.equal(await p.evaluate(()=>MiniAI.items.length),47)
  await p.click('.mediaModes button:last-child')
  assert.ok(await p.evaluate(()=>modal.scrollWidth<=modal.clientWidth+1))
  const clip=await p.evaluate(async()=>{
   const c=document.createElement('canvas'),ctx=c.getContext('2d'),img=new Image()
   img.src='/advance/sample-7.webp';await img.decode()
   c.width=c.height=384
   const stream=c.captureStream(15),ac=new AudioContext(),osc=ac.createOscillator(),dest=ac.createMediaStreamDestination()
   osc.connect(dest);osc.start();stream.addTrack(dest.stream.getAudioTracks()[0])
   const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus'}),parts=[]
   const stopped=new Promise(ok=>rec.onstop=ok)
   rec.ondataavailable=e=>parts.push(e.data)
   rec.start()
   for(let i=0;i<30;i++){
    ctx.fillStyle='#ffee44';ctx.fillRect(0,0,384,384)
    if(i<22)ctx.drawImage(img,i-10,0,384,384)
    await new Promise(ok=>setTimeout(ok,70))
   }
   rec.stop();await stopped;await ac.close()
   return Array.from(new Uint8Array(await new Blob(parts).arrayBuffer()))
  })
  await p.setInputFiles('#videoFile',{name:'clip.webm',mimeType:'video/webm',buffer:Buffer.from(clip)})
  await p.click('#videoRun')
  await p.click('#videoCancel')
  await p.waitForSelector('#videoRun:enabled')
  assert.ok(await p.isHidden('#videoSave'))
  await p.selectOption('#videoStyle','solid')
  await p.check('#videoSound')
  await p.click('#videoRun')
  await p.waitForSelector('#videoSave:visible,#videoStatus.bad',{timeout:25000})
  console.log(await p.textContent('#videoStatus'))
  assert.ok(await p.isVisible('#videoSave'))
  const result=await p.evaluate(async()=>{
   const vid=document.querySelector('#videoPlayer')
   vid.muted=true
   const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
   c.width=c.height=384
   let partial=false,full=false
   const ended=new Promise(ok=>vid.onended=ok)
   await vid.play()
   const timer=setInterval(()=>{
    ctx.drawImage(vid,0,0)
    const data=ctx.getImageData(0,0,c.width,c.height).data
    let n=0
    for(let i=0;i<data.length;i+=4)if(Math.abs(data[i]-23)<7&&Math.abs(data[i+1]-20)<7&&Math.abs(data[i+2]-39)<7)n++
    partial||=n>2500&&n<135000
    full||=n>145000
   },45)
   await ended;clearInterval(timer)
   return [vid.videoWidth,partial,full,vid.webkitAudioDecodedByteCount>0]
  })
  assert.deepEqual(result,[384,true,true,true])
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#videoSave')])
  assert.ok(readFileSync(await dl.path()).length>1000)
  await p.selectOption('#videoStyle','pixel')
  await p.uncheck('#videoSound')
  await p.click('#videoRun')
  await p.waitForSelector('#videoSave:visible,#videoStatus.bad',{timeout:25000})
  assert.ok(await p.isVisible('#videoSave'),await p.textContent('#videoStatus'))
  assert.ok(await p.evaluate(async()=>{
   const vid=document.querySelector('#videoPlayer')
   await vid.play()
   await new Promise(ok=>vid.onended=ok)
   return vid.videoWidth===384&&!vid.webkitAudioDecodedByteCount
  }))
  await p.click('.mediaModes button:first-child')
  await p.waitForSelector('#aiSample')
  await p.click('#aiSample')
  await p.click('#aiGo')
  await p.waitForSelector('#aiSave:visible,#aiStatus.bad',{timeout:25000})
  assert.ok(await p.isVisible('#aiSave'),await p.textContent('#aiStatus'))
  assert.deepEqual(writes,[])
  console.log('Video OK: detection, full coverage, audio, cancel, download, photo mode')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
