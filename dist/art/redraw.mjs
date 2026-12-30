import {rectangle,suggest,warp} from './align.mjs'
import {png,vectorFile} from './export.mjs'

// count, background, threshold, contrast, saturation, smoothing, speckle, tone
const presets={
 'Logo Racing':[5,'dark',173,75,160,1,2,'vivid'],
 'Sablon DTF':[6,'auto',132,55,140,1,2,'natural'],
 'Jersey Printing':[10,'auto',128,34,135,1,1,'natural'],
 'Cutting Sticker':[3,'auto',135,80,110,2,4,'natural'],
 'Black & White':[2,'auto',145,90,0,1,2,'mono'],
 'Logo Recovery':[6,'auto',136,44,125,1,2,'natural'],
 'Embroidery':[4,'auto',130,60,110,3,6,'natural']
}
const select=(name,title,list)=>`<label>${title}<select name="${name}">${Object.entries(list).map(([key,v])=>`<option value="${key}">${v}</option>`).join('')}</select></label>`
const range=(name,title,min,max,v)=>`<label>${title} <output>${v}</output><input type="range" name="${name}" min="${min}" max="${max}" value="${v}"></label>`
const check=(name,title)=>`<label class="artCheck"><input type="checkbox" name="${name}" checked>${title}</label>`
const numbers=(name,title,min,max,value)=>`<label>${title}<input type="number" name="${name}" min="${min}" max="${max}" value="${value}" required></label>`
function canvas(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c
}
function draw(img){
 const c=canvas(img.width,img.height)
 c.getContext('2d').putImageData(img,0,0)
 return c
}
const clamp=x=>Math.min(1,Math.max(0,x))
export function mount(root){
 root.innerHTML=`<div class="artLayout redraw">
 <section class="artView">
 <div class="artBar"><strong id="rdTitle">01 &nbsp; Area logo</strong><button id="rdBack" hidden>Atur ulang area</button></div>
 <div class="rdBoard">
 <button id="rdEmpty">${icon('ScanLine')}<b>Pilih foto sablon atau logo</b><small>PNG, JPG atau WebP · Maks. 20 MB</small></button>
 <div id="rdPins" hidden><canvas></canvas><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path fill-rule="evenodd"/></svg></div>
 <div id="rdCompare" hidden><canvas></canvas><canvas></canvas><i></i><input aria-label="Bandingkan foto asli dengan hasil" type="range" min="0" max="100" value="0"><span>Asli</span><span>Hasil</span></div>
 </div>
 <div id="rdAlign" hidden>
 <div class="artLine"><button id="rdSmart">${icon('ScanLine')} Deteksi area</button><button id="rdAll">Foto penuh</button></div>
 <small>Geser keempat titik mengelilingi logo. Sejajarkan sisi atas dan bawah dengan garis yang ingin diluruskan. Sisakan sedikit kain di tepi.</small>
 </div>
 <div id="rdResult" hidden>
 <small>Geser pembatas untuk membandingkan. Pilih warna untuk mengganti tinta. Matikan centang untuk menyembunyikan warna.</small>
 <div class="artBar"><strong>02 &nbsp; Warna cetak</strong><button id="rdReset">Pulihkan warna</button></div>
 <div id="rdPalette"></div>
 <label class="artCheck"><input id="rdBrush" type="checkbox"> Kuas koreksi &amp; penghapus</label>
 <div id="rdPaint" hidden><div class="artLine"><select id="rdInk" aria-label="Tinta kuas"></select><button id="rdUndo">Urungkan</button></div>
 ${range('radius','Diameter kuas (px)',1,40,7)}
 <small>Usap area logo yang perlu diperbaiki. Memproses ulang akan menghapus koreksi manual.</small></div>
 <div class="artLine">${numbers('mm','Lebar cetak (mm)',1,3000,100)}<strong id="rdSize"></strong></div>
 <div class="artExports">${['svg','pdf','png','eps','dxf'].map(k=>`<button data-ext="${k}">${k.toUpperCase()}</button>`).join('')}</div>
 <small>PDF, EPS dan SVG menggunakan kurva. Periksa garis yang berimpit di DXF sebelum cutting.</small>
 </div>
 <div class="rdInfo"><progress hidden max="1"></progress><small role="status" id="rdStatus"></small><button hidden id="rdStop">Batalkan</button></div>
 </section>
 <section class="artSettings">
 <label class="artPick">${icon('Upload')}<span><b>Pilih berkas</b><small>Jatuhkan foto di sini</small></span><input id="artFile" type="file" accept="image/png,image/jpeg,image/webp"></label>
 <fieldset>
 ${select('preset','Preset',Object.fromEntries(Object.keys(presets).map(n=>[n,n])))}
 ${select('model','Peningkatan detail',{none:'Cepat · tanpa model',general:'Real-ESRGAN General',anime:'Anime 6B · ilustrasi',restore:'x4plus · detail tinggi'})}
 <small id="rdDownload"></small>
 ${select('bg','Hapus latar',{dark:'Kain gelap',light:'Kain terang',auto:'Deteksi dari tepi',keep:'Pertahankan'})}
 <div class="artLine">${numbers('colors','Warna',2,32,5)}${select('limit','Sisi input',{208:'208 px',416:'416 px',624:'624 px',832:'832 px',1248:'1.248 px'})}</div>
 <details><summary>${icon('SlidersHorizontal')} Koreksi &amp; kontur</summary>
 ${select('tone','Karakter warna',{vivid:'Tinta cerah',natural:'Warna sumber',mono:'Hitam putih'})}
 ${range('tolerance','Toleransi latar',0,125,63)}
 ${range('cutoff','Ambang gelap',45,220,155)}
 ${range('contrast','Kontras',0,100,75)}
 ${range('saturation','Saturasi (%)',0,200,160)}
 ${range('smooth','Perhalus tepi',0,4,1)}
 ${range('speckle','Saring bintik vektor',0,10,2)}
 ${check('shadow','Ratakan cahaya kain')}
 ${check('repair','Tutup celah kecil')}
 ${select('mode','Jenis garis',{spline:'Kurva halus',polygon:'Sudut tegas',pixel:'Piksel'})}
 </details>
 <button class="artPrimary" id="rdProcess" disabled>Proses logo ${icon('ArrowRight')}</button>
 </fieldset>
 <small class="artPrivacy">${icon('Lock')} Foto tetap di perangkatmu.</small>
 <small>Periksa huruf kecil, garis tipis, dan warna sebelum mencetak. Detail yang hilang bisa berubah.</small>
 <a href="/docs/generated/art-licenses.txt" target="_blank" rel="noopener">Lisensi dan sumber</a>
 </section></div>`
 const $=q=>root.querySelector(q),field=k=>$('[name="'+k+'"]'),value=k=>field(k).value
 const pins=$('#rdPins'),input=$('#artFile'),status=$('#rdStatus'),go=$('#rdProcess'),stop=$('#rdStop'),bar=$('progress'),result=$('#rdResult'),compare=$('#rdCompare'),align=$('#rdAlign')
 const [before,after]=compare.querySelectorAll('canvas')
 let original,points,auto,worker,abort,serial=0,busy=false,base,enhanced,inks,paint,visible,cacheKey,view,trace
 function tell(msg,error=false){status.textContent=msg;status.className=error?'artError':''}
 function edit(){
  result.hidden=compare.hidden=$('#rdBack').hidden=true
  pins.hidden=align.hidden=!original
  $('#rdEmpty').hidden=!!original
  $('#rdTitle').textContent='01  Area logo'
  go.textContent='Proses logo'
 }
 function discard(){base=enhanced=inks=trace=cacheKey=null;history=[];drag=null}
 function loading(on){
  busy=on
  bar.hidden=stop.hidden=!on
  bar.removeAttribute('value')
  $('fieldset').disabled=input.disabled=on
  go.disabled=!original||on
  for(const b of root.querySelectorAll('.artView button,.artView input,.artView select'))if(b!==stop)b.disabled=on
  if(!on)undo.disabled=!history.length
  if(on&&matchMedia('(max-width:720px)').matches)status.closest('.rdInfo').scrollIntoView({block:'center'})
 }
 function cancel(){
  serial++
  abort?.();abort=null
  loading(false)
 }
 function run(script,payload){
  return new Promise((ok,bad)=>{
   const job=worker=new Worker('/art/'+script,{type:script.endsWith('mjs')?'module':'classic'})
   const finish=(error,v)=>{
    job.terminate()
    if(worker===job)abort=worker=null
    error?bad(Error(error)):ok(v)
   }
   abort=()=>finish('Proses dibatalkan.')
   job.onerror=e=>finish(e.message||'Modul gagal dimuat. Coba kurangi ukuran input.')
   job.onmessage=({data})=>{
    if(data.label){tell(data.label);bar.value=data.value}
    else finish(data.error,data)
   }
   job.postMessage(payload)
  })
 }
 const handles=Array.from({length:4},(_,i)=>{
  const b=document.createElement('button')
  b.textContent=i+1
  b.setAttribute('aria-label','Titik '+['kiri atas','kanan atas','kanan bawah','kiri bawah'][i])
  b.onpointerdown=e=>{if(!busy)b.setPointerCapture(e.pointerId)}
  b.onpointermove=e=>{
   if(!b.hasPointerCapture(e.pointerId)||busy)return
   const r=pins.getBoundingClientRect()
   points[i]=[clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)]
   position()
  }
  b.onkeydown=e=>{
   const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
   if(!delta)return
   e.preventDefault()
   points[i]=points[i].map((x,n)=>clamp(x+delta[n]*(e.shiftKey?.03:.003)))
   position()
  }
  pins.append(b);return b
 })
 function position(){
  pins.querySelector('path').setAttribute('d','M0 0H100V100H0Z M'+points.map(([x,y])=>[x*100,y*100].join(' ')).join('L')+'Z')
  points.forEach(([x,y],i)=>{handles[i].style.left=x*100+'%';handles[i].style.top=y*100+'%'})
 }
 async function pick(f){
  if(!f||busy)return
  const id=++serial
  try{
   if(!f.size||f.size>20e6||!/\.(png|jpe?g|webp)$/i.test(f.name))throw Error('Gunakan JPG, PNG atau WebP hingga 20 MB.')
   const image=await createImageBitmap(f)
   try{
    if(id!==serial)return
    const scale=Math.min(1,2400/Math.max(image.width,image.height))
    const w=Math.round(image.width*scale),h=Math.round(image.height*scale)
    if(Math.min(w,h)<16)throw Error('Foto terlalu kecil.')
    const c=pins.querySelector('canvas'),x=c.getContext('2d')
    c.width=w;c.height=h;x.drawImage(image,0,0,w,h)
    original=x.getImageData(0,0,w,h)
    const s=Math.min(1,280/Math.max(w,h)),small=canvas(Math.round(w*s),Math.round(h*s))
    const g=small.getContext('2d')
    g.drawImage(c,0,0,small.width,small.height)
    auto=suggest(g.getImageData(0,0,small.width,small.height))
    points=structuredClone(auto)
    $('.artPick b').textContent=f.name
    discard();edit();position();loading(false);tell('Periksa posisi titik sebelum memproses.')
   }finally{image.close()}
  }catch(e){tell(e.name==='Error'?e.message:'Gambar tidak bisa dibaca.',true)}
 }
 input.onchange=()=>{pick(input.files[0]);input.value=''}
 $('#rdEmpty').onclick=()=>input.click()
 root.ondragover=e=>e.preventDefault()
 root.ondrop=e=>{e.preventDefault();pick(e.dataTransfer.files[0])}
 $('#rdAll').onclick=()=>{points=rectangle();position()}
 $('#rdSmart').onclick=()=>{points=structuredClone(auto);position()}
 $('#rdBack').onclick=()=>{edit();tell('Geser titik untuk mengubah perspektif.')}
 stop.onclick=()=>{cancel();tell('Proses dibatalkan.')}
 function settings(){
  const s={}
  for(const el of $('fieldset').querySelectorAll('[name]')){
   s[el.name]=el.type==='checkbox'?el.checked:['number','range'].includes(el.type)?Number(el.value):el.value
  }
  s.vivid=s.tone==='vivid';s.mono=s.tone==='mono'
  return s
 }
 async function modelInfo(){
  const model=value('model'),note=$('#rdDownload')
  const cap=model==='none'?1248:model==='restore'?416:model==='anime'?624:832
  for(const opt of field('limit').options)opt.disabled=Number(opt.value)>cap
  if(+value('limit')>cap)field('limit').value=cap
  if(model==='none'){note.textContent='Pemisahan warna langsung di browser.';return}
  const state=await MintModels.info()
  if(model!==value('model'))return
  const size=state.needed(model)
  note.textContent=(size?'Unduh '+MintModels.mb(size)+' saat diproses.':'Model siap di perangkat.')+' Pemrosesan bisa memakan beberapa menit.'
 }
 function update(){
  for(const r of root.querySelectorAll('input[type=range][name]'))r.previousElementSibling.textContent=r.value
  for(const k of ['contrast','saturation'])field(k).parentNode.hidden=value('tone')==='vivid'
  field('tolerance').parentNode.hidden=value('bg')==='keep'
  if(value('tone')==='mono')field('colors').value=2
  field('colors').readOnly=value('tone')==='mono'
 }
 function preset(){
  const v=presets[value('preset')]
  ;['colors','bg','cutoff','contrast','saturation','smooth','speckle','tone'].forEach((k,i)=>field(k).value=v[i])
  field('mode').value=value('preset')==='Cutting Sticker'?'polygon':'spline'
  field('tolerance').value=value('bg')==='dark'?63:38
  update()
 }
 $('fieldset').oninput=e=>{
  if(e.target.name==='preset')preset()
  if(e.target.name==='model')modelInfo()
  update()
  if(!result.hidden){edit();tell('Pengaturan berubah. Proses lagi untuk memperbarui hasil.')}
 }
 field('model').value='anime';field('limit').value='416'
 preset();modelInfo()
 function size(){
  const mm=+value('mm')
  $('#rdSize').textContent=field('mm').checkValidity()?mm+' × '+Number((mm*inks.h/inks.w).toFixed(1))+' mm':''
 }
 field('mm').oninput=size
 function repaint(){
  const {w,h,labels}=inks
  const colors=paint.map(c=>parseInt(c.slice(1),16))
  const out=new ImageData(w,h)
  for(let i=0;i<labels.length;i++){
   const k=labels[i]
   if(!visible[k])continue
   const color=colors[k]
   out.data[4*i]=color>>16;out.data[4*i+1]=color>>8&255
   out.data[4*i+2]=color&255;out.data[4*i+3]=255
  }
  after.getContext('2d').putImageData(out,0,0)
  trace=null
 }
 function palette(){
  paint=inks.colors.slice();visible=paint.map(()=>true)
  $('#rdPalette').replaceChildren(...paint.map((c,i)=>{
   const wrap=document.createElement('label'),eye=document.createElement('input'),color=document.createElement('input')
   eye.type='checkbox';eye.checked=true;eye.setAttribute('aria-label','Tampilkan warna '+(i+1))
   color.type='color';color.value=c;color.setAttribute('aria-label','Ganti warna '+(i+1))
   eye.onchange=()=>{visible[i]=eye.checked;repaint()}
   color.oninput=()=>{paint[i]=color.value;repaint();if(+ink.value===i)refreshBrush()}
   wrap.append(eye,color);return wrap
  }))
  repaint()
 }
 $('#rdReset').onclick=()=>{palette();refreshBrush()}
 field('radius').oninput=e=>e.target.previousElementSibling.textContent=e.target.value
 const slider=compare.querySelector('input')
 slider.oninput=()=>compare.style.setProperty('--split',slider.value+'%')
 let history=[],drag=null
 const brush=$('#rdBrush'),ink=$('#rdInk'),undo=$('#rdUndo')
 function toggleBrush(){
  const active=brush.checked
  $('#rdPaint').hidden=!active
  slider.hidden=active
  compare.classList.toggle('painting',active)
  if(active){slider.value=0;slider.oninput();compare.scrollIntoView({block:'center'})}
  drag=null
 }
 brush.onchange=toggleBrush
 function resetBrush(){
  history=[];brush.checked=false;toggleBrush()
  ink.replaceChildren(...inks.colors.map((_,i)=>new Option('Tinta '+(i+1),i)),new Option('Penghapus',255))
  ink.value=0;undo.disabled=true
 }
 undo.onclick=()=>{
  if(history.length)inks.labels=history.pop()
  undo.disabled=history.length===0;repaint()
 }
 const refreshBrush=()=>{
  ink.style.borderLeft='14px solid '+(paint[+ink.value]||'#ddd')
  if(+ink.value!==255&&!visible[+ink.value]){
   const eye=$('#rdPalette').children[+ink.value].querySelector('input')
   eye.checked=true;eye.onchange()
  }
 }
 ink.onchange=refreshBrush
 function stroke(e){
  if(!drag||busy||!brush.checked||e.pointerId!==drag.id)return
  const {w,h,labels}=inks,r=after.getBoundingClientRect()
  const x=(e.clientX-r.left)*w/r.width,y=(e.clientY-r.top)*h/r.height
  const steps=Math.max(1,Math.ceil(Math.hypot(x-(drag.x??x),y-(drag.y??y))))
  const radius=+field('radius').value/2,c=+ink.value
  for(let t=1;t<=steps;t++){
   const u=Math.floor(x+((drag.x??x)-x)*(1-t/steps)),v=Math.floor(y+((drag.y??y)-y)*(1-t/steps))
   for(let j=Math.max(0,Math.ceil(v-radius));j<=Math.min(h-1,v+radius);j++){
    const reach=Math.floor(Math.sqrt(radius**2-(j-v)**2))
    const lo=Math.max(0,u-reach),hi=Math.min(w-1,u+reach)
    if(hi>=lo)labels.fill(c,j*w+lo,j*w+hi+1)
   }
  }
  drag.x=x;drag.y=y
  if(!drag.queued){
   drag.queued=true
   requestAnimationFrame(()=>{if(drag)drag.queued=false;if(inks&&root.isConnected)repaint()})
  }
 }
 after.onpointerdown=e=>{
  if(busy||!brush.checked||drag)return
  refreshBrush()
  history.push(inks.labels.slice())
  if(history.length>12)history.shift()
  undo.disabled=false
  after.setPointerCapture(e.pointerId)
  drag={id:e.pointerId}
  stroke(e)
 }
 after.onpointermove=stroke
 after.onlostpointercapture=()=>{drag=null;if(inks)repaint()}


 function show(){
  const {w,h}=inks
  before.width=after.width=w;before.height=after.height=h
  before.getContext('2d').drawImage(draw(base),0,0,w,h)
  slider.value=0;slider.oninput()
  result.hidden=compare.hidden=$('#rdBack').hidden=false
  pins.hidden=align.hidden=true
  $('#rdTitle').textContent='Pratinjau logo'
  go.textContent='Proses ulang'
  palette();size();resetBrush();refreshBrush()
  tell(w+' × '+h+' px · '+inks.colors.length+' warna · Periksa huruf sebelum ekspor.')
  root.closest('dialog').scrollTop=0
 }
 go.onclick=async()=>{
  if(!original||busy||!field('colors').reportValidity())return
  const s=settings(),id=++serial
  loading(true);tell('Meluruskan perspektif…')
  try{
   const key=JSON.stringify([points,s.model,s.limit])
   if(cacheKey!==key){
    const crop=warp(original,points,Number(s.limit))
    let next=crop
    if(s.model!=='none'){
     next=(await run('neural.js?v=redraw1',{model:s.model,scale:2,strength:.82,src:crop})).image
     if(id!==serial)return
     for(let i=3;i<next.data.length;i+=4){
      const px=i>>2
      next.data[i]=crop.data[4*(Math.floor(px/next.width/2)*crop.width+Math.floor(px%next.width/2))+3]
     }
     modelInfo()
    }
    base=crop;enhanced=next;cacheKey=key
   }
   tell('Memisahkan warna dan memperbaiki tepi…')
   const next=await run('inks.mjs',{src:enhanced,settings:s})
   if(id===serial){inks=next;show()}
  }catch(e){if(id===serial)tell(e.message+(e.message.includes('model gagal')?' Pilih Cepat untuk memproses tanpa unduhan.':''),true)}
  finally{if(id===serial)loading(false)}
 }
 for(const b of root.querySelectorAll('[data-ext]'))b.onclick=async()=>{
  if(busy||!field('mm').reportValidity())return
  const ext=b.dataset.ext,id=++serial
  loading(true)
  try{
   if(!inks.labels.some(k=>visible[k]))throw Error('Tampilkan setidaknya satu warna.')
   let blob
   if(ext==='png')blob=await png(after)
   else{
    tell('Melacak kontur per warna…')
    if(!trace){
     const src=after.getContext('2d').getImageData(0,0,after.width,after.height)
     const v=await run('vector.mjs',{src,colors:Math.max(paint.length,2),mode:value('mode'),speckle:+value('speckle')})
     if(id!==serial)return
     // Restore the selected RGB values after the tracer's internal quantization.
     const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
     const active=paint.filter((_,i)=>visible[i]).map(c=>[c,rgb(c)])
     for(const path of v.paths){
      const col=rgb(path.color)
      let best=Infinity
      for(const [hex,channels] of active){
       const d=channels.reduce((a,v,k)=>a+(v-col[k])**2,0)
       if(d<best){best=d;path.color=hex}
      }
     }
     trace=v
    }
    blob=await vectorFile(trace,+value('mm'),ext)
   }
   if(id!==serial)return
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob);a.download='MintTuck-ReDraw.'+ext;a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   tell(ext.toUpperCase()+' siap.'+(ext==='png'?'':' '+trace.paths.length+' path vektor.'))
  }catch(e){if(id===serial)tell(e.message,true)}
  finally{if(id===serial)loading(false)}
 }
 return ()=>{cancel();discard();original=null}
}
