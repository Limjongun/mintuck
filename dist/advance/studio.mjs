import {render,thumbnail,checkSize} from './engine.mjs?v=1'
const actions={
 'image-upscale':['Proses Upscale AI','Real-ESRGAN · Sisi input hingga 1.248 px. Mode 8× memakai AI 4× dan pembesaran lanjutan.'],
 'image-restoration':['Pulihkan foto','Real-ESRGAN · Memulihkan detail dan warna. Goresan besar bisa tetap terlihat.'],
 'dtf-enhance':['Proses DTF','Real-ESRGAN · Gunakan desain terpisah atau latar polos. Periksa tepi transparan dan warna putih sebelum mencetak.'],
 'logo-rebuild':['Buat ulang logo','Vektorisasi lokal · Cocok untuk logo warna solid. Periksa detail tulisan sebelum dicetak.'],
 'product-studio':['Proses foto produk','Pemisahan objek dan pencahayaan studio. Pilih foto dengan latar kontras.'],
 'background-replace':['Ganti latar','Pemisahan objek dan latar bertema. Tepi rambut atau kaca bisa ikut terpotong.'],
 'portrait-retouch':['Retouch potret','Deteksi wajah dan penghalusan selektif. Gunakan potret dengan wajah terlihat jelas.'],
 'image-extend':['Perluas gambar','Bagian tengah tetap utuh. Tepi diperluas dengan pantulan lembut tanpa menghasilkan objek baru.']
}
const select=(id,label,items)=>`<label>${label}<select id="${id}">${items.map(s=>`<option>${s}</option>`).join('')}</select></label>`

