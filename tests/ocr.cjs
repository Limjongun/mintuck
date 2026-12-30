// Chromium OCR acceptance test with locally generated images and a two-page PDF.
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
    const p=await b.newPage({viewport:{width:390,height:844}})
    const errors=[],assets=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(r.method()!=='GET')errors.push(r.method());if(r.url().includes('cdn.jsdelivr.net/'))assets.push(r.url())})
    await p.goto(origin+'/#ai-tools/ocr',{timeout:90000})
    await p.waitForSelector('.scan-art')
    assert.equal(await p.locator('.scan-art').count(),8)
    assert.equal(assets.length,0)
    const sample=await p.evaluate(async()=>{
      const canvas=document.createElement('canvas')
      canvas.width=1300;canvas.height=710
      const c=canvas.getContext('2d')
      c.fillStyle='#fff';c.fillRect(0,0,1300,710)
      c.fillStyle='#161622';c.font='46px sans-serif'
      const lines=['TOKO MANDIRI','Nomor Invoice: INV-2026-123','Tanggal: 25/12/2026','Buku Tulis','Pensil','Total Rp 15.000','Telp: 081234567890','nama@example.com']
      lines.forEach((s,i)=>c.fillText(s,55,65+80*i))
      c.fillText('2',560,305);c.fillText('12.000',770,305)
      c.fillText('1',560,385);c.fillText('3.000',770,385)
      const png=canvas.toDataURL()
      const pdf=await (await lib('pdf')).PDFDocument.create(),img=await pdf.embedPng(png)
      for(let i=0;i<2;i++)pdf.addPage([650,355]).drawImage(img,{x:0,y:0,width:650,height:355})
      return {png:png.split(',')[1],pdf:await pdf.saveAsBase64()}
    })
    const fixture=ext=>({name:'sample.'+ext,mimeType:ext==='pdf'?'application/pdf':'image/png',buffer:Buffer.from(sample[ext],'base64')})
    const tools=await p.evaluate(()=>MiniAI.items.filter(t=>t.ocr).map(({id,ext,mode})=>({id,ext,mode})))
    const click=sel=>p.click(sel)
    for(const {id,ext,mode} of tools){
      await click('[data-action="open:'+id+'"]')
      await p.waitForSelector('#ocrFile',{state:'attached'})
      if(mode==='image-text'){
        await p.setInputFiles('#ocrFile',{...fixture('png'),buffer:Buffer.from('invalid')})
        await p.waitForSelector('#ocrStatus.bad')
      }
      if(mode==='screenshot'){
        await p.evaluate(async data=>{
          const dt=new DataTransfer()
          dt.items.add(new File([Uint8Array.from(atob(data),v=>v.charCodeAt(0))],'paste.png',{type:'image/png'}))
          document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt}))
        },sample.png)
      }else await p.setInputFiles('#ocrFile',fixture(mode==='pdf-ocr'?'pdf':'png'))
      await p.waitForSelector('#ocrGo:enabled')
      if(mode==='image-text'){
        await click('#ocrGo')
        await click('#ocrCancel')
        await p.waitForSelector('#ocrGo:enabled')
      }
      if(mode==='pdf-ocr'){
        await p.fill('#ocrTo','11');await p.locator('#ocrTo').blur()
        await p.waitForSelector('#ocrStatus.bad')
        await p.fill('#ocrTo','2');await p.locator('#ocrTo').blur()
        await p.waitForSelector('#ocrGo:enabled')
      }
      if(mode==='screenshot'){
        const rect=await p.locator('#ocrPreview').boundingBox()
        await p.mouse.move(rect.x+1,rect.y+1);await p.mouse.down()
        await p.mouse.move(rect.x+rect.width-1,rect.y+rect.height*.6);await p.mouse.up()
        await p.waitForSelector('#ocrReset')
      }
      const count=assets.length
      await click('#ocrGo')
      await p.waitForSelector('#ocrSave:visible,#ocrStatus.bad',{timeout:180000})
      assert.equal(await p.locator('#ocrStatus.bad').count(),0,await p.textContent('#ocrStatus'))
      const text=await p.inputValue('#ocrText')
      assert.match(text,/MANDIRI/i)
      if(mode==='screenshot')assert.doesNotMatch(text,/example/)
      if(mode!=='image-text')assert.equal(count,assets.length,'Model downloaded again')
      for(const width of [320,390,1024]){
        await p.setViewportSize({width,height:844})
        assert.ok(await p.evaluate(()=>document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth+2),mode+' '+width)
      }
      await p.setViewportSize({width:390,height:844})
      if(mode==='contact')await p.fill('[name=Nama]','Nara Uji')
      const dl=p.waitForEvent('download')
      await click('#ocrSave')
      const download=await dl,bytes=await readFile(await download.path())
      assert.equal(extname(download.suggestedFilename()),'.'+ext.toLowerCase())
      if(ext==='PDF'){
        const result=await p.evaluate(async data=>{
          const js=await import('/pdf.min.mjs')
          js.GlobalWorkerOptions.workerSrc='/ai/ocr-pdf-worker.mjs'
          const pdf=await js.getDocument({data:Uint8Array.from(atob(data),c=>c.charCodeAt(0)),isEvalSupported:false}).promise
          const pages=[]
          for(let n=1;n<=pdf.numPages;n++)pages.push((await (await pdf.getPage(n)).getTextContent()).items.map(x=>x.str).join(' '))
          await pdf.destroy()
          return pages
        },bytes.toString('base64'))
        assert.equal(result.length,mode==='pdf-ocr'?2:1)
        for(const s of result)assert.match(s,/MANDIRI/i)
      }
      if(mode==='receipt')assert.match(bytes.toString(),/15[.,]000/)
      if(mode==='invoice')assert.match(bytes.toString(),/INV-2026-123/)
      if(mode==='table')assert.match(bytes.toString(),/"Buku Tulis","2","12[.,]000"/)
      if(mode==='contact')assert.match(bytes.toString(),/FN:Nara Uji[\s\S]+EMAIL:nama@example.com/)
      console.log('OCR OK',mode,ext)
      await click('#modal [data-action=close]');await p.waitForSelector('#ocrGo',{state:'detached'})
    }
    await click('[data-action="open:ai-image-text"]')
    await p.setInputFiles('#ocrFile',fixture('png'))
    await p.waitForSelector('#ocrGo:enabled')
    await p.selectOption('#ocrLang','ind+eng')
    await click('#ocrGo')
    await p.waitForSelector('#ocrSave:visible,#ocrStatus.bad',{timeout:180000})
    assert.match(await p.inputValue('#ocrText'),/MANDIRI/i)
    await click('#modal [data-action=close]')
    await p.waitForSelector('#ocrGo',{state:'detached'})
    await p.evaluate(()=>MintModels.remove('ind'))
    assert.deepEqual(await p.evaluate(async()=>{
      const m=await MintModels.info()
      return [m.needed('eng'),m.has('ind'),m.has('tessWasm')]
    }),[0,false,true])
    await p.evaluate(()=>MintModels.remove('eng'))
    assert.equal(await p.evaluate(async()=>(await MintModels.info()).has('tessWasm')),false)
    assert.deepEqual(errors,[])
    console.log('OCR bilingual and shared cache OK')
  }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
