// Test both signature modes with generated strokes, no private signatures.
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
  try{res.setHeader('Content-Type',types[extname(f)]||'application/octet-stream');res.end(await readFile(f))}
  catch{res.writeHead(404);res.end()}
})
async function run(){
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
  const origin='http://127.0.0.1:'+server.address().port
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
  try{
    const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(r.method()!=='GET'||!r.url().startsWith(origin+'/'))errors.push('unexpected request '+r.method())})
    await p.goto(origin+'/#ai-tools/ttd/buat',{timeout:90000})
    const click=sel=>p.click(sel)
    await p.waitForSelector('.sign-art')
    assert.equal(await p.locator('.ai-tile').count(),1)
    await p.waitForSelector('#sigPad')
    const fit=async ()=>{
      for(const width of [320,390,730,1200,390]){
        await p.setViewportSize({width,height:844})
        assert.ok(await p.evaluate(()=>document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth+1),'overflow '+width)
      }
    }
    await fit()
    assert.ok(await p.isDisabled('#sigPng'))
    const draw=async(sel,points)=>{
      const el=p.locator(sel)
      await el.scrollIntoViewIfNeeded()
      const r=await el.boundingBox()
      for(const [i,[x,y]] of points.entries()){
        await p.mouse.move(r.x+r.width*x,r.y+r.height*y,{steps:i?9:1})
        if(!i)await p.mouse.down()
      }
      await p.mouse.up()
    }
    const save=async format=>{
      const download=p.waitForEvent('download',{timeout:12000})
      await click('#sig'+format)
      const file=await download,bytes=await readFile(await file.path())
      assert.equal(extname(file.suggestedFilename()),'.'+format.toLowerCase())
      if(format==='Svg'){
        assert.match(bytes.toString(),/<path /)
        assert.doesNotMatch(bytes.toString(),/NaN|<image|<script|base64/)
      }
      const sample=await p.evaluate(async src=>{
        const img=new Image();img.src=src;await img.decode()
        const c=document.createElement('canvas')
        c.width=img.width;c.height=img.height
        const ctx=c.getContext('2d')
        ctx.drawImage(img,0,0)
        const data=ctx.getImageData(0,0,c.width,c.height).data
        let ink=0,blue=0
        for(let i=3;i<data.length;i+=4)if(data[i]>128){ink++;if(data[i-1]>data[i-3]+60)blue++}
        return {w:c.width,h:c.height,ink,blue,corner:data[3]}
      },'data:image/'+(format==='Svg'?'svg+xml':'png')+';base64,'+bytes.toString('base64'))
      assert.equal(sample.corner,0)
      assert.ok(sample.ink>100&&sample.ink===sample.blue)
      console.log(format,sample)
      return sample
    }
    await draw('#sigPad',[[.1,.69],[.3,.17],[.23,.7],[.36,.3],[.46,.63],[.61,.4],[.72,.61],[.88,.47]])
    await click('[data-color="#123881"]')
    await click('#sigUndo');assert.ok(await p.isDisabled('#sigPng'))
    await click('#sigRedo')
    const a=await save('Png'),b1=await save('Svg')
    assert.ok(a.w<2400&&Math.abs(a.ink-b1.ink)<a.ink*.05)
    await click('#sigClear');assert.ok(await p.isDisabled('#sigSvg'))
    await click('#sigRedo')
    await click('#sigPhoto')
    await p.setInputFiles('#sigInput',{name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('invalid')})
    await p.waitForSelector('#sigStatus.bad')
    const sample=await p.evaluate(()=>{
      const c=document.createElement('canvas');c.width=1050;c.height=540
      const ctx=c.getContext('2d')
      const g=ctx.createLinearGradient(0,0,1000,350)
      g.addColorStop(0,'#fffefb');g.addColorStop(.48,'#a7a397');g.addColorStop(.78,'#eae8df')
      ctx.fillStyle=g;ctx.fillRect(0,0,c.width,c.height)
      ctx.strokeStyle='#182b7c';ctx.lineWidth=8;ctx.lineJoin=ctx.lineCap='round'
      ctx.stroke(new Path2D('M 190 355 C 295 220 426 80 348 242 C 178 535 308 84 490 185 Q 365 454 492 299 T 578 312 C 708 228 495 372 838 246 M 360 386 Q 564 340 864 348'))
      ctx.fillStyle='#111';ctx.fillRect(5,3,1030,18);ctx.fillRect(180,122,12,10)
      return c.toDataURL().split(',')[1]
    })
    await p.setInputFiles('#sigInput',{name:'sample.png',mimeType:'image/png',buffer:Buffer.from(sample,'base64')})
    await p.waitForSelector('#sigOriginal:visible')
    await fit()
    await click('#sigTurn');await click('#sigTurn');await click('#sigTurn');await click('#sigTurn')
    await draw('#sigOriginal',[[.05,.09],[.96,.94]])
    await click('#sigRun');await p.waitForSelector('#sigInk:visible')
    await fit()
    await click('#sigErase')
    await draw('#sigInk',[[.135,.15],[.145,.17]])
    await click('#sigRestore')
    await draw('#sigInk',[[.135,.15],[.145,.17]])
    await p.locator('#sigLevel').press('ArrowRight')
    await p.waitForSelector('#sigPng:enabled')
    const photo=await save('Png'),vector=await save('Svg')
    assert.ok(photo.w>660&&photo.w<780&&photo.h<290)
    assert.ok(Math.abs(photo.ink-vector.ink)<photo.ink*.15)
    await click('#sigDraw')
    assert.deepEqual(await save('Png'),a)
    await click('#modal [data-action=close]')
    await p.waitForSelector('#sigPad',{state:'detached'})
    await click('[data-action="open:ai-ttd"]')
    await p.waitForSelector('#sigPng:disabled')
    await click('#sigPhoto');await p.waitForSelector('#sigPick')
    await click('#sigDraw')
    const pt=await p.locator('#sigPad').boundingBox()
    await p.touchscreen.tap(pt.x+75,pt.y+65)
    await p.waitForSelector('#sigPng:enabled')
    await click('#sigUndo')
    assert.ok(await p.isDisabled('#sigPng'))
    assert.deepEqual(errors,[])
    console.log('TTD OK')
  }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
