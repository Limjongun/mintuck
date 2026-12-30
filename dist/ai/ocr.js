import {present} from './ocr-results.js'

const M=MintModels
const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
const bytes=(canvas,mime)=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob.arrayBuffer()):reject(Error()),mime,.9))
const size=(w,h)=>Math.min(2,2400/Math.max(w,h),Math.sqrt(3500000/(w*h)))
export function edit(p,root){
  const q=s=>root.querySelector(s)
  const pdfMode=p.ext==='PDF',screen=p.mode==='screenshot'
  modal.classList.add('ocr-editor')
  root.innerHTML=`
    <section class="ocr-input">
      <b class="ocr-tag">${icon(p.ic)}Tesseract Fast · OCR</b>
      <p>${p.sub}</p>
      <input hidden type="file" id="ocrFile" accept="image/png,image/jpeg,image/webp,application/pdf">
      <button class="ocr-pick" id="ocrPick">${icon('Upload')}<b>Pilih gambar atau PDF</b><small>JPG, PNG, WebP, PDF · Maks. 20 MB<br>Atau seret file maupun tempel gambar</small></button>
      ${screen?'<button class="action alt" id="ocrPaste">'+icon('Copy')+'Tempel dari clipboard</button>':''}
      <div id="ocrSource" hidden>
        <b id="ocrName"></b>
        <div id="ocrPages" hidden><label>Halaman<input id="ocrFrom" type="number" min="1" step="1" value="1"></label>
        ${pdfMode?'<label>Sampai<input id="ocrTo" type="number" min="1" step="1" value="1"></label>':''}<small></small></div>
        <div id="ocrFrame"><canvas id="ocrPreview"></canvas><span hidden></span></div>
        <div class="ocr-tools"><button id="ocrTurn">${icon('RotateCcw')}Putar 90°</button><button id="ocrReset" hidden>Hapus potongan</button></div>
        <small id="ocrHint">Seret pada gambar untuk memilih bagian yang akan dibaca.</small>
      </div>
      <div class="ocr-options">
        <label>Bahasa<select id="ocrLang"><option value="ind">Indonesia</option><option value="eng">Inggris</option><option value="ind+eng">ID + EN</option></select></label>
        <label>Tampilan<select id="ocrFilter"><option value="auto">Otomatis</option><option value="contrast" ${p.mode==='document'?'selected':''}>Kontras</option><option value="negative">Balik warna</option><option value="original">Asli</option></select></label>
      </div>
      <small id="ocrSize"></small>
      <progress hidden max="1"></progress>
      <div role="status" id="ocrStatus"></div>
      <button id="ocrGo" class="action green" disabled>${icon('ScanLine')}Baca teks</button>
      <button id="ocrCancel" class="action alt" hidden>Batalkan</button>
      <small class="ai-local">${icon('Lock')}Dokumen tetap di perangkat ini.</small>
    </section>
    <section id="ocrResults" hidden></section>`
  const source=q('#ocrSource'),pick=q('#ocrPick'),input=q('#ocrFile'),result=q('#ocrResults')
  const from=q('#ocrFrom'),to=q('#ocrTo'),lang=q('#ocrLang'),filter=q('#ocrFilter'),preview=q('#ocrPreview')
  const bar=q('progress'),go=q('#ocrGo'),cancel=q('#ocrCancel'),status=q('#ocrStatus'),frame=q('#ocrFrame')
  let doc,image,loader,rotation=0,box,drag,worker,timer,version=0,closed=false,busy=false,stopTask
  const message=(s,bad=false)=>{status.textContent=s;status.classList.toggle('bad',bad)}
  const current=id=>!closed&&id===version
  async function estimate(){
    const info=await M.info()
    if(closed)return
    const missing=info.missing([...new Set(lang.value.split('+').flatMap(M.keys))])
    q('#ocrSize').textContent=missing?'Unduhan awal '+M.mb(missing)+' termasuk mesin OCR.':'Model OCR siap di browser ini.'
  }
  lang.onchange=()=>{estimate();if(!result.hidden)message('Bahasa berubah. Proses ulang untuk memperbarui hasil.')}
  estimate()
  function lock(on){
    busy=on
    for(const el of root.querySelectorAll('.ocr-input button,.ocr-input select,.ocr-input input'))el.disabled=on
    go.disabled=on||!(doc||image)
    go.hidden=on;cancel.hidden=!on;cancel.disabled=false
    bar.hidden=!on;bar.removeAttribute('value')
  }
  function clear(){
    result.hidden=true;result.replaceChildren()
    modal.classList.remove('ocr-done')
  }
  function release(){
    image?.close();image=null
    loader?.destroy().catch(()=>{});loader=doc=null
    preview.width=preview.height=1
    source.hidden=true
    pick.classList.remove('compact')
    pick.querySelector('b').textContent='Pilih gambar atau PDF'
  }
  function stop(){
    version++
    clearTimeout(timer);worker?.terminate();worker=null;stopTask?.();stopTask=null
    if(!doc&&loader)release()
    lock(false)
  }
  cancel.onclick=()=>{const pendingPreview=!worker&&!!doc;stop();if(pendingPreview){release();go.disabled=true}message('Pemrosesan dibatalkan.');estimate()}
  function resetBox(){
    box=drag=null
    q('#ocrFrame span').hidden=q('#ocrReset').hidden=true
  }
  q('#ocrReset').onclick=()=>{resetBox();if(!result.hidden)message('Area berubah. Proses ulang untuk memperbarui hasil.')}
  const point=e=>{
    const rect=preview.getBoundingClientRect(),clamp=v=>Math.min(1,Math.max(0,v))
    return {x:clamp((e.clientX-rect.left)/rect.width),y:clamp((e.clientY-rect.top)/rect.height)}
  }
  preview.onpointerdown=e=>{
    if(busy||doc||e.button!==0)return
    resetBox();drag=point(e);preview.setPointerCapture(e.pointerId)
  }
  preview.onpointermove=e=>{
    if(!drag)return
    const b=point(e)
    const x=Math.min(b.x,drag.x),y=Math.min(b.y,drag.y),w=Math.abs(drag.x-b.x),h=Math.abs(drag.y-b.y)
    box={x,y,w,h}
    const indicator=q('#ocrFrame span')
    indicator.hidden=false
    Object.assign(indicator.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'})
  }
  preview.onpointerup=()=>{
    drag=null
    if(!box||box.w*preview.width<20||box.h*preview.height<15)resetBox()
    else q('#ocrReset').hidden=false
    if(!result.hidden)message('Area berubah. Proses ulang untuk memperbarui hasil.')
  }
  preview.onpointercancel=resetBox
  function range(){
    const a=doc?from.valueAsNumber:1,b=doc&&to?to.valueAsNumber:a
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b<a||b>(doc?.numPages||1)||b-a>=10)return null
    return [a,b]
  }
  async function draw(pageNo,id,canvas){
    let page,v
    if(doc){
      page=await doc.getPage(pageNo)
      if(!current(id))return
      v=page.getViewport({scale:1})
    }
    const {width:w,height:h}=v||image
    const factor=size(w,h)
    const width=Math.max(1,Math.round(w*factor)),height=Math.max(1,Math.round(h*factor))
    const tmp=make(width,height),c=tmp.getContext('2d')
    c.fillStyle='white';c.fillRect(0,0,width,height)
    if(page){
      await page.render({canvasContext:c,viewport:page.getViewport({scale:factor})}).promise
      page.cleanup()
      if(!current(id))return
    }else c.drawImage(image,0,0,width,height)
    canvas.width=rotation%2?height:width;canvas.height=rotation%2?width:height
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(-rotation*Math.PI/2)
    ctx.drawImage(tmp,-width/2,-height/2);tmp.width=tmp.height=1
    const effect=filter.value
    if(effect!=='original'){
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),d=pixels.data
      let total=0
      for(let i=0;i<d.length;i+=64)total+=d[i]+d[i+1]+d[i+2]
      const invert=effect==='negative'||(effect==='auto'&&total/Math.ceil(d.length/64)<330)
      if(invert||effect==='contrast'){
        for(let i=0;i<d.length;i+=4){
          const g=.299*d[i]+.587*d[i+1]+.114*d[i+2]
          d[i]=d[i+1]=d[i+2]=invert?255-g:1.65*(g-145)+145
        }
        ctx.putImageData(pixels,0,0)
      }
    }
  }
  async function refresh(){
    if(busy||!(doc||image))return
    const r=range()
    if(!r){go.disabled=true;return message('Pilih halaman yang tersedia secara berurutan, maksimal 10 halaman.',true)}
    const id=++version
    lock(true);message('Memuat pratinjau…')
    try{
      await draw(r[0],id,preview)
      if(current(id)){lock(false);message(result.hidden?'':'Pratinjau berubah. Proses ulang untuk memperbarui hasil.')}
    }catch{if(current(id)){lock(false);go.disabled=true;message('Pratinjau gagal dimuat.',true)}}
  }
  from.onchange=refresh;if(to)to.onchange=refresh
  filter.onchange=refresh
  q('#ocrTurn').onclick=()=>{rotation=(rotation+1)%4;resetBox();refresh()}
  const replace=()=>result.hidden||confirm('Ganti hasil OCR? Unduh dulu bila ingin menyimpannya.')
  async function select(file){
    if(!file||busy||closed)return
    const pdf=file.type==='application/pdf'||/\.pdf$/i.test(file.name)
    if(!file.size||file.size>20e6||(!pdf&&!/^image\/(jpeg|png|webp)$/.test(file.type)))return message('Pilih JPG, PNG, WebP, atau PDF yang valid hingga 20 MB.',true)
    if(!replace())return
    const id=++version
    clear();release();resetBox();rotation=0;lock(true);message('Membaca berkas…')
    try{
      if(pdf){
        await import('./ocr-compat.mjs')
        const js=await import('../pdf.min.mjs')
        js.GlobalWorkerOptions.workerSrc=new URL('./ocr-pdf-worker.mjs',import.meta.url).href
        const data=await file.arrayBuffer()
        if(!current(id))return
        loader=js.getDocument({data,isEvalSupported:false,useSystemFonts:true})
        const loaded=await loader.promise
        if(!current(id))return
        doc=loaded;from.value=1;from.max=doc.numPages
        if(to){to.value=Math.min(doc.numPages,10);to.max=doc.numPages}
        q('#ocrPages small').textContent='dari '+doc.numPages+(to?' · Maks. 10':'')
      }else{
        const img=await createImageBitmap(file)
        if(!current(id)){img.close();return}
        image=img
        if(img.width*img.height>32000000)throw Error('large')
      }
      q('#ocrPages').hidden=!pdf
      q('#ocrHint').textContent=pdf?'Pratinjau halaman awal. Rotasi berlaku untuk semua halaman yang dipilih.':'Seret pada gambar untuk memilih bagian yang akan dibaca.'
      q('#ocrName').textContent=file.name||'Gambar tempelan'
      preview.classList.toggle('crop',!pdf)
      pick.querySelector('b').textContent='Ganti file';pick.classList.add('compact')
      source.hidden=false
      lock(false);await refresh()
    }catch(e){
      if(!current(id))return
      release();lock(false);message(pdf?'Tidak dapat membuka PDF. Gunakan PDF tanpa kata sandi.':e.message==='large'?'Resolusi maksimal 32 megapiksel.':'Gambar gagal dibaca. Coba file lain.',true)
    }
  }
  pick.onclick=()=>input.click()
  input.onchange=()=>{select(input.files[0]);input.value=''}
  root.ondragover=e=>e.preventDefault()
  root.ondrop=e=>{e.preventDefault();select(e.dataTransfer.files[0])}
  const paste=e=>{if(e.clipboardData?.files.length){e.preventDefault();select(e.clipboardData.files[0])}}
  document.addEventListener('paste',paste)
  if(screen)q('#ocrPaste').onclick=async()=>{
    try{
      for(const item of await navigator.clipboard.read()){
        const image=item.types.find(t=>/^image\/(png|jpeg|webp)$/.test(t))
        if(image)return select(await item.getType(image))
      }
      message('Salin gambar terlebih dahulu.',true)
    }catch{message('Tempel dengan Ctrl+V atau pilih file gambar.',true)}
  }
  function request(data,transfer=[]){
    return new Promise((resolve,reject)=>{
      const fail=()=>reject(Error('Mesin OCR tidak merespons. Coba lagi dengan berkas lebih kecil.'))
      stopTask=fail
      clearTimeout(timer);timer=setTimeout(fail,140000)
      worker.onerror=fail
      worker.onmessage=({data:d})=>{
        if('progress' in d){bar.value=d.progress;return}
        clearTimeout(timer);stopTask=null
        if(d.error)reject(Error(d.error))
        else resolve(d)
      }
      worker.postMessage(data,transfer)
    })
  }
  go.onclick=async()=>{
    const r=range()
    if(!r||busy||!replace())return
    if(!crypto.subtle||!window.Worker||!window.WebAssembly)return message('Gunakan browser terbaru melalui HTTPS.',true)
    const id=++version
    lock(true);message('Menyiapkan model OCR…')
    try{
      worker=new Worker('/ai/ocr-worker.js')
      await request({lang:lang.value})
      const pages=[]
      for(let n=r[0];n<=r[1];n++){
        if(!current(id))return
        message('Membaca halaman '+n+' dari '+r[1]+'…')
        bar.value=(n-r[0])/(r[1]-r[0]+1)
        let canvas=preview
        if(doc&&n!==r[0]){
          canvas=make(1,1);await draw(n,id,canvas)
          if(!current(id))return
        }else if(box){
          canvas=make(Math.round(preview.width*box.w),Math.round(preview.height*box.h))
          canvas.getContext('2d').drawImage(preview,-Math.round(box.x*preview.width),-Math.round(box.y*preview.height))
        }
        const png=await bytes(canvas,'image/png')
        if(!current(id))return
        const layout=pdfMode?'3':screen?'11':'6'
        const out=await request({png,layout},[png])
        const jpg=pdfMode?await bytes(canvas,'image/jpeg'):null
        pages.push({...out,jpg,width:canvas.width,height:canvas.height,number:n})
        if(canvas!==preview)canvas.width=canvas.height=1
      }
      if(!current(id))return
      if(!pages.some(page=>page.text))return message('Teks tidak ditemukan. Putar gambar, ubah kontras atau pilih area tulisan.',true)
      clear();modal.classList.add('ocr-done')
      present(p,pages,result)
      message('Selesai. Periksa hasil sebelum menyimpan.')
    }catch(e){
      if(current(id))message(/^(Unduhan|OCR gagal|Mesin OCR)/.test(e.message)?e.message:'Gagal membaca dokumen. Coba gambar atau rentang lebih kecil.',true)
    }finally{if(current(id)){stop();estimate()}}
  }
  return ()=>{
    closed=true;stop();release();document.removeEventListener('paste',paste)
    modal.classList.remove('ocr-editor','ocr-done')
  }
}
