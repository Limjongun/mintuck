import {canvas,compose} from './effects.js'
const M=MintModels
const ranges={
  pas:['Zoom',100,170,100],profile:['Zoom',100,170,100],sheet:['Zoom',100,170,100],
  crop:['Lebar bingkai',105,260,170],sensor:['Cakupan wajah',100,190,135],hide:['Cakupan wajah',100,190,140],
  sticker:['Tebal garis',1,9,3],shadow:['Jarak bayangan',1,11,5],blur:['Kekuatan',3,32,14],
  duo:['Ambang warna',10,240,120],trim:['Margin',0,25,4],
  market:['Margin',0,35,10],center:['Margin',0,35,10],banner:['Margin',0,30,8]
}
const colors={pas:'#db293d',sheet:'#2372cf',profile:'#c9b6ff',shadow:'#fff6ed',banner:'#d6ceff',solid:'#d5e8ff',sticker:'#ffffff',duo:'#c1ff37',hide:'#151526',silhouette:'#17172a'}
function controls(mode){
  const range=ranges[mode]
  let s=''
  if(mode==='pas')s+='<label>Rasio<select id="pick"><option value=".75">3 × 4</option><option value=".6666667">2 × 3 atau 4 × 6</option><option value="1">Persegi</option></select></label>'
  if(mode==='banner')s+='<label>Posisi<select id="pick"><option value="right">Kanan</option><option value="left">Kiri</option></select></label>'
  if(colors[mode])s+='<label>Warna<input type="color" id="ink" value="'+colors[mode]+'"></label>'
  if(range)s+='<label class="ai-range">'+range[0]+'<input type="range" min="'+range[1]+'" max="'+range[2]+'" value="'+range[3]+'" id="level"><output></output></label>'
  return s
}
import {videoEditor} from './video.mjs'
export function edit(p,root){
  if(!['sensor','hide'].includes(p.mode))return photoEditor(p,root)
  let dispose
  function change(video){
    dispose?.()
    root.ondrop=root.ondragover=null
    modal.classList.add('ai-editor')
    dispose=(video?videoEditor:photoEditor)(p,root)
    const tabs=document.createElement('div')
    tabs.className='mediaModes'
    tabs.innerHTML=`<button aria-pressed="${!video}">Foto</button><button aria-pressed="${video}">Video</button>`
    tabs.querySelector('[aria-pressed=false]').onclick=()=>change(!video)
    root.querySelector('.ai-preview').prepend(tabs)
  }
  change(false)
  return ()=>{dispose?.();root.ondrop=root.ondragover=null;modal.classList.remove('ai-editor')}
}
function photoEditor(p,root){
  modal.classList.add('ai-editor')
  const {mode,model}=p
  const sr=model==='sr',face=model==='face'
  root.innerHTML=`
  <div class="ai-preview">
   <div class="ai-stage">
    <button id="dropArea">${icon('Upload')}<b>Pilih gambar</b><span>atau tarik ke sini</span><small>JPG, PNG, WebP · Maks. 15 MB</small></button>
    <canvas id="aiSource" hidden aria-label="Foto asli"></canvas>
    <canvas id="aiOutput" hidden aria-label="Hasil AI"></canvas>
   </div>
   <div class="ai-row"><button id="aiSample">Coba contoh</button><button id="aiReplace" hidden>Ganti foto</button><button id="compare" hidden>Lihat asli</button><small id="dims"></small></div>
   <input hidden type="file" id="aiFile" accept="image/jpeg,image/png,image/webp">
  </div>
  <div class="ai-panel"><div class="ai-tag">${icon('Sparkles')}${M.names[model]} · ${M.mb(M.size([model]))}</div>
   <p>${p.sub}</p>
   <div id="adjust" hidden>${controls(mode)}</div>
   <div id="brush" hidden><label>Koreksi potongan<select id="tool"><option value="">Tanpa kuas</option><option value="erase">Hapus</option><option value="restore">Pulihkan</option></select></label>
   <div id="paint" hidden><label class="ai-range">Kuas<input type="range" id="pen" min="4" max="80" value="28"></label><button id="reset">Reset</button></div></div>
   <small id="aiNotes"></small><progress hidden max="1"></progress>
   <div role="status" id="aiStatus"></div>
   <button class="action green" id="aiGo" disabled>Proses gambar</button>
   <button class="action alt" id="aiCancel" hidden>Batalkan</button>
   <button class="action green" id="aiSave" hidden>${icon('Download')}Unduh PNG</button>
   <small class="ai-local">${icon('Lock')}Foto diproses di browser ini.</small>
  </div>`
  const q=s=>root.querySelector(s)
  const src=q('#aiSource'),out=q('#aiOutput'),file=q('#aiFile'),drop=q('#dropArea')
  const go=q('#aiGo'),cancel=q('#aiCancel'),save=q('#aiSave'),compare=q('#compare'),change=q('#aiReplace')
  const status=q('#aiStatus'),bar=q('progress'),tool=q('#tool'),sample=q('#aiSample')
  let job,version=0,result,mask,painting=false,frame,prev,dead=false,busy=false,watch
  function message(text,failed=false){status.textContent=text;status.classList.toggle('bad',failed)}
  function stop(){
    clearTimeout(watch)
    job?.terminate();job=null;busy=false
    cancel.hidden=bar.hidden=true
    go.hidden=!!result
    change.disabled=sample.disabled=false
  }
  function clear(){
    cancelAnimationFrame(frame)
    stop()
    result?.image?.close()
    result?.mask?.close()
    mask=null;result=null;prev=null;painting=false
    tool.value='';out.classList.remove('painting')
    compare.disabled=save.disabled=false
    go.hidden=false;go.disabled=true
    q('#paint').hidden=q('#adjust').hidden=q('#brush').hidden=save.hidden=compare.hidden=out.hidden=true
    out.width=out.height=1
    compare.textContent='Lihat asli'
    q('#dims').textContent=''
    change.hidden=src.hidden=true;drop.hidden=false
    message('')
  }
  async function note(){
    const info=await M.info()
    const needed=info.needed(model)
    if(dead)return
    q('#aiNotes').textContent=needed?'Unduhan model dan mesin pemroses hingga '+M.mb(needed)+'. '+(info.enabled?'Disimpan jika ruang cukup.':'Cache tidak tersedia.'):'Model dan mesin pemroses sudah tersimpan.'
  }
  note()
  function dims(el){q('#dims').textContent=el.width+' × '+el.height+' px'}
  function showSource(yes){
    src.hidden=!yes;out.hidden=yes
    compare.textContent=yes?'Lihat hasil':'Lihat asli'
    dims(yes?src:out)
  }
  async function select(blob,example=false){
    if(busy||dead||!blob)return
    const current=++version
    clear()
    if(!['image/jpeg','image/png','image/webp'].includes(blob.type)||blob.size>15e6)return message('Pilih JPG, PNG, atau WebP hingga 15 MB.',true)
    try{
      const image=await createImageBitmap(blob)
      if(current!==version||dead){image.close();return}
      const max=sr?(example?80:512):2048
      const ratio=Math.min(1,max/Math.max(image.width,image.height))
      if(sr&&!example&&ratio<1){
        image.close()
        return message('Perbesar 2× mendukung gambar hingga 512 px pada sisi terpanjang. Pilih gambar kecil.',true)
      }
      src.width=Math.max(1,Math.round(image.width*ratio));src.height=Math.max(1,Math.round(image.height*ratio))
      const ctx=src.getContext('2d')
      if(example&&p.art!=='p'){ctx.fillStyle='#eee9fc';ctx.fillRect(0,0,src.width,src.height)}
      ctx.drawImage(image,0,0,src.width,src.height)
      image.close()
      change.hidden=src.hidden=false;drop.hidden=true;go.disabled=false
      dims(src)
      if(sr)message('Hasil '+src.width*2+' × '+src.height*2+' px. Pemrosesan bisa memakan beberapa menit. Tetap buka tab ini.')
      else if(ratio<1)message('Untuk menghemat memori, sisi terpanjang diperkecil menjadi 2.048 px.')
      else if(face)message('Gunakan foto jarak dekat. Wajah yang jauh bisa terlewat.')
    }catch{if(current===version)message('Gambar tidak terbaca. Coba file lain.',true)}
  }
  if(sr)drop.querySelector('small').textContent='JPG, PNG, WebP · Maks. 512 px'
  drop.onclick=change.onclick=()=>file.click()
  file.onchange=()=>{select(file.files[0]);file.value=''}
  root.ondragover=e=>e.preventDefault()
  root.ondrop=e=>{e.preventDefault();select(e.dataTransfer.files[0])}
  sample.onclick=async()=>{
    const current=version
    try{
      const res=await fetch(p.art==='p'?'/ai/sample.webp':'/'+p.art+'.webp')
      if(current===version)await select(await res.blob(),true)
    }catch{message('Contoh tidak tersedia. Pilih foto sendiri.',true)}
  }
  function renderOutput(){
    const value=Number(q('#level')?.value)
    if(q('output'))q('output').textContent=value+(['duo','blur'].includes(mode)?'':'%')
    compose(out,src,mask?{mask:mask.canvas}:result,mode,{value,color:q('#ink')?.value,choice:q('#pick')?.value})
    showSource(false)
  }
  function schedule(){
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(renderOutput)
  }
  function finish(data){
    result=data
    stop()
    if(data.mask){
      mask=canvas(src.width,src.height)
      mask.drawImage(data.mask,0,0,src.width,src.height)
      q('#brush').hidden=false
    }
    renderOutput()
    compare.hidden=save.hidden=false
    q('#adjust').hidden=!q('#adjust').childElementCount
    message(data.faces?data.faces.length+' wajah terdeteksi. Periksa hasil sebelum dibagikan.':'')
    note()
  }
  function fail(text){
    stop();message(text,true);note()
  }
  go.onclick=async()=>{
    if(busy)return
    if(!window.Worker||!window.OffscreenCanvas||!window.crypto?.subtle)return fail('Gunakan browser modern melalui HTTPS.')
    busy=true;change.disabled=sample.disabled=go.hidden=true;cancel.hidden=bar.hidden=false
    bar.removeAttribute('value');message('Menyiapkan model…')
    const current=++version
    const tick=()=>{clearTimeout(watch);watch=setTimeout(()=>fail('Proses terlalu lama. Coba gambar yang lebih kecil.'),150000)}
    try{
      tick()
      job=new Worker('/ai/worker.js')
      job.onerror=()=>fail('Mesin AI gagal dimuat. Periksa koneksi dan coba lagi.')
      job.onmessage=({data})=>{
        if(!busy||current!==version)return
        tick()
        if(data.error)return fail(data.error)
        if(data.result){
          try{finish(data.result)}catch{clear();message('Memori tidak cukup. Coba gambar lebih kecil.',true)}
          return
        }
        if(data.value)bar.value=data.value
        else bar.removeAttribute('value')
        message(data.label+'…')
      }
      const img=await createImageBitmap(src)
      if(!busy||current!==version){img.close();return}
      job.postMessage({id:model,img},[img])
    }catch{fail('Perangkat tidak dapat memulai pemrosesan.')}
  }
  cancel.onclick=()=>{version++;stop();message('Proses dibatalkan.');note()}
  compare.onclick=()=>showSource(src.hidden)
  q('#adjust').oninput=schedule
  tool.onchange=()=>{
    q('#paint').hidden=!tool.value
    out.classList.toggle('painting',!!tool.value)
    showSource(false)
  }
  // Edit in original coordinates, independent of crop, placement or sheet layout.
  function dab(e){
    if(!painting)return
    const rect=out.getBoundingClientRect()
    const x=(e.clientX-rect.left)*src.width/rect.width,y=(e.clientY-rect.top)*src.height/rect.height
    mask.globalCompositeOperation=tool.value==='erase'?'destination-out':'source-over'
    mask.lineWidth=Number(q('#pen').value)*src.width/rect.width
    mask.lineCap='round';mask.beginPath();mask.moveTo(...(prev||[x,y]));mask.lineTo(x+.01,y+.01);mask.stroke()
    mask.globalCompositeOperation='source-over'
    prev=[x,y]
    maskPreview()
  }
  function maskPreview(){
    const c=out.getContext('2d')
    out.width=src.width;out.height=src.height
    c.drawImage(src,0,0);c.globalCompositeOperation='destination-in';c.drawImage(mask.canvas,0,0)
    c.globalCompositeOperation='source-over';c.globalAlpha=.15;c.drawImage(src,0,0);c.globalAlpha=1
    showSource(false)
  }
  function brushMode(){
    const active=!!tool.value
    compare.disabled=save.disabled=active
    q('#adjust').hidden=active||!q('#adjust').childElementCount
    message(active?'Koreksi di foto asli, lalu pilih “Tanpa kuas” untuk melihat hasil.':'')
    cancelAnimationFrame(frame)
    if(active)maskPreview()
    else renderOutput()
  }
  tool.addEventListener('change',brushMode)
  q('#reset').onclick=()=>{mask.clearRect(0,0,src.width,src.height);mask.drawImage(result.mask,0,0,src.width,src.height);brushMode()}
  out.onpointerdown=e=>{if(tool.value){out.setPointerCapture(e.pointerId);painting=true;dab(e)}}
  out.onpointermove=dab
  out.onlostpointercapture=out.onpointercancel=out.onpointerup=()=>{painting=false;prev=null}
  save.onclick=()=>{
    if(tool.value)return
    cancelAnimationFrame(frame)
    renderOutput()
    const current=version
    out.toBlob(blob=>{
      if(dead||current!==version)return
      if(!blob)return message('PNG gagal dibuat.',true)
      const a=document.createElement('a')
      a.href=URL.createObjectURL(blob);a.download='MintTuck-'+mode+'.png';a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    },'image/png')
  }
  return ()=>{dead=true;version++;clear();src.width=1;modal.classList.remove('ai-editor')}
}

