const options=items=>items.map(value=>`<option>${value}</option>`).join('')
const errors={
 login:'Sesi habis. Masuk kembali dengan akun admin.',forbidden:'Generator masih khusus admin.',
 input:'Periksa deskripsi dan pilihan desain.',size:'Referensi terlalu besar. Coba gambar lebih kecil.',
 thumbnail:'Referensi tidak terbaca. Pilih JPG, PNG atau WebP lain.',configuration:'Koneksi OpenCode Go belum tersedia.',
 quota:'Batas permintaan tercapai. Tunggu sebelum mencoba lagi.',timeout:'Waktu proses habis. Coba DeepSeek mode cepat atau ganti model.',
 truncated:'Penyedia memotong hasil sebelum desain selesai. Coba model lain.',
 output:'Kode desain tidak lengkap atau tidak aman dibuka. Sederhanakan deskripsi atau buat ulang.',
 provider:'Model belum merespons. Coba lagi nanti.'
}
async function reference(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error()
 const image=await createImageBitmap(file)
 try{
  if(image.width*image.height>40000000)throw Error()
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  const scale=Math.min(1,768/Math.max(image.width,image.height))
  canvas.width=Math.max(1,Math.round(image.width*scale))
  canvas.height=Math.max(1,Math.round(image.height*scale))
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(image,0,0,canvas.width,canvas.height)
  for(const q of [.9,.76,.58]){
   const data=canvas.toDataURL('image/jpeg',q)
   if(data.length<=600000)return data
  }
  throw Error()
 }finally{image.close()}
}

