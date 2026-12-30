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
   <label class="advPick">${icon('Upload')}<span><b>Pilih gambar</b><small>JPG, PNG, WebP · hingga 20 MB</small></span><input type="file" accept="image/png,image/jpeg,image/webp" id="advFile"></label>
   <div role="alert" id="advError"></div>
   <small class="advPrivacy">${icon('Lock')} Gambar tetap di perangkat selama pratinjau.</small>
  </section>
  <form class="advOptions">
   <div class="advLine"><b>Pengaturan</b><button type="reset">${icon('RotateCcw')} Reset</button></div>
   ${extra}
   ${select('advChoice',p.label,p.choices)}
   <label>${p.level} <output id="advAmount" for="advRange"></output><input id="advRange" type="range" min="0" max="100" value="60"></label>
   ${select('advFormat','Format target',formats)}
   <label>Instruksi tambahan <small>Opsional</small><textarea id="advNotes" maxlength="500" rows="2" placeholder="${p.hint}"></textarea></label>
   <div class="advTarget"><small>Target keluaran</small><b id="advSize"></b></div>
   <button class="action green" type="submit">${icon('Copy')} Salin instruksi manual</button>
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
   <div class="advPending">${icon('Clock3')}<span>Pratinjau pengaturan. Gambar belum diproses dan kredit MintTuck tidak dipotong.</span></div>
  </form>
 </div>`
 const form=$('form'),image=$('#advPhoto'),file=$('#advFile'),error=$('#advError'),msg=$('#advFeedback')
 let current='',job=0,closed=false,pending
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
  const format=$('#advFormat').value
  $('#advSize').textContent=/SVG|PDF/.test(format)?format:x&&y?x+' × '+y+' px · '+format:'—'
  $('button[type=submit]').disabled=!w||!x||!y
  if(generate)generate.disabled=$('button[type=submit]').disabled
 }
 const refresh=()=>{error.textContent='';update()}
 image.onload=refresh
 image.onerror=()=>{update();error.textContent='Gambar gagal dibuka. Pilih gambar lain.'}
 function use(url){
  if(current)URL.revokeObjectURL(current)
  current=url
  image.alt=url?'Gambar pilihanmu':'Contoh untuk '+p.name
  image.src=url||p.src
  $('#advSource').textContent=url?'Gambar pilihanmu':'Gambar contoh'
  $('#advClear').hidden=!url
  $('.advPick b').textContent=url?'Ganti gambar':'Pilih gambar'
  refresh()
 }
 async function pick(f){
  if(!f)return
  const id=++job
  if(!/^image\/(jpeg|png|webp)$/.test(f.type)||!f.size||f.size>20e6){
   error.textContent='Pilih JPG, PNG, atau WebP hingga 20 MB.';return
  }
  const url=URL.createObjectURL(f)
  try{
   const candidate=new Image()
   candidate.src=url
   await candidate.decode()
   if(id!==job||closed)return
   if(candidate.naturalWidth*candidate.naturalHeight>50000000)throw Error()
   use(url)
  }catch{
   if(id===job&&!closed)error.textContent='Gambar tidak terbaca atau melebihi 50 megapiksel.'
  }finally{if(current!==url)URL.revokeObjectURL(url)}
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
 form.onsubmit=e=>{e.preventDefault();copy(brief(),msg)}
 if(generate){
  const conversation=crypto.randomUUID()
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
    status.textContent='Teks instruksi siap disalin. Gambar belum diproses.'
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
 return ()=>{closed=true;job++;pending?.abort();if(current)URL.revokeObjectURL(current)}
}