export function manage(root){
  let dead=false,controller
  async function refresh(msg=''){
    const info=await M.info()
    if(dead)return
    root.innerHTML='<p><b>'+M.mb(info.used)+'</b> tersimpan di browser ini, termasuk mesin pemroses bersama.</p>'+
    Object.entries(M.names).map(([id,name])=>'<div class="ai-model"><div><b>'+name+'</b><small>'+M.mb(M.size(M.parts(id)))+' · '+(info.needed(id)?'Unduh '+M.mb(info.needed(id)):'Siap digunakan')+'</small></div>'+
    (info.needed(id)?'<button data-get="'+id+'">Unduh</button>':'')+(info.has(id)?'<button data-clear="'+id+'">Hapus</button>':'')+'</div>').join('')+
    '<div role="status">'+(info.enabled?msg:'Cache tidak tersedia. Model hanya bisa dipakai sementara.')+'</div>'+
    '<small>Berkas AI diunduh dari jsDelivr, Hugging Face, atau Google. Browser dapat menghapus cache saat ruang menipis.</small>'+
    (info.used?'<button class="action alt" data-clear="all">Hapus semua model dan mesin</button>':'')
    for(const b of root.querySelectorAll('button'))b.disabled=!info.enabled
  }
  root.onclick=async e=>{
    const b=e.target.closest('button')
    if(!b||controller)return
    const {get,clear}=b.dataset
    if(clear==='all'&&!confirm('Hapus semua model AI dari browser ini?'))return
    controller=new AbortController()
    const status=root.querySelector('[role=status]')
    root.querySelectorAll('button').forEach(el=>el.disabled=true)
    try{
      if(get){
        await M.load(get,n=>status.textContent='Menyiapkan '+M.names[get]+' · '+Math.round(n*100)+'%',controller.signal)
        await refresh((await M.info()).needed(get)?'Cache gagal disimpan. Periksa ruang kosong.':'Unduhan selesai.')
      }else{await M.remove(clear==='all'?null:clear);await refresh('Cache diperbarui.')}
    }catch{await refresh('Gagal memperbarui cache. Periksa koneksi dan ruang kosong.')}
    finally{controller=null}
  }
  refresh()
  return ()=>{dead=true;controller?.abort()}
}