export function mount(root,p,admin=false){
 const upscale=p.path==='image-upscale',dtf=p.path==='dtf-enhance',extend=p.path==='image-extend'
 const $=q=>root.querySelector(q)
 const formats=dtf?['PNG transparan']:p.path==='logo-rebuild'?['SVG','PNG transparan','PDF vektor']:['PNG','JPG','WebP']
 const extra=upscale?`<fieldset><legend>Skala pembesaran</legend><div class="advScale">${[2,4,8].map(i=>`<label><input type="radio" name="factor" value="${i}" ${i===2?'checked':''}><span>${i}×</span></label>`).join('')}</div></fieldset>`:
 dtf?`<div class="advPair"><label>Lebar (cm)<input id="advWidth" type="number" value="30" step="0.1" min="1" max="150" required></label>${select('advDpi','Resolusi',['300 DPI','150 DPI','600 DPI'])}</div>`:''
 root.innerHTML=`<div class="advWorkspace">
  <section class="advSource">
   <div class="advLine"><b id="advSource">Gambar contoh</b><button id="advClear" hidden>${icon('RotateCcw')} Pakai contoh</button></div>
   <div class="advFrame"><img id="advPhoto" src="${p.src}" alt="Contoh untuk ${p.name}"><span id="advDimensions"></span></div>
   <div id="advOutput" hidden>
    <div class="advSplit"><b>Sebelum</b><b>Sesudah</b></div>
    <input type="range" min="0" max="100" value="50" id="advCompare" aria-label="Geser untuk membandingkan gambar">
    <small id="advInfo"></small>
    <a id="advDownload" class="action green" download></a>
   </div>
   <label class="advPick">${icon('Upload')}<span><b>Pilih gambar</b><small>JPG, PNG, WebP · hingga 20 MB</small></span><input type="file" accept="image/png,image/jpeg,image/webp" id="advFile"></label>
   <div role="alert" id="advError"></div>
   <small class="advPrivacy">${icon('Lock')} File asli tetap di perangkat.</small>
  </section>
  <form class="advOptions">
   <div class="advLine"><b>Pengaturan</b><button type="reset">${icon('RotateCcw')} Reset</button></div>
   ${extra}
   ${select('advChoice',p.label,p.choices)}
   <label>${p.level} <output id="advAmount" for="advRange"></output><input id="advRange" type="range" min="0" max="100" value="60"></label>
   ${select('advFormat','Format target',formats)}
   <label>Catatan <small>${admin?'Untuk DeepSeek atau salinan':'Untuk salinan teks'}</small><textarea id="advNotes" maxlength="500" rows="2" placeholder="${p.hint}"></textarea></label>
   <div class="advTarget"><small>Target keluaran</small><b id="advSize"></b></div>
   ${admin?`<label class="advConsent"><input type="checkbox" id="advVision"><span>Analisis dengan DeepSeek <small>Uji admin · Saat diproses, kirim JPEG kecil (maks. 384 px), catatan dan pengaturan ke OpenCode Go. Memakai kuota Go.</small></span></label>`:''}
   <button type="submit" class="action green" id="advRun">${icon('WandSparkles')} ${actions[p.path][0]}</button>
   <div id="advProgress" hidden><progress max="1"></progress><button type="button" id="advCancel">Batalkan</button></div>
   <div id="advProcessing" role="status"></div>
   <small id="advHint">${actions[p.path][1]} <span id="advWeight"></span></small>
   <details class="advManual"><summary>Opsi instruksi teks</summary>
   <button class="action" type="button" id="advManualCopy">${icon('Copy')} Salin instruksi manual</button>
   <div id="advFeedback" role="status"></div>
   ${admin?`<section class="advGenerate">
    <strong>${icon('WandSparkles')} DeepSeek V4.1 Flash 1214</strong>
    <small id="advDisclosure">Uji admin · DeepSeek menyusun teks instruksi dari pengaturan, ukuran, dan catatan yang dikirim ke OpenCode Go. Gambar tetap di perangkat dan belum diubah.</small>
    <button type="button" id="advGenerate" aria-describedby="advDisclosure">Susun instruksi AI</button>
    <div id="advStatus" role="status"></div>
    <div id="advResult" hidden>
     <label>Instruksi AI<textarea readonly rows="6" id="advPrompt"></textarea></label>
     <button type="button" id="advCopyAI">Salin instruksi AI</button>
    </div>
   </section>`:''}
   </details>
  </form>
 </div>`
 const form=$('form'),image=$('#advPhoto'),file=$('#advFile'),error=$('#advError'),msg=$('#advFeedback')
 let current='',job=0,closed=false,pending,processing,downloadURL,dimensions
 const run=$('#advRun'),output=$('#advOutput'),compare=$('#advCompare'),link=$('#advDownload')
 const frame=$('.advFrame'),notice=$('#advProcessing'),bar=$('#advProgress'),consent=$('#advVision')
 const conversation=admin?crypto.randomUUID():null
 const hint=$('#advWeight')
 const weights=upscale?['general','anime']:dtf?['general','u2']:({'image-restoration':['general'],'portrait-retouch':['face'],'product-studio':['u2'],'background-replace':['u2']})[p.path]
 if(weights)MintModels.info().then(state=>{
  if(closed)return
  const size=state.missing([...new Set(weights.flatMap(id=>MintModels.keys(id)))])
  hint.textContent=size?'Unduhan model hingga '+MintModels.mb(size)+' saat diproses.':'Model sudah tersimpan.'
 }).catch(()=>{})
 function resetOutput(){
  processing?.abort()
  processing=null
  if(downloadURL)URL.revokeObjectURL(downloadURL)
  downloadURL=null
  link.removeAttribute('href')
  output.hidden=true
  frame.classList.remove('compared')
  frame.querySelector('canvas')?.remove()
  notice.textContent=''
  notice.className=''
  bar.hidden=true
  run.hidden=false
  run.disabled=false
  $('#advManualCopy').disabled=false
  if(generate)generate.disabled=false
 }
 compare.oninput=()=>frame.style.setProperty('--split',compare.value+'%')
 $('#advCancel').onclick=()=>{resetOutput();notice.textContent='Pemrosesan dibatalkan.'}

 const generate=$('#advGenerate'),status=$('#advStatus'),result=$('#advResult')
 function invalidate(){
  pending?.abort()
  pending=null
  if(!generate)return
  generate.disabled=false
  status.textContent=''
  result.hidden=true
  $('#advPrompt').value=''
 }
 function update(){
  resetOutput()
  const w=image.naturalWidth,h=image.naturalHeight
  invalidate()
  msg.replaceChildren()
  $('#advAmount').textContent=$('#advRange').value+'%'
  $('#advDimensions').textContent=w?w+' × '+h+' px':''
  let x=w,y=h
  if(upscale){
   const scale=Number(form.elements.factor.value)
   x*=scale;y*=scale
  }
  if(dtf){
   const width=$('#advWidth')
   x=width.validity.valid?Math.round(Number(width.value)*parseInt($('#advDpi').value,10)/2.54):0
   y=Math.round(x*h/w)
  }
  if(extend){
   const [a,b]=$('#advChoice').value.split(':').map(Number)
   x=Math.round(Math.max(w,h*a/b));y=Math.round(Math.max(h,w*b/a))
  }
  dimensions={x,y}
  const format=$('#advFormat').value
  $('#advSize').textContent=/SVG|PDF/.test(format)?format:x&&y?x+' × '+y+' px · '+format:'—'
  run.disabled=!w||!x||!y
  if(generate)generate.disabled=run.disabled
 }
 const refresh=()=>{error.textContent='';update()}
 image.onload=refresh
 image.onerror=()=>{update();error.textContent='Gambar gagal dibuka. Pilih gambar lain.'}
 function use(url){
  if(current)URL.revokeObjectURL(current)
  current=url
  if(consent)consent.checked=false
  image.alt=url?'Gambar pilihanmu':'Contoh untuk '+p.name
  image.src=url||p.src
  $('#advSource').textContent=url?'Gambar pilihanmu':'Gambar contoh'
  $('#advClear').hidden=!url
  $('.advPick b').textContent=url?'Ganti gambar':'Pilih gambar'
  refresh()
 }
 async function pick(f){
  if(!f)return
  if(consent)consent.checked=false
  resetOutput()
  invalidate()
  const id=++job
  if(!/^image\/(jpeg|png|webp)$/.test(f.type)||!f.size||f.size>20e6){
   error.textContent='Pilih JPG, PNG, atau WebP hingga 20 MB.';return
  }
  const url=URL.createObjectURL(f)
  try{
   run.disabled=true
   const candidate=new Image()
   candidate.src=url
   await candidate.decode()
   if(id!==job||closed)return
   if(candidate.naturalWidth*candidate.naturalHeight>50000000)throw Error()
   use(url)
  }catch{
   if(id===job&&!closed)error.textContent='Gambar tidak terbaca atau melebihi 50 megapiksel.'
  }finally{
   if(current!==url)URL.revokeObjectURL(url)
   if(!closed&&job===id&&!processing)run.disabled=!image.naturalWidth||!dimensions.x||!dimensions.y
  }
 }
 file.onchange=()=>{pick(file.files[0]);file.value=''}
 root.ondragover=e=>{e.preventDefault();root.classList.add('dragging')}
 root.ondragleave=e=>{if(!root.contains(e.relatedTarget))root.classList.remove('dragging')}
 root.ondrop=e=>{e.preventDefault();root.classList.remove('dragging');pick(e.dataTransfer.files[0])}
 $('#advClear').onclick=()=>{job++;use('')}
 form.oninput=update
 form.onreset=()=>setTimeout(()=>{if(!closed)update()},0)
 function brief(){
  const lines=[p.name,p.sub,'Ukuran awal '+$('#advDimensions').textContent]
  if(upscale)lines.push('Perbesar '+form.elements.factor.value+'×')
  if(dtf)lines.push('Lebar '+$('#advWidth').value+' cm pada '+$('#advDpi').value)
  lines.push(p.label+' · '+$('#advChoice').value,p.level+' · '+$('#advAmount').textContent,'Target '+$('#advSize').textContent,$('#advNotes').value.trim()||p.hint)
  return lines.join('\n')
 }
 async function copy(text,msg){
  try{await navigator.clipboard.writeText(text);msg.textContent='Instruksi tersalin.'}
  catch{
   const t=document.createElement('textarea')
   t.readOnly=true;t.value=text;t.rows=6;t.setAttribute('aria-label','Instruksi siap disalin')
   msg.replaceChildren('Pilih teks berikut untuk menyalin.',t)
   t.select()
  }
 }
 update()
 $('#advManualCopy').onclick=()=>copy(brief(),msg)
 form.onsubmit=async e=>{
  e.preventDefault()
  if(processing||run.disabled||!form.reportValidity())return
  invalidate()
  resetOutput()
  msg.replaceChildren()
  error.textContent=''
  const control=new AbortController(),signal=control.signal
  processing=control
  run.hidden=true
  run.disabled=true
  if(generate)generate.disabled=true
  $('#advManualCopy').disabled=true
  bar.hidden=false
  const progress=(text,pct)=>{
   if(signal.aborted)return
   notice.textContent=text
   if(Number.isFinite(pct))$('progress').value=pct
   else $('progress').removeAttribute('value')
  }
  const plan={kind:'photo',issue:'normal',colors:6,edge:50,light:'left',contrast:0,saturation:0,warmth:0}
  const opt={...dimensions,tool:p.path,plan,ext:$('#advFormat').value.split(' ')[0].toLowerCase(),scale:upscale?+form.elements.factor.value:1,
   dpi:dtf?parseInt($('#advDpi').value):0,choice:$('#advChoice').value,level:$('#advRange').value/100}
  const hybrid=consent?.checked
  try{
   checkSize(opt,image)
   if(hybrid){
    progress('DeepSeek sedang menganalisis pratinjau…')
    const limit=new AbortController()
    signal.addEventListener('abort',()=>limit.abort(),{once:true})
    const timer=setTimeout(()=>limit.abort(),32000)
    try{
     const res=await fetch('/api/advance/analyze',{method:'POST',signal:limit.signal,
      headers:{'Content-Type':'application/json','X-Advance-Session':conversation},
      body:JSON.stringify({tool:p.path,brief:brief(),image:thumbnail(image)})})
     const data=await res.json()
     if(!res.ok||!data.plan){
      const reason=res.status===429?'Batas permintaan tercapai.':[401,403].includes(res.status)?'Sesi admin tidak aktif.':'Analisis DeepSeek belum tersedia.'
      throw Error(reason+' Nonaktifkan analisis untuk memproses di perangkat.')
     }
     opt.plan=data.plan
    }catch(err){
     if(limit.signal.aborted||err instanceof TypeError||err instanceof SyntaxError)throw Error('Koneksi DeepSeek gagal. Nonaktifkan analisis untuk melanjutkan di perangkat.')
     throw err
    }finally{clearTimeout(timer)}
   }
   signal.throwIfAborted()
   const {preview,blob}=await render(image,opt,{signal,progress})
   signal.throwIfAborted()
   downloadURL=URL.createObjectURL(blob)
   link.href=downloadURL
   link.download='MintTuck-'+p.path+'.'+opt.ext
   link.textContent='Unduh '+opt.ext.toUpperCase()+' · '+(blob.size/1024<1024?Math.ceil(blob.size/1024)+' KB':(blob.size/1048576).toFixed(2)+' MB')
   preview.setAttribute('aria-label','Hasil '+p.name)
   frame.append(preview)
   frame.classList.add('compared')
   output.hidden=false
   compare.value=50
   compare.oninput()
   $('#advInfo').textContent=(hybrid?'Analisis DeepSeek · ':'')+$('#advSize').textContent+(dtf?' · '+opt.dpi+' DPI':'')
   notice.textContent='Selesai. Geser pembanding untuk memeriksa hasil.'
   frame.scrollIntoView({block:'start',behavior:'smooth'})
  }catch(err){
   if(signal.aborted)return
   notice.className='advFailed'
   notice.textContent=err?.message||'Gagal memproses. Coba ukuran lebih kecil.'
  }finally{
   if(processing===control){
    processing=null
    bar.hidden=true
    run.hidden=false
    run.disabled=false
    if(generate)generate.disabled=false
    $('#advManualCopy').disabled=false
   }
  }
 }

 if(generate){

  $('#advCopyAI').onclick=()=>copy($('#advPrompt').value,status)
  generate.onclick=async ()=>{
   if(pending||!form.reportValidity())return
   invalidate()
   msg.replaceChildren()
   const request=new AbortController()
   pending=request
   generate.disabled=true
   status.textContent='Sedang menyusun instruksi…'
   const timer=setTimeout(()=>request.abort(),30000)
   try{
    const res=await fetch('/api/advance/prompt',{method:'POST',headers:{'Content-Type':'application/json','X-Advance-Session':conversation},
     body:JSON.stringify({tool:p.path,brief:brief()}),signal:request.signal})
    const data=await res.json()
    if(closed||request!==pending)return
    if(!res.ok){
     status.textContent=data.error==='quota'?'Batas penggunaan OpenCode Go tercapai. Coba lagi nanti atau salin instruksi manual.':
      res.status===429?'Terlalu banyak permintaan. Coba lagi satu menit lagi.':
      [401,403].includes(res.status)?'Masuk kembali dengan akun admin untuk melanjutkan.':
      data.error==='configuration'?'Periksa kunci API, langganan Go, dan akses model di OpenCode.':
      data.error==='timeout'?'OpenCode Go belum merespons dalam 25 detik. Coba lagi.':
      data.error==='output'?'Jawaban AI kosong atau terpotong. Persingkat catatan lalu coba lagi.':
      res.status===400?'Periksa pengaturan gambar dan catatan lalu coba lagi.':
      'Gagal meminta instruksi ke OpenCode Go (HTTP '+res.status+'). Coba lagi nanti atau salin instruksi manual.'
     return
    }
    if(!data.prompt)throw Error()
    $('#advPrompt').value=data.prompt
    status.textContent=output.hidden?'Teks instruksi siap disalin. Gambar belum diproses.':'Teks instruksi siap disalin.'
    result.hidden=false
    result.scrollIntoView({block:'nearest'})
   }catch{
    if(!closed&&request===pending)status.textContent='Koneksi terputus atau waktu tunggu habis. Coba lagi.'
   }finally{
    clearTimeout(timer)
    if(request===pending){pending=null;generate.disabled=false}
   }
  }
 }
 return ()=>{closed=true;job++;pending?.abort();resetOutput();if(current)URL.revokeObjectURL(current)}
}