export function mount(host,p,admin,hasAccount){
 const $=s=>host.querySelector(s),session=crypto.randomUUID()
 const jersey=p.path==='jersey-pattern'
 host.innerHTML=`<div class="advWorkspace gen">
 <section class="advSource">
  <div class="genLine"><b id="genCaption">Contoh gaya</b><button id="genRepeat" aria-pressed="false" hidden>Ulang 3 × 3</button></div>
  <div class="genStage"><img src="${p.src}" alt="Ilustrasi contoh" id="genArt"></div>
  <div id="genFiles" hidden><a id="genSvg" download="minttuck-${p.path}.svg">Unduh SVG</a><button id="genPng">PNG 2×</button></div>
  <small>${jersey?'Hasil berupa satu lembar motif tanpa mockup kaos. Periksa sambungan tepi lewat tampilan 3 × 3.':'Hasil merupakan interpretasi vektor. Periksa detail, font, dan ejaan sebelum cetak.'}</small>
 </section>
 <section class="advOptions">
  <fieldset id="genInputs">
   <label>Model OpenCode Go<select id="genModel"><option value="deepseek-v4.1-flash">DeepSeek V4.1 Flash · Nalar</option><option value="quick" selected>DeepSeek V4.1 Flash · Cepat</option><option value="gpt-6-luna">GPT-6 Luna</option></select></label>
   <div class="genLine"><label for="genPrompt">Deskripsi desain</label><button id="genExample">Isi contoh</button></div>
   <textarea id="genPrompt" rows="4" maxlength="5000" placeholder="${p.example}"></textarea>
   <small>Gunakan deskripsi, gambar referensi, atau keduanya.</small>
   <label class="advPick" id="genDrop">
    <img id="genThumb" alt="Referensi" hidden>
    <span><b id="genChoose">+ Tambah referensi</b><small>JPG, PNG, WebP · maks. 12 MB</small></span>
    <input type="file" id="genFile" accept="image/jpeg,image/png,image/webp">
   </label>
   <button id="genClear" hidden>Hapus referensi</button>
   <div class="genPair">
    <label>Gaya<select id="genStyle">${options(['Otomatis','Minimalis','Geometris','Racing','Retro','Streetwear','Organik'])}</select></label>
    <label>Rasio<select id="genRatio">${options(['1:1','4:5','3:2','16:9','3:1','9:16'])}</select></label>
    <label>Target warna<select id="genColors"><option value="0">Bebas</option>${options([2,3,4,5,6,8])}</select></label>
    <label>Latar<select id="genBg"><option>Transparan</option><option>Berwarna</option></select></label>
   </div>
  </fieldset>
  <div class="genNote"><b>Uji admin · OpenCode Go</b>
   <small>Saat dibuat, deskripsi, pengaturan, dan salinan referensi (JPEG hingga 768 px) dikirim ke model pilihan. Kuota OpenCode Go berlaku. Kredit MintTuck tidak dipotong.</small><small id="genPrivacy" hidden>Data yang dikirim ke GPT-6 Luna dapat disimpan hingga 30 hari. Hindari materi rahasia.</small></div>
  ${admin?'<button id="genRun" disabled>Buat desain</button><button id="genCancel" hidden>Batalkan</button>':'<small>Hanya admin yang bisa membuat desain selama uji coba.</small>'+(hasAccount?'':'<a href="#login" id="genLogin">Masuk sebagai admin</a>')}
  <div id="genStatus" role="status"></div>
 </section></div>`
 const prompt=$('#genPrompt'),run=$('#genRun'),art=$('#genArt'),thumb=$('#genThumb'),status=$('#genStatus'),repeat=$('#genRepeat')
 let image='',out='',version=0,loading=false,active=null
 $('#genRatio').value=p.ratio
 const model=$('#genModel')
 model.onchange=()=>{$('#genPrivacy').hidden=model.value!=='gpt-6-luna'}
 $('#genBg').selectedIndex=p.transparent?0:1
 function ready(){if(run)run.disabled=!!active||loading||!(prompt.value.trim()||image)}
 function clearResult(){
  if(out)URL.revokeObjectURL(out)
  out=''
  $('#genSvg').removeAttribute('href')
  $('#genFiles').hidden=repeat.hidden=true
  repeat.setAttribute('aria-pressed','false')
  repeat.textContent='Ulang 3 × 3'
  art.src=image||p.src
  art.alt=$('#genCaption').textContent=image?'Referensi':'Contoh gaya'
  status.textContent=''
  if(run)run.textContent='Buat desain'
  ready()
 }
 $('#genInputs').oninput=e=>{if(e.target!==model&&e.target.type!=='file')clearResult()}
 $('#genExample').onclick=()=>{prompt.value=p.example;clearResult();prompt.focus()}
 async function pick(file){
  if(active)return
  const ticket=++version
  image=''
  loading=!!file
  clearResult()
  $('#genClear').hidden=thumb.hidden=true
  thumb.removeAttribute('src')
  $('#genChoose').textContent=file?'Menyiapkan…':'+ Tambah referensi'
  if(!file)return
  try{
   const jpeg=await reference(file)
   if(ticket!==version)return
   thumb.src=image=jpeg
   thumb.hidden=$('#genClear').hidden=false
   $('#genChoose').textContent='Ganti referensi'
   clearResult()
  }catch{
   if(ticket!==version)return
   $('#genChoose').textContent='+ Tambah referensi'
   status.textContent='Gambar tidak terbaca. Gunakan JPG, PNG, atau WebP hingga 12 MB dan 40 MP.'
  }finally{if(ticket===version){loading=false;ready()}}
 }
 $('#genFile').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)pick(file)}
 $('#genClear').onclick=()=>pick(null)
 $('#genDrop').ondragover=e=>{e.preventDefault()}
 $('#genDrop').ondrop=e=>{e.preventDefault();pick(e.dataTransfer.files[0])}
 if($('#genLogin'))$('#genLogin').onclick=()=>host.closest('dialog').close()
 repeat.onclick=()=>{
  const multi=repeat.getAttribute('aria-pressed')==='false'
  repeat.setAttribute('aria-pressed',String(multi))
  repeat.textContent=multi?'Satu motif':'Ulang 3 × 3'
  if(!multi){art.src=out;return}
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),k=480/Math.max(art.naturalWidth,art.naturalHeight)
  const w=Math.round(art.naturalWidth*k),h=Math.round(art.naturalHeight*k)
  if(!w||!h)return
  canvas.width=w*3;canvas.height=h*3
  for(let i=0;i<9;i++)ctx.drawImage(art,i%3*w,Math.floor(i/3)*h,w,h)
  art.src=canvas.toDataURL()
 }
 $('#genPng').onclick=async()=>{
  const src=out,img=new Image()
  img.src=src
  try{
   await img.decode()
   if(src!==out)return
   const c=document.createElement('canvas')
   c.width=img.naturalWidth*2;c.height=img.naturalHeight*2
   c.getContext('2d').drawImage(img,0,0,c.width,c.height)
   c.toBlob(blob=>{
    if(src!==out)return
    if(!blob){status.textContent='PNG gagal dibuat. Unduh SVG.';return}
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob);a.download='minttuck-'+p.path+'.png';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   })
  }catch{status.textContent='PNG gagal dibuat. Unduh SVG.'}
 }
 if(run){
  $('#genCancel').onclick=()=>active?.abort()
  run.onclick=async()=>{
   if(run.disabled)return
   const controller=active=new AbortController(),timer=setTimeout(()=>controller.abort('timeout'),285000)
   $('#genInputs').disabled=true
   $('#genCancel').hidden=false
   run.textContent='Sedang menggambar…'
   const quick=model.value==='quick',started=performance.now()
   const tick=()=>{status.textContent=model.selectedOptions[0].textContent+' · '+Math.round((performance.now()-started)/1000)+' detik. Proses dapat memakan waktu beberapa menit.'}
   tick()
   const clock=setInterval(tick,1000)
   ready()
   let url=''
   try{
    const response=await fetch('/api/advance/design',{method:'POST',signal:controller.signal,
     headers:{'Content-Type':'application/json','X-Advance-Session':session},
     body:JSON.stringify({tool:p.path,...(quick?{model:'deepseek-v4.1-flash',quick:true}:{model:model.value}),prompt:prompt.value.trim(),...(image?{image}:{}),ratio:$('#genRatio').value,style:$('#genStyle').value,colors:Number($('#genColors').value),transparent:!$('#genBg').selectedIndex})})
    const data=await response.json().catch(()=>({}))
    if(!response.ok)throw Error(errors[data.error]||({401:errors.login,429:errors.quota}[response.status])||errors.provider)
    if(typeof data.svg!=='string'||!data.svg.startsWith('<svg '))throw Error(errors.output)
    url=URL.createObjectURL(new Blob([data.svg],{type:'image/svg+xml'}))
    const img=new Image()
    img.src=url
    await img.decode()
    controller.signal.throwIfAborted()
    clearResult()
    art.src=$('#genSvg').href=out=url
    url=''
    art.alt='Desain dari '+model.selectedOptions[0].textContent
    $('#genCaption').textContent=model.selectedOptions[0].textContent+' · SVG · '+img.naturalWidth+' × '+img.naturalHeight
    $('#genFiles').hidden=false
    repeat.hidden=!jersey
    $('.advSource').scrollIntoView({block:'nearest'})
   }catch(e){
    if(active){
     const problem=Object.values(errors).includes(e.message)?e.message:'Periksa koneksi dan coba lagi.'
     const cancelled=controller.signal.reason==='timeout'?errors.timeout:'Dibatalkan.'
     status.textContent=(controller.signal.aborted?cancelled:problem)+(out?' Hasil sebelumnya tetap tersedia.':'')
    }
   }finally{
    clearInterval(clock);clearTimeout(timer)
    if(url)URL.revokeObjectURL(url)
    if(active){
     active=null
     run.textContent=out?'Buat ulang':'Buat desain'
     $('#genInputs').disabled=false
     $('#genCancel').hidden=true
     ready()
    }
   }
  }
 }
 return ()=>{version++;active?.abort();active=null;if(out)URL.revokeObjectURL(out);out='';image=''}
}
