import {readPDF,pageList,geometry,placement,stamp,filename} from './batch-pdf.mjs'

export function mount(root,back){
  const range=(id,title,min,max,value)=>'<label>'+title+'<input id="batch'+id+'" type="range" min="'+min+'" max="'+max+'" value="'+value+'"><output>'+value+'%</output></label>'
  root.innerHTML=`
    <div class="batch-head">
      <img id="batchSample" alt="Tanda tangan aktif">
      <b>2 · Siapkan PDF</b>
      <button id="batchBack">${icon('Pencil')}Ubah TTD</button>
    </div>
    <input id="batchFiles" type="file" accept="application/pdf,.pdf" multiple hidden>
    <button id="batchPick">${icon('Upload')}<b>Pilih PDF</b><small>Hingga 30 file · 50 MB · total 500 halaman</small></button>
    <div id="batchNotice" role="status"></div>
    <div id="batchEditor" hidden>
      <div class="batch-select">
        <label>Dokumen<select id="batchDoc"></select></label>
        <button id="batchRemove" aria-label="Keluarkan PDF terpilih" title="Keluarkan PDF terpilih">${icon('Trash2')}</button>
      </div>
      <div class="batch-columns">
        <section class="batch-preview">
          <div class="batch-navigate">
            <button id="batchPrev" aria-label="Halaman terpilih sebelumnya">${icon('ChevronLeft')}</button>
            <select id="batchPage" aria-label="Pratinjau halaman yang akan ditandatangani"></select>
            <button id="batchNext" aria-label="Halaman terpilih berikutnya">${icon('ChevronRight')}</button>
          </div>
          <div id="batchPaper" hidden><canvas></canvas><img id="batchMark" draggable="false" alt="Posisi TTD"></div>
          <small id="batchRender" role="status"></small>
        </section>
        <section class="batch-options">
          <b>3 · Atur penempatan</b>
          <label>Ubah pengaturan untuk<select id="batchScope"><option value="all">Semua dokumen</option><option value="one">Dokumen ini saja</option></select></label>
          <label>Halaman TTD<select id="batchMode"><option value="last">Terakhir</option><option value="first">Pertama</option><option value="all">Semua halaman</option><option value="custom">Nomor tertentu</option></select></label>
          <label hidden id="batchRangeLabel">Nomor halaman<input type="text" maxlength="160" id="batchRange" placeholder="Contoh 1, 3-5"></label>
          <div class="batch-presets">
            <button data-pos="8">Kiri bawah</button><button data-pos="50">Tengah</button><button data-pos="92">Kanan bawah</button>
          </div>
          ${range('Size','Lebar',5,75,22)}
          ${range('X','Mendatar',0,100,92)}
          ${range('Y','Vertikal',0,100,88)}
          <small>Geser tanda tangan di pratinjau atau ketuk lokasi tujuan. Ukuran mengikuti lebar halaman.</small>
          <button id="batchApply">Samakan semua dengan dokumen ini</button>
        </section>
      </div>
      <div id="batchSummary"></div>
      <div id="batchProblem" role="alert"></div>
      <small>Periksa halaman dan posisi setiap dokumen. TTD berupa gambar tanpa sertifikat elektronik. Gunakan hanya pada dokumen yang berhak kamu tandatangani.</small>
      <button id="batchMake" class="action green">${icon('FileStack')}Buat salinan</button>
    </div>
    <div id="batchRunning" hidden>
      <progress max="1"></progress><small role="status"></small><button id="batchStop">Batalkan</button>
    </div>
    <div id="batchDone" hidden>
      <div id="batchReport" role="status"></div>
      <a class="action green" id="batchDownload" hidden>${icon('Download')}<span>Unduh</span></a>
    </div>
    <small class="sig-privacy">${icon('Lock')}Semua file diproses di browser. Dokumen asli tidak diubah.</small>`
  const q=k=>root.querySelector('#batch'+k)
  const paper=q('Paper'),mark=q('Mark'),docSel=q('Doc'),pageSel=q('Page'),editor=q('Editor')
  const inputs=['Mode','Range','X','Y','Size']
  const list=[]
  let url,png,aspect,engine,reader,Zip,outUrl,closed=false,running=false,epoch=0
  let previewTask,viewId=0,previewReady=false,drag,previewPage
  const defaults=()=>({mode:'last',range:'',x:92,y:88,size:22})
  const selected=()=>list[Number(docSel.value)]
  const say=text=>q('Notice').textContent=text
  function invalidate(){
    if(outUrl)URL.revokeObjectURL(outUrl)
    outUrl=null;q('Download').removeAttribute('href')
    q('Done').hidden=true;q('Report').textContent=''
  }
  function lock(active,label=''){
    running=active
    editor.inert=active
    q('Pick').disabled=q('Back').disabled=active
    q('Running').hidden=!active
    q('Make').disabled=active||q('Make').disabled
    q('Running').querySelector('small').textContent=label
    q('Running').querySelector('progress').removeAttribute('value')
    if(active){invalidate();q('Running').scrollIntoView({block:'nearest'})}
  }
  function progress(label,frac){
    q('Running').querySelector('small').textContent=label
    q('Running').querySelector('progress').value=frac
  }
  function check(ticket){
    if(closed||ticket!==epoch)throw Error('Batal')
  }
  function disposeView(){
    viewId++;previewReady=false;drag=null
    previewTask?.destroy().catch(()=>{});previewTask=null
    paper.hidden=true
    paper.querySelector('canvas').width=1
  }
  function position(){
    if(!previewReady)return
    const g=previewPage,rect=placement(g,selected().settings,aspect)
    const pct=(n,total)=>100*n/total+'%'
    Object.assign(mark.style,{left:pct(rect.left,g.width),top:pct(rect.top,g.height),width:pct(rect.width,g.width),height:pct(rect.height,g.height)})
  }
  function summary(){
    let total=0
    const missing=[]
    for(const [i,item] of list.entries()){
      item.targets=pageList(item.settings,item.shapes.length)
      total+=item.targets.length
      if(!item.targets.length)missing.push(i+1)
    }
    q('Summary').textContent=list.length+' PDF · '+total+' halaman akan diberi TTD'
    q('Problem').textContent=missing.length?'Periksa nomor halaman dokumen '+missing.join(', ')+'. Gunakan nomor yang ada di setiap PDF.':''
    q('Make').disabled=running||!list.length||!!missing.length||!previewReady
    q('Make').innerHTML=icon('FileStack')+(list.length>1?'Buat ZIP · '+list.length+' PDF':'Buat PDF bertanda tangan')
  }
  async function render(){
    disposeView()
    const id=viewId,item=selected(),n=Number(pageSel.value)
    q('Prev').disabled=pageSel.selectedIndex<1
    q('Next').disabled=pageSel.selectedIndex>=pageSel.length-1
    summary()
    if(!item||!n){q('Render').textContent='Pilih halaman yang valid.';return}
    q('Render').textContent='Memuat pratinjau…'
    try{
      const data=await item.file.arrayBuffer()
      if(closed||viewId!==id)return
      previewTask=reader.getDocument({data,isEvalSupported:false,useSystemFonts:true,disableAutoFetch:true})
      const pdf=await previewTask.promise
      const pg=await pdf.getPage(n)
      if(closed||viewId!==id)return
      const g=item.shapes[n-1],initial=pg.getViewport({scale:1})
      if(Math.abs(initial.width/initial.height-g.width/g.height)>.001)throw Error()
      const viewport=pg.getViewport({scale:Math.min(1200/initial.width,1500/initial.height)})
      const canvas=document.createElement('canvas')
      canvas.width=Math.max(1,Math.round(viewport.width));canvas.height=Math.max(1,Math.round(viewport.height))
      await pg.render({canvasContext:canvas.getContext('2d'),viewport}).promise
      if(closed||viewId!==id)return
      paper.querySelector('canvas').replaceWith(canvas)
      previewPage=g
      paper.hidden=false;previewReady=true;position();summary()
      q('Render').textContent='Halaman '+n+' dari '+item.shapes.length+' · '+item.targets.length+' dipilih'
      pg.cleanup()
    }catch{
      if(!closed&&viewId===id)q('Render').textContent='Gagal memuat halaman. Coba dokumen lain atau keluarkan PDF ini.'
    }
  }
  function nav(reset){
    const keep=Number(pageSel.value)
    summary()
    const targets=selected().targets
    pageSel.innerHTML=targets.map(n=>'<option value="'+n+'">Halaman '+n+'</option>').join('')
    if(!reset&&targets.includes(keep))pageSel.value=String(keep)
    render()
  }
  function controls(){
    const settings=selected().settings
    for(const k of inputs){
      const field=q(k),v=settings[k.toLowerCase()]
      if(field.value!==String(v))field.value=v
      if(field.type==='range')field.nextElementSibling.textContent=v+'%'
    }
    q('RangeLabel').hidden=settings.mode!=='custom'
  }
  function switchDoc(){
    controls();nav(true)
  }
  function refresh(index=0){
    invalidate();editor.hidden=!list.length
    q('Pick').classList.toggle('compact',!!list.length)
    q('Pick').querySelector('b').textContent=list.length?'Tambah PDF':'Pilih PDF'
    docSel.replaceChildren(...list.map((item,i)=>new Option((i+1)+'. '+item.file.name+' · '+item.shapes.length+' hlm',String(i))))
    if(!list.length){disposeView();return}
    docSel.selectedIndex=Math.min(index,list.length-1)
    q('Scope').disabled=q('Apply').hidden=list.length===1
    if(list.length===1)q('Scope').value='all'
    switchDoc()
  }
  function adjust(changes){
    if(running||!selected())return
    invalidate()
    for(const item of q('Scope').value==='one'?[selected()]:list)Object.assign(item.settings,changes)
    controls()
    if('mode' in changes||'range' in changes)nav(false)
    else position()
  }
  q('Apply').onclick=()=>{
    q('Scope').value='all'
    adjust({...selected().settings})
  }
  for(const k of inputs)q(k).oninput=e=>{
    const value=e.target.type==='range'?Number(e.target.value):e.target.value
    adjust({[k.toLowerCase()]:value})
  }
  for(const b of root.querySelectorAll('[data-pos]'))b.onclick=()=>adjust({x:+b.dataset.pos,y:88})
  function move(e){
    if(!drag||drag.id!==e.pointerId||running||!previewReady)return
    const box=paper.getBoundingClientRect(),stamp=mark.getBoundingClientRect()
    const percent=(v,n)=>Math.max(0,Math.min(100,Math.round(v/n*100)))
    adjust({x:percent(e.clientX-box.left-drag.dx,box.width-stamp.width),y:percent(e.clientY-box.top-drag.dy,box.height-stamp.height)})
  }
  paper.onpointerdown=e=>{
    if(!previewReady||running||e.button!==0||drag)return
    const rect=mark.getBoundingClientRect()
    drag={id:e.pointerId,dx:e.target===mark?e.clientX-rect.left:rect.width/2,dy:e.target===mark?e.clientY-rect.top:rect.height/2}
    paper.setPointerCapture(e.pointerId);move(e)
  }
  paper.onpointermove=move
  paper.onlostpointercapture=paper.onpointercancel=paper.onpointerup=()=>{drag=null}
  docSel.onchange=switchDoc;pageSel.onchange=render
  q('Prev').onclick=()=>{pageSel.selectedIndex--;render()}
  q('Next').onclick=()=>{pageSel.selectedIndex++;render()}
  q('Remove').onclick=()=>{
    const i=docSel.selectedIndex
    list.splice(i,1);say('');refresh(i)
  }
  q('Back').onclick=()=>{disposeView();invalidate();back()}
  q('Stop').onclick=()=>{
    epoch++;lock(false);summary();say('Proses dibatalkan. Tidak ada hasil baru.')
  }
  async function add(files){
    if(!files.length||running||closed)return
    const old=list.reduce((n,i)=>n+i.file.size,0)
    if(files.length+list.length>30||files.reduce((n,f)=>n+f.size,old)>50e6)return say('Pilih maksimal 30 file dengan total hingga 50 MB.')
    const ticket=++epoch
    say('');lock(true,'Membaca PDF…')
    const pending=[],errors=[]
    let total=list.reduce((n,item)=>n+item.shapes.length,0)
    try{
      await import('./ocr-compat.mjs')
      ;[reader,engine]=await Promise.all([import('../pdf.min.mjs'),lib('pdf')])
      reader.GlobalWorkerOptions.workerSrc=new URL('./ocr-pdf-worker.mjs',import.meta.url).href
      for(const [i,file] of files.entries()){
        check(ticket)
        progress('Memeriksa '+(i+1)+' dari '+files.length,i/files.length)
        try{
          const doc=await readPDF(file,engine)
          check(ticket)
          if(total+doc.getPageCount()>500)throw Error('Total lebih dari 500 halaman.')
          const shapes=doc.getPages().map(geometry)
          total+=shapes.length
          pending.push({file,shapes,settings:{...(selected()?.settings||defaults())}})
        }catch(e){errors.push(file.name+' — '+e.message)}
      }
      check(ticket)
      list.push(...pending)
      say(errors.length?'Dilewati ('+errors.length+')\n'+errors.join('\n'):'')
      lock(false);refresh(Math.max(0,list.length-pending.length))
    }catch{if(ticket===epoch&&!closed){lock(false);summary();say('Gagal menyiapkan pembaca PDF. Periksa koneksi dan coba kembali.')}}
  }
  q('Pick').onclick=()=>q('Files').click()
  q('Files').onchange=e=>{const files=Array.from(e.target.files);e.target.value='';add(files)}
  root.ondragover=e=>e.preventDefault()
  root.ondrop=e=>{e.preventDefault();add(Array.from(e.dataTransfer.files))}
  q('Make').onclick=async()=>{
    if(running||q('Make').disabled||!list.length)return
    const ticket=++epoch
    lock(true,'Menyiapkan salinan…')
    const failures=[]
    try{
      const zipMode=list.length>1
      if(zipMode)Zip??=await lib('zip')
      const zip=zipMode?new Zip():null
      let blob,name,ok=0
      for(const [i,item] of list.entries()){
        check(ticket)
        progress('Memproses PDF '+(i+1)+' dari '+list.length,i/list.length)
        try{
          const bytes=await stamp(item,png,engine,()=>check(ticket))
          check(ticket)
          name=filename(item.file.name,i)
          if(zip)zip.file(name,bytes)
          else blob=new Blob([bytes],{type:'application/pdf'})
          ok++
        }catch{check(ticket);failures.push(item.file.name)}
      }
      if(zip&&ok){
        progress('Mengemas ZIP…',.96)
        name='MintTuck-TTD-'+ok+'-PDF.zip'
        blob=await zip.generateAsync({type:'blob',compression:'STORE'})
      }
      check(ticket)
      q('Done').hidden=false
      q('Report').textContent=ok+' dari '+list.length+' PDF berhasil.'+(failures.length?' Gagal diproses: '+failures.join(', '):'')
      q('Download').hidden=!ok
      if(ok){
        outUrl=URL.createObjectURL(blob)
        q('Download').href=outUrl;q('Download').download=name
        q('Download').querySelector('span').textContent=zip?'Unduh ZIP · '+ok+' PDF':'Unduh PDF'
      }
    }catch{if(ticket===epoch&&!closed)say('Pembuatan file gagal. Kurangi jumlah dokumen dan coba lagi.')}
    finally{
      if(!closed&&ticket===epoch){
        lock(false);summary()
        if(!q('Done').hidden)q('Done').scrollIntoView({block:'nearest'})
      }
    }
  }
  return {
    async start(blob,width,height){
      // Cap the image embedded in each copy to avoid multiplying camera-sized buffers.
      const scale=Math.min(1,1400/Math.max(width,height),Math.sqrt(1000000/(width*height)))
      if(scale<1){
        const img=await createImageBitmap(blob)
        const canvas=document.createElement('canvas')
        canvas.width=width=Math.max(1,Math.round(width*scale))
        canvas.height=height=Math.max(1,Math.round(height*scale))
        const ctx=canvas.getContext('2d')
        ctx.imageSmoothingQuality='high'
        ctx.drawImage(img,0,0,width,height);img.close()
        blob=await new Promise(done=>canvas.toBlob(done,'image/png'))
      }
      const bytes=await blob.arrayBuffer()
      if(closed)return
      png=bytes;aspect=width/height
      if(url)URL.revokeObjectURL(url)
      url=URL.createObjectURL(blob)
      mark.src=q('Sample').src=url
      say('');refresh(Math.max(0,docSel.selectedIndex))
    },
    destroy(){
      closed=true;epoch++;disposeView();invalidate()
      if(url)URL.revokeObjectURL(url)
      png=null;list.length=0
    }
  }
}
