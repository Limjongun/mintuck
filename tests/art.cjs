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
    const errors=[],external=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,160))})
    p.on('request',r=>{if(!r.url().startsWith(origin)&&r.url().startsWith('http'))external.push(r.method())})
    await p.goto(origin+'/#tools/foto-desain')
    const hash=async route=>{
      await p.evaluate(r=>location.hash=r,route)
      await p.waitForSelector('#artFile',{state:'attached',timeout:5000})
      assert.equal(await p.evaluate(()=>modal.scrollWidth<=modal.clientWidth),true)
    }
    const close=async()=>{await p.keyboard.press('Escape');await p.waitForSelector('#artFile',{state:'detached'})}
    const open=async slug=>hash('tools/foto-desain/'+slug)
    const ready=async ext=>{
      await p.waitForSelector('[data-ext="'+ext+'"],#artStatus.artError',{timeout:50000})
      const note=await p.textContent('#artStatus')
      console.log(note)
      assert.equal(await p.locator('.artError').count(),0,note)
      assert.equal(await p.evaluate(()=>modal.scrollWidth<=modal.clientWidth),true)
    }
    const download=async ext=>{
      const [dl]=await Promise.all([p.waitForEvent('download',{timeout:10000}),p.click('[data-ext="'+ext+'"]')])
      return readFile(await dl.path())
    }
    const pic=await p.evaluate(()=>{
      const c=document.createElement('canvas');c.width=300;c.height=180
      const x=c.getContext('2d');x.fillStyle='#8520dd';x.fillRect(10,10,280,160)
      x.clearRect(20,30,50,50);x.fillStyle='#d4fb35';x.beginPath();x.arc(180,90,52,0,2*Math.PI);x.fill()
      return c.toDataURL().split(',')[1]
    })
    const file={name:'test.png',mimeType:'image/png',buffer:Buffer.from(pic,'base64')}
    await open('vektor-svg')
    await p.setInputFiles('#artFile',file);await p.click('#artRun')
    await ready('svg')
    const svg=(await download('svg')).toString()
    assert.match(svg,/<path d="M/);assert.doesNotMatch(svg,/<image/)
    assert.match(svg,/width="100mm" height="60mm"/)
    const pdf=await download('pdf'),eps=await download('eps'),dxf=await download('dxf')
    assert.match(pdf.toString('binary'),/%PDF-/);assert.doesNotMatch(pdf.toString('binary'),/\/Image\b/)
    assert.match(eps.toString(),/curveto/);assert.match(dxf.toString(),/LWPOLYLINE/)
    await close()
    for(const path of ['vektor-pdf','eps-dxf']){
      await open(path)
      const jpg=await p.evaluate(async()=>{
        const image=new Image();image.src='/ai/sample.webp';await image.decode()
        const c=document.createElement('canvas');c.width=200;c.height=200
        c.getContext('2d').drawImage(image,0,0,200,200)
        return c.toDataURL('image/jpeg').split(',')[1]
      })
      await p.setInputFiles('#artFile',{name:'test.jpg',mimeType:'image/jpeg',buffer:Buffer.from(jpg,'base64')})
      await p.selectOption('[name=mode]',path==='vektor-pdf'?'polygon':'pixel')
      await p.click('#artRun');await ready('svg')
      assert.equal(await p.locator('.artExports button').first().getAttribute('data-ext'),path==='vektor-pdf'?'pdf':'eps')
      await close()
    }
    const legacy=Buffer.from('%!PS-Adobe-3.0 EPSF-3.0\r%%BoundingBox: (atend)\r%%EndComments\r1 0 0 setrgbcolor -200 30 320 120 rectfill\r%%Trailer\r%%BoundingBox: -200 30 120 150\r%%EOF')
    const dos=Buffer.alloc(30)
    dos.writeUInt32BE(0xc5d0d3c6)
    dos.writeUInt32LE(30,4)
    dos.writeUInt32LE(legacy.length,8)
    for(const [name,buffer] of [['test.ai',pdf],['test.eps',eps],['dos.eps',Buffer.concat([dos,legacy,Buffer.from('junk')])],['bom.ai',Buffer.concat([Buffer.from('\ufeff  '),legacy])],['nobox.eps',Buffer.from('%!PS\n1 0 0 setrgbcolor 0 0 600 800 rectfill')]]){

      await open('preview-desain')
      await p.setInputFiles('#artFile',{name,mimeType:'application/octet-stream',buffer})
      await ready('png')
      assert.ok((await download('png')).length>500)
      if(!name.startsWith('test.')){
       const [w,h,r,g,b,a]=await p.evaluate(()=>{
        const c=document.querySelector('.artStage canvas')
        return [c.width,c.height,...c.getContext('2d').getImageData(c.width>>1,c.height>>1,1,1).data]
       })
       assert.deepEqual([r,g,b,a],[255,0,0,255])
       if(name!=='nobox.eps')assert.ok(Math.abs(w/h-320/120)<.01)
      }
      await close()
    }
    if(process.env.RAW_SAMPLE){
      await open('preview-desain')
      await p.setInputFiles('#artFile',process.env.RAW_SAMPLE);await ready('png');await close()
    }
    await open('favicon')
    await p.setInputFiles('#artFile',file);await p.click('#artRun');await ready('ico')
    const ico=await download('ico')
    assert.equal(ico.readUInt16LE(4),6)
    for(let j=0;j<6;j++)assert.equal(ico.readUInt32BE(ico.readUInt32LE(18+j*16)),0x89504e47)
    assert.equal((await download('zip')).readUInt16BE(),0x504b)
    await close()
    const psd=await p.evaluate(async()=>{
      const ag=await import('/docs/generated/psd.mjs')
      const canvas=document.createElement('canvas');canvas.width=100;canvas.height=110
      canvas.getContext('2d').fillRect(0,0,100,110)
      return Array.from(new Uint8Array(ag.writePsd({width:100,height:110,canvas,children:[{canvas,name:'base'},{canvas,name:'top'}]})))
    })
    await open('editor-psd')
    await p.setInputFiles('#artFile',{name:'layers.psd',buffer:Buffer.from(psd),mimeType:'application/octet-stream'})
    await ready('psd')
    await p.fill('[data-prop=left]','8')
    await p.fill('[data-prop=name]','MintTuck')
    await p.click('.layerPanel button:text-is("Turun")')
    const edited=await download('psd')
    const layers=await p.evaluate(async data=>{
      const ag=await import('/docs/generated/psd.mjs')
      return ag.readPsd(new Uint8Array(data)).children.map(x=>[x.name,x.left])
    },[...edited])
    assert.deepEqual(layers,[['MintTuck',8],['base',0]])
    await close()
    for(const path of ['pewarnaan','image-to-prompt']){
      await hash('ai-tools/studio/'+path)
      await p.setInputFiles('#artFile',file)
      await p.waitForSelector('.artModel:not([hidden])')
      await close()
    }
    assert.equal(await p.locator('.creative-art').count(),2)
    assert.deepEqual(errors,[]);assert.deepEqual(external,[])
    console.log('Art Studio OK')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
