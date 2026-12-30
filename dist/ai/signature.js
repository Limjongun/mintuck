import {bounds,penPath,trace} from './sign-path.mjs'

const colors=['#11131c','#123881','#2156d7','#683cbf']
const make=(width,height)=>Object.assign(document.createElement('canvas'),{width,height})
const context=canvas=>canvas.getContext('2d',{willReadFrequently:true})
export function edit(p,host){
  const root=document.createElement('div'),panel=document.createElement('div')
  root.className='sig-studio';panel.className='batch-panel';panel.hidden=true
  host.replaceChildren(root,panel)
  let batch,opening=false
  modal.classList.add('sig-editor')
  root.innerHTML=`
  ${p.batch?'<div class="batch-intro"><b>1 · Siapkan tanda tangan</b><small>Gambar, ambil dari foto, atau gunakan PNG transparan. Setelah itu, pilih hingga 30 PDF.</small><button id="sigUploadPng">'+icon('Upload')+'Gunakan PNG transparan</button><input type="file" id="sigReadyPng" hidden accept="image/png"></div>':''}
  <div class="sig-tabs">
    <button id="sigDraw" aria-pressed="true">${icon('Pencil')}Gambar TTD</button>
    <button id="sigPhoto" aria-pressed="false">${icon('Image')}Foto ke TTD</button>
  </div>
  <section id="sigManual">
    <p>Tulis tanda tanganmu dengan jari, stylus, atau mouse.</p>
    <div class="sig-pad">
      <canvas id="sigPad" width="2400" height="1080" aria-label="Area gambar tanda tangan"></canvas>
      <span class="sig-placeholder">Tanda tangan di sini</span>
    </div>
    <div class="sig-row">
      <div class="sig-actions">
        <button id="sigUndo" title="Urungkan" aria-label="Urungkan">${icon('RotateCcw')}</button>
        <button id="sigRedo" title="Ulangi" aria-label="Ulangi">${icon('RotateCcw')}</button>
        <button id="sigClear">${icon('Trash2')}Bersihkan</button>
      </div>
      <label class="sig-width">Pena<input type="range" id="sigWidth" min="3" max="20" value="8"><output>8</output></label>
    </div>
  </section>
  <section id="sigScan" hidden>
    <p>Gunakan foto tinta gelap di kertas terang tanpa garis. Pilih area yang hanya memuat tanda tanganmu.</p>
    <input type="file" hidden id="sigInput" accept="image/jpeg,image/png,image/webp">
    <button id="sigPick">${icon('Upload')}<b>Pilih foto</b><small>JPG, PNG, WebP · hingga 15 MB</small></button>
    <div id="sigSource" hidden>
      <div class="sig-row"><b>Foto asli</b><button id="sigReplace">${icon('Image')}Ganti foto</button></div>
      <div id="sigCrop" hidden>
        <div id="sigFrame"><canvas id="sigOriginal" aria-label="Seret untuk memotong"></canvas><span hidden></span></div>
        <small>Seret untuk memotong, atau langsung proses seluruh foto.</small>
        <div class="sig-actions">
          <button id="sigTurn">${icon('RotateCcw')}Putar</button>
          <button id="sigReset" disabled>Batalkan potong</button>
          <button id="sigRun" class="action green">${icon('Sparkles')}Pisahkan tinta</button>
        </div>
      </div>
      <div id="sigProcess" hidden><progress></progress><button id="sigCancel">Batalkan</button></div>
      <div id="sigAdjust" hidden>
        <div class="sig-transparent"><canvas id="sigInk" aria-label="Pratinjau tinta, seret untuk menghapus noda"></canvas></div>
        <div class="sig-actions">
          <button id="sigBack">${icon('Scissors')}Potong ulang</button>
          <button id="sigErase" aria-pressed="false">${icon('WandSparkles')}Penghapus</button>
          <button id="sigRestore" aria-label="Urungkan penghapusan">${icon('RotateCcw')}</button>
        </div>
        <label id="sigRadius" hidden>Ukuran penghapus<input type="range" min="1" max="15" value="4"></label>
        <label>Sensitivitas tinta<input id="sigLevel" type="range" min="0" max="100" value="50"></label>
        <label>Bersihkan bintik<input id="sigClean" type="range" min="0" max="100" value="12"></label>
      </div>
    </div>
    <small class="sig-model">${icon('Sparkles')}Model pemisah tinta berjalan di browser.</small>
  </section>
  <div class="sig-row" id="sigPalette">
    <b>Warna tinta</b>
    <div class="sig-colors">
      ${colors.map((v,i)=>'<button data-color="'+v+'" style="background:'+v+'" aria-pressed="'+(!i)+'" aria-label="'+['Hitam','Biru tua','Biru','Ungu'][i]+'">'+icon('Check')+'</button>').join('')}
      <input type="color" id="sigColor" value="#146450" aria-label="Warna tinta lainnya">
    </div>
  </div>
  <div id="sigStatus" role="status"></div>
  <button class="action ${p.batch?'green':'alt'}" id="sigBatch">${icon('FileStack')}${p.batch?'Lanjut pilih PDF':'Pakai untuk TTD massal'}${icon('ArrowRight')}</button>
  <div class="sig-export" id="sigExport">
    <button class="action green" id="sigPng">${icon('Download')}Unduh PNG</button>
    <button class="action alt" id="sigSvg">${icon('Download')}Unduh SVG</button>
  </div>
  <small id="sigInfo">Latar transparan · Tepi kosong dipangkas otomatis.</small>
  <small class="sig-privacy">${icon('Lock')}<span>Gunakan tanda tangan milikmu sendiri. Hasil berupa gambar tanpa sertifikat elektronik. Draf dihapus saat editor ditutup.</span></small>`
  const q=id=>root.querySelector('#sig'+id),visible=(id,show)=>q(id).hidden=!show
  const pad=q('Pad'),original=q('Original'),ink=q('Ink'),mask=make(1,1)
  const ctx=context(pad)
  const strokes=[],future=[],erasures=[]
  let photo=false,color=colors[0],phase='empty',closed=false,worker,revision=0,timeout,debounce
  let crop,start,stroke,brush,paintFrame=0,erasing=false,alpha,busy=false,loading=0,frame=0
  const msg=(text,bad=false)=>{q('Status').textContent=text;q('Status').classList.toggle('bad',bad)}
  function sync(){
    const ready=photo?phase==='adjust'&&!!alpha&&!busy:!!strokes.length
    q('Undo').disabled=q('Clear').disabled=!strokes.length
    q('Redo').disabled=!future.length
    root.querySelector('.sig-placeholder').hidden=strokes.length>0
    q('Batch').disabled=q('Png').disabled=q('Svg').disabled=!ready
    visible('Manual',!photo);visible('Scan',photo)
    for(const k of ['Palette','Batch','Export','Info'])visible(k,!photo||phase==='adjust')
    q('Draw').setAttribute('aria-pressed',!photo);q('Photo').setAttribute('aria-pressed',photo)
    visible('Pick',phase==='empty');visible('Source',phase!=='empty')
    for(const k of ['Crop','Process','Adjust'])visible(k,k.toLowerCase()===phase)
    q('Replace').disabled=phase==='process'
    q('Source').querySelector('b').textContent=phase==='adjust'?'Tinta yang dipisahkan':'Foto asli'
    q('Restore').disabled=!erasures.length
    q('Erase').setAttribute('aria-pressed',erasing)
    ink.classList.toggle('erase',erasing)
    visible('Radius',erasing)
    q('Info').textContent=photo?'Latar transparan · SVG mengikuti kontur tinta.':'Latar transparan · Tepi kosong dipangkas otomatis.'
  }
  function mode(v){
    if(v===photo)return
    photo=v;msg('');sync()
  }
  q('Draw').onclick=()=>mode(false)
  q('Photo').onclick=()=>mode(true)
  const point=(canvas,e)=>{
    const r=canvas.getBoundingClientRect()
    return [Math.max(0,Math.min(canvas.width,(e.clientX-r.left)*canvas.width/r.width)),Math.max(0,Math.min(canvas.height,(e.clientY-r.top)*canvas.height/r.height))]
  }
  function pointer(canvas,begin,move,end){
    let id=null
    canvas.onpointerdown=e=>{
      if(id!==null||e.button!==0||begin(point(canvas,e))===false)return
      e.preventDefault();id=e.pointerId;canvas.setPointerCapture(id)
    }
    canvas.onpointermove=e=>{
      if(e.pointerId!==id)return
      const events=e.getCoalescedEvents?.()
      for(const event of events?.length?events:[e])move(point(canvas,event))
    }
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
      if(e.pointerId!==id)return
      id=null
      if(e.type==='pointerup')move(point(canvas,e))
      end()
    }
  }
  function redraw(){
    cancelAnimationFrame(frame);frame=0
    ctx.clearRect(0,0,pad.width,pad.height)
    ctx.lineCap=ctx.lineJoin='round';ctx.strokeStyle=color
    for(const s of strokes){
      ctx.lineWidth=s.width
      ctx.stroke(new Path2D(s.path||penPath(s.points)))
    }
  }
  pointer(pad,pt=>{
    stroke={points:[pt],width:Number(q('Width').value)*2}
    strokes.push(stroke);future.length=0;msg('');sync();redraw()
  },pt=>{
    if(!stroke)return
    const prev=stroke.points.at(-1)
    if(Math.hypot(pt[0]-prev[0],pt[1]-prev[1])<1.8)return
    stroke.points.push(pt)
    if(!frame)frame=requestAnimationFrame(redraw)
  },()=>{
    if(stroke)stroke.path=penPath(stroke.points)
    stroke=null;redraw()
  })
  q('Width').oninput=e=>root.querySelector('output').value=e.target.value
  q('Undo').onclick=()=>{if(stroke)return;future.push(strokes.pop());redraw();msg('');sync()}
  q('Redo').onclick=()=>{if(stroke)return;strokes.push(future.pop());redraw();msg('');sync()}
  q('Clear').onclick=()=>{if(stroke)return;future.push(...strokes.reverse());strokes.length=0;redraw();msg('');sync()}
  function setColor(next){
    color=next
    for(const b of root.querySelectorAll('[data-color]'))b.setAttribute('aria-pressed',b.dataset.color===color)
    q('Color').classList.toggle('selected',!colors.includes(color))
    redraw();if(alpha)paint()
  }
  for(const b of root.querySelectorAll('[data-color]'))b.onclick=()=>setColor(b.dataset.color)
  q('Color').oninput=e=>setColor(e.target.value)
  q('Color').onchange=e=>setColor(e.target.value)
  function resetCrop(){
    crop=start=null
    q('Frame').querySelector('span').hidden=q('Reset').disabled=true
  }
  pointer(original,pt=>{resetCrop();start=pt},pt=>{
    if(!start)return
    const x=Math.floor(Math.min(start[0],pt[0])),y=Math.floor(Math.min(start[1],pt[1]))
    const w=Math.round(Math.abs(start[0]-pt[0])),h=Math.round(Math.abs(start[1]-pt[1]))
    crop={x,y,w,h}
    const b=q('Frame').querySelector('span')
    b.hidden=false
    Object.assign(b.style,{left:x/original.width*100+'%',top:y/original.height*100+'%',width:w/original.width*100+'%',height:h/original.height*100+'%'})
  },()=>{
    start=null
    if(!crop||crop.w<16||crop.h<12)resetCrop()
    else q('Reset').disabled=false
  })
  q('Reset').onclick=resetCrop
  q('Turn').onclick=()=>{
    const tmp=make(original.height,original.width),c=context(tmp)
    c.translate(0,tmp.height);c.rotate(-Math.PI/2);c.drawImage(original,0,0)
    original.width=tmp.width;original.height=tmp.height
    context(original).drawImage(tmp,0,0)
    tmp.width=1;resetCrop()
  }
  function halt(){
    cancelAnimationFrame(paintFrame);paintFrame=0
    clearTimeout(timeout);clearTimeout(debounce)
    worker?.terminate();worker=null;busy=false
    erasures.length=0;erasing=false;alpha=brush=null
    mask.width=ink.width=1
  }
  async function select(file){
    if(!file||phase==='process'||closed)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>15e6)return msg('Pilih JPG, PNG, atau WebP hingga 15 MB.',true)
    const task=++loading
    let img
    try{
      img=await createImageBitmap(file)
      if(closed||task!==loading)return
      if(img.width*img.height>32000000||Math.min(img.width,img.height)<12)return msg('Pilih foto minimal 12 piksel per sisi dan maksimal 32 megapiksel.',true)
      const k=Math.min(1,2200/Math.max(img.width,img.height),Math.sqrt(2900000/(img.width*img.height)))
      halt();resetCrop()
      original.width=Math.round(img.width*k);original.height=Math.round(img.height*k)
      const c=context(original)
      c.fillStyle='white';c.fillRect(0,0,original.width,original.height)
      c.imageSmoothingQuality='high';c.drawImage(img,0,0,original.width,original.height)
      phase='crop';msg('');sync()
    }catch{if(!closed&&task===loading)msg('Foto tidak terbaca. Coba gambar lain.',true)}
    finally{img?.close()}
  }
  q('Pick').onclick=q('Replace').onclick=()=>q('Input').click()
  q('Input').onchange=e=>{select(e.target.files[0]);e.target.value=''}
  q('Scan').ondragover=e=>e.preventDefault()
  q('Scan').ondrop=e=>{e.preventDefault();select(e.dataTransfer.files[0])}
  function paint(){
    const c=context(ink)
    c.globalCompositeOperation='source-over'
    c.clearRect(0,0,ink.width,ink.height)
    c.drawImage(mask,0,0)
    c.globalCompositeOperation='source-in'
    c.fillStyle=color;c.fillRect(0,0,ink.width,ink.height)
    c.globalCompositeOperation='destination-out';c.lineCap=c.lineJoin='round'
    for(const line of erasures){
      c.lineWidth=line.width;c.stroke(new Path2D(penPath(line.points)))
    }
  }
  q('Erase').onclick=()=>{erasing=!erasing;sync()}
  pointer(ink,pt=>{
    if(!erasing||busy)return false
    brush={points:[pt],width:ink.width*q('Radius').querySelector('input').value/100}
    erasures.push(brush);sync();paint()
  },pt=>{if(brush){
    brush.points.push(pt)
    if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;paint()})
  }},()=>{if(brush)paint();brush=null})
  q('Restore').onclick=()=>{erasures.pop();paint();sync();msg('')}
  function back(){
    halt();phase='crop';msg('');sync()
  }
  q('Back').onclick=q('Cancel').onclick=back
  function fail(){
    back();msg('Model tidak dapat berjalan. Muat ulang atau gunakan foto yang lebih kecil.',true)
  }
  function process(pixels){
    busy=true;sync();clearTimeout(timeout)
    const request={level:+q('Level').value,clean:+q('Clean').value,revision:++revision}
    if(pixels)Object.assign(request,{pixels,width:ink.width,height:ink.height})
    timeout=setTimeout(fail,30000)
    worker.postMessage(request,pixels?[pixels.buffer]:[])
  }
  q('Level').oninput=q('Clean').oninput=()=>{
    busy=true;revision++;sync()
    clearTimeout(debounce);debounce=setTimeout(()=>process(),90)
  }
  q('Run').onclick=()=>{
    const {x,y,w,h}=crop||{x:0,y:0,w:original.width,h:original.height}
    if(start||!w||!h)return
    halt()
    phase='process';msg('');sync()
    ink.width=mask.width=w;ink.height=mask.height=h
    try{
      worker=new Worker('/ai/ink-worker.js',{type:'module'})
      worker.onerror=fail
      worker.onmessage=({data})=>{
        if(data.revision!==revision||closed)return
        clearTimeout(timeout)
        const c=context(mask),buf=c.createImageData(w,h)
        alpha=data.alpha
        let n=0
        for(let i=0;i<alpha.length;i++){buf.data[i*4+3]=alpha[i];if(alpha[i]>95)n++}
        c.putImageData(buf,0,0)
        phase='adjust';busy=false
        paint();sync()
        if(photo)msg(n?'':'Tinta tidak ditemukan. Tingkatkan sensitivitas atau pilih foto lain.',!n)
        if(!n)q('Batch').disabled=q('Png').disabled=q('Svg').disabled=true
      }
      process(context(original).getImageData(x,y,w,h).data)
    }catch{fail()}
  }
  async function saveImage(format){
    if(stroke||brush||photo&&busy)return
    const src=photo?ink:pad,w=src.width,h=src.height
    const pixels=context(src).getImageData(0,0,w,h).data
    const rect=bounds(pixels,w,h)
    if(!rect)return msg('Belum ada tinta. Tambahkan goresan atau atur sensitivitas.',true)
    const {width,height,left,top}=rect
    let blob
    if(format==='png'||format==='batch'){
      const out=make(width,height)
      context(out).drawImage(src,-left,-top)
      blob=await new Promise(done=>out.toBlob(done,'image/png'))
      out.width=1
    }else{
      const content=photo?'<path fill="'+color+'" fill-rule="evenodd" d="'+trace(pixels,w,h)+'"/>':
        strokes.map(s=>'<path d="'+s.path+'" stroke-width="'+s.width+'"/>').join('')
      const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="'+[left,top,width,height].join(' ')+'">'+(photo?content:'<g fill="none" stroke="'+color+'" stroke-linecap="round" stroke-linejoin="round">'+content+'</g>')+'</svg>'
      blob=new Blob([svg],{type:'image/svg+xml'})
    }
    if(closed)return
    if(!blob)throw Error('Ekspor PNG gagal. Coba gambar yang lebih kecil.')
    if(format==='batch')return openBatch(blob,width,height)
    const a=document.createElement('a')
    a.download='MintTuck-TTD.'+format;a.href=URL.createObjectURL(blob);a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),15000)
    msg('File '+format.toUpperCase()+' siap · '+width+' × '+height+' px')
  }
  function backToSign(){
    modal.classList.remove('batch-active')
    panel.hidden=true;root.hidden=false;modal.scrollTop=0
    modal.querySelector('#title').textContent=p.name
  }
  async function openBatch(blob,width,height){
    if(opening||closed)return
    opening=true
    try{
      const module=await import('./batch.js')
      if(closed)return
      batch??=module.mount(panel,backToSign)
      await batch.start(blob,width,height)
      if(closed)return
      root.hidden=true;panel.hidden=false;modal.classList.add('batch-active')
      modal.querySelector('#title').textContent='TTD massal'
      modal.scrollTop=0
    }catch{if(!closed)msg('Editor PDF gagal dimuat. Coba lagi.',true)}
    finally{opening=false}
  }
  if(p.batch){
    q('UploadPng').onclick=()=>q('ReadyPng').click()
    q('ReadyPng').onchange=async e=>{
      const file=e.target.files[0];e.target.value=''
      if(!file)return
      let img
      try{
        if(file.type!=='image/png'||file.size>15e6)throw Error()
        img=await createImageBitmap(file)
        if(closed)return
        if(img.width*img.height>32000000)throw Error()
        const scale=Math.min(1,2000/Math.max(img.width,img.height))
        const c=make(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)))
        context(c).drawImage(img,0,0,c.width,c.height)
        const pixels=context(c).getImageData(0,0,c.width,c.height).data
        const rect=bounds(pixels,c.width,c.height)
        if(!rect||!pixels.some((v,i)=>i%4===3&&v<22))return msg('Gunakan PNG dengan latar transparan, atau pilih Foto ke TTD untuk menghapus kertas.',true)
        const out=make(rect.width,rect.height)
        context(out).drawImage(c,-rect.left,-rect.top)
        await openBatch(await new Promise(done=>out.toBlob(done,'image/png')),out.width,out.height)
      }catch{if(!closed)msg('Gunakan PNG valid hingga 15 MB dan 32 megapiksel.',true)}
      finally{img?.close()}
    }
  }
  q('Batch').onclick=()=>saveImage('batch').catch(()=>msg('Gagal memuat tanda tangan.',true))
  for(const fmt of ['Png','Svg'])q(fmt).onclick=()=>saveImage(fmt.toLowerCase()).catch(e=>msg(e.message||'Ekspor gagal.',true))
  sync()
  return ()=>{
    closed=true;batch?.destroy();modal.classList.remove('batch-active');halt();cancelAnimationFrame(frame)
    pad.width=original.width=1
    strokes.length=future.length=0
    modal.classList.remove('sig-editor')
  }
}
