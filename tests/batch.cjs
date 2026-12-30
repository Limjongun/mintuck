// Render every stamped PDF page and compare to the selected positions.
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
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
  try{
    const p=await browser.newPage({viewport:{width:390,height:844}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(r.method()!=='GET'||new URL(r.url()).origin!==origin)errors.push('unexpected network request')})
    await p.goto(origin+'/#ai-tools/ttd/massal',{timeout:90000})
    const click=s=>p.click(s)
    const ready=async()=>{await p.waitForSelector('#batchMake:enabled',{timeout:45000})}
    await p.waitForSelector('#sigUploadPng')
    const fixture=await p.evaluate(async()=>{
      const c=document.createElement('canvas');c.width=220;c.height=100
      const g=c.getContext('2d');g.fillStyle='#eb1111'
      g.fillRect(10,10,16,80);g.fillRect(10,74,200,16)
      const libPdf=await lib('pdf')
      const doc=await libPdf.PDFDocument.create()
      for(const angle of [0,90,180,270]){
        const page=doc.addPage([520,700])
        page.setCropBox(45,38,440,620)
        page.setRotation(libPdf.degrees(angle))
        page.drawText('MintTuck PDF '+angle,{size:20,x:64,y:550})
      }
      const raw=await doc.saveAsBase64()
      const dict=doc.context.obj({Type:'Sig',ByteRange:[0,2,10,20]})
      doc.context.register(dict)
      return {raw,signed:await doc.saveAsBase64(),png:c.toDataURL().split(',')[1]}
    })
    await p.setInputFiles('#sigReadyPng',{name:'ink.png',mimeType:'image/png',buffer:Buffer.from(fixture.png,'base64')})
    await p.waitForSelector('#batchPick')
    const file=(name,src=fixture.raw)=>({name,mimeType:'application/pdf',buffer:Buffer.from(src,'base64')})
    await p.setInputFiles('#batchFiles',[file('Nota.pdf'),file('Nota.pdf'),file('protected.pdf',fixture.signed),file('bad.pdf','YmFk')])
    await ready()
    assert.match(await p.textContent('#batchNotice'),/Dilewati \(2\)/)
    assert.match(await p.textContent('#batchNotice'),/tanda tangan elektronik/)
    assert.equal(await p.locator('#batchDoc option').count(),2)
    assert.equal(await p.inputValue('#batchPage'),'4')
    await p.selectOption('#batchMode','custom')
    await p.fill('#batchRange','1,6')
    assert.ok(await p.isDisabled('#batchMake'))
    await p.fill('#batchRange','1, 2-4, 4')
    await ready()
    assert.equal(await p.locator('#batchPage option').count(),4)
    await p.selectOption('#batchPage','1')
    await ready()
    await click('[data-pos="8"]')
    for(const width of [320,390,800,1200,390]){
      await p.setViewportSize({width,height:844})
      assert.ok(await p.evaluate(()=>document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth+2),'overflow '+width)
    }
    await p.selectOption('#batchDoc','1')
    await ready()
    await p.selectOption('#batchScope','one')
    await p.selectOption('#batchMode','first')
    await ready()
    const box=await p.locator('#batchPaper').boundingBox()
    await p.locator('#batchPaper').click({position:{x:box.width*.5,y:box.height*.5}})
    assert.equal(await p.inputValue('#batchX'),'50')
    assert.equal(await p.inputValue('#batchY'),'50')
    assert.match(await p.textContent('#batchSummary'),/2 PDF · 5 halaman/)
    await click('#batchMake')
    await p.waitForSelector('#batchDownload:visible')
    const dl=p.waitForEvent('download')
    await click('#batchDownload')
    const zip=await dl
    const bytes=await readFile(await zip.path())
    assert.match(zip.suggestedFilename(),/\.zip$/)
    const outputs=await p.evaluate(async b64=>{
      const files=await (await lib('zip')).loadAsync(b64,{base64:true})
      const js=await import('/pdf.min.mjs')
      const result=[]
      for(const entry of Object.values(files.files)){
        const doc=await js.getDocument({data:await entry.async('uint8array'),isEvalSupported:false}).promise
        const pages=[]
        for(let n=1;n<=doc.numPages;n++){
          const page=await doc.getPage(n)
          const viewport=page.getViewport({scale:1})
          const c=document.createElement('canvas')
          c.width=viewport.width;c.height=viewport.height
          const ctx=c.getContext('2d')
          await page.render({canvasContext:ctx,viewport}).promise
          const pixels=ctx.getImageData(0,0,c.width,c.height).data
          let left=Infinity,top=Infinity,right=0,bottom=0,count=0
          for(let i=0;i<pixels.length;i+=4)if(pixels[i]>175&&pixels[i+1]<70&&pixels[i+2]<70){
            const x=i/4%c.width,y=Math.floor(i/4/c.width)
            left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);count++
          }
          const text=(await page.getTextContent()).items.map(i=>i.str).join('')
          pages.push({cx:(right+left)/2/c.width,cy:(top+bottom)/2/c.height,count,text})
        }
        result.push({name:entry.name,pages})
        await doc.destroy()
      }
      return result
    },bytes.toString('base64'))
    assert.equal(outputs.length,2)
    assert.notEqual(outputs[0].name,outputs[1].name)
    for(const [i,item] of outputs.entries()){
      assert.equal(item.pages.length,4)
      for(const [j,{cx,cy,count,text}] of item.pages.entries()){
        assert.match(text,/MintTuck PDF/)
        if(i===0)assert.ok(count>250&&Math.abs(cx-.172)<.015&&cy>.81&&cy<.88,JSON.stringify({j,cx,cy,count}))
        else if(j===0)assert.ok(Math.abs(cx-.5)<.01&&Math.abs(cy-.5)<.01)
        else assert.equal(count,0)
      }
    }
    await click('#batchRemove')
    await ready()
    assert.ok(await p.isHidden('#batchDownload'))
    await click('#batchBack')
    await p.waitForSelector('#sigPad')
    const pad=p.locator('#sigPad');await pad.scrollIntoViewIfNeeded()
    const r=await pad.boundingBox()
    await p.mouse.move(r.x+30,r.y+30);await p.mouse.down();await p.mouse.move(r.x+135,r.y+74,{steps:10});await p.mouse.up()
    await click('#sigBatch')
    await ready()
    await click('#batchMake')
    await p.waitForSelector('#batchDownload:visible')
    const single=p.waitForEvent('download')
    await click('#batchDownload')
    const pdf=await single
    assert.match(pdf.suggestedFilename(),/\.pdf$/)
    assert.equal((await readFile(await pdf.path())).toString('ascii',0,5),'%PDF-')
    await p.setInputFiles('#batchFiles',Array.from({length:30},(_,i)=>file('test'+i+'.pdf')))
    await p.waitForFunction(()=>document.querySelector('#batchNotice').textContent.includes('maksimal 30'))
    assert.equal(await p.locator('#batchDoc option').count(),1)
    await p.setInputFiles('#batchFiles',Array.from({length:29},(_,i)=>file('test'+i+'.pdf')))
    await p.waitForFunction(()=>document.querySelector('#batchDoc').length===30)
    await ready()
    await p.selectOption('#batchMode','all')
    await ready()
    assert.match(await p.textContent('#batchSummary'),/30 PDF · 120 halaman/)
    await click('#batchMake')
    await click('#batchStop')
    await ready()
    assert.ok(await p.isHidden('#batchDownload'))
    await click('#batchMake')
    await p.waitForSelector('#batchDownload:visible',{timeout:90000})
    const archive=p.waitForEvent('download')
    await click('#batchDownload')
    const bulk=await readFile(await (await archive).path())
    const size=await p.evaluate(async data=>{
      const zip=await (await lib('zip')).loadAsync(data,{base64:true,checkCRC32:true})
      return Object.keys(zip.files).length
    },bulk.toString('base64'))
    assert.equal(size,30)
    console.log('30 files / 120 pages, CRC, cancel and retry OK')
    await click('#modal [data-action=close]')
    await p.waitForSelector('#batchEditor',{state:'detached'})
    assert.deepEqual(errors,[])
    console.log('Batch PDF + ZIP, cropped pages, all rotations, page selection and overrides OK')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
