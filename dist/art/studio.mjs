import {svg,vectorFile,icons,png} from './export.mjs'
const formats={'vektor-svg':'svg','vektor-pdf':'pdf','eps-dxf':'eps'}
const settings={
 'editor-psd':['.psd','PSD · RGB 8-bit','Edit salinan layer piksel. Grup diratakan. Teks, efek, mask, smart object dan mode campur tertentu bisa berubah atau hilang. Simpan berkas asli.'],
 'preview-desain':['.ai,.eps,.pdf,.raw,.dng,.arw,.cr2,.cr3,.nef,.orf,.raf,.rw2,.pef,.srw','AI · EPS · RAW','Buka AI kompatibel PDF, EPS PostScript, atau RAW kamera yang didukung LibRaw. Font dan warna cetak bisa berbeda.'],
 favicon:['image/png','PNG','Satu ICO dengan enam resolusi. Paket ZIP juga berisi sembilan PNG dan web manifest.'],
 restorasi:[null,null,'Kurangi noise dan pulihkan detail. Goresan besar atau bagian hilang bisa tetap terlihat. Pilih sisi input kecil untuk uji cepat.'],
 pewarnaan:[null,null,'Warna merupakan prediksi AI. Pencahayaan asli dipertahankan pada sisi hingga 2.048 px.'],
 'image-to-prompt':[null,null,'Buat prompt bahasa Inggris berdasarkan isi gambar. Periksa kembali detail yang diprediksi.']
}
const option=(key,name,values)=>`<label>${name}<select name="${key}">${values.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>`
const number=(key,name,min,max,value)=>`<label>${name}<input type="number" name="${key}" min="${min}" max="${max}" value="${value}" required></label>`
const strength=`<label>Intensitas <output>100%</output><input type="range" name="strength" value="100" min="10" max="100"></label>`
function controls(path){
 if(formats[path])return `<div class="artLine">${number('colors','Warna',2,32,6)}${number('mm','Lebar (mm)',1,3000,100)}</div>`+
 option('mode','Gaya garis',[['spline','Kurva halus'],['polygon','Sudut tegas'],['pixel','Piksel']])+
 option('side','Sisi terpanjang',[[960,'960 px'],[480,'480 px'],[1600,'1.600 px']])+
 option('speckle','Saring bintik',[[2,'Ringan'],[0,'Semua detail'],[5,'Sedang'],[10,'Kuat']])+
 '<label class="artCheck"><input type="checkbox" name="white"> Hapus putih dan hampir putih</label>'
 if(path==='favicon')return option('pad','Ruang tepi',[[0,'Tanpa tepi'],[8,'8%'],[16,'16%']])
 if(path==='restorasi')return option('engine','Model restorasi',[['general','General x4v3 · ringan'],['restore','x4plus · detail tinggi']])+option('scale','Perbesaran',[[2,'2×'],[4,'4×']])+option('side','Sisi input maksimum',[[208,'208 px · uji'],[416,'416 px'],[832,'832 px · lama']])+strength
 if(path==='pewarnaan')return strength
 if(path==='image-to-prompt')return option('detail','Deskripsi',[[1,'Terperinci'],[0,'Ringkas']])+option('style','Gaya hasil',[['','Sesuai gambar'],['editorial photography, natural light, fine texture','Foto editorial'],['screen print, solid spot colors, clean outlines, no gradients','Sablon'],['flat vector illustration, crisp edges, clean shapes','Ilustrasi vektor'],['cinematic still, atmospheric lighting, dramatic contrast','Sinematik']])
 return ''
}
function canvas(w,h){
 if(w*h>24000000||!w||!h||Math.max(w,h)>10000)throw Error('Dimensi terlalu besar untuk pratinjau.')
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c
}
async function decode(file,limit){
 const img=await createImageBitmap(file)
 try{
  const s=Math.min(1,limit/Math.max(img.width,img.height))
  const c=canvas(Math.max(1,Math.round(img.width*s)),Math.max(1,Math.round(img.height*s)))
  const ctx=c.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(img,0,0,c.width,c.height)
  return c
 }finally{img.close()}
}
export function mount(root,p){
 const {path,model}=p,vector=formats[path],auto=['editor-psd','preview-desain'].includes(path)
 const [accept,types,help]=settings[path]||[null,null,'Cocok untuk logo dan ilustrasi warna solid. DXF berisi kontur tertutup per warna. Periksa garis berimpit sebelum memotong.']
 const run=model?'Proses AI':vector?'Buat vektor':auto?'Buka berkas':'Buat favicon'
 root.innerHTML=`<div class="artLayout">
 <section class="artView">
 <div class="artBar"><strong>Pratinjau</strong><button hidden id="artCompare">Lihat asli</button></div>
 <div class="artStage"></div><div id="artResult"></div><div class="artExports"></div></section>
 <section class="artSettings"><label class="artPick">${icon('Upload')}<span><b>Pilih berkas</b><small>${types||'PNG · JPG'} · maks. ${auto?60:20} MB</small></span>
 <input id="artFile" type="file" accept="${accept||'image/png,image/jpeg'}"></label>
 <small>${help}</small>
 <div class="artModel" hidden></div>
 <fieldset>${controls(path)}</fieldset>
 <button class="artPrimary" id="artRun" disabled>${run}</button>
 <button id="artStop" hidden>Batalkan</button><progress max="1" hidden></progress>
 <small id="artStatus" role="status"></small>
 <small class="artPrivacy">${icon('Lock')} File diproses di perangkatmu.</small>
 <a href="/docs/generated/art-licenses.txt" target="_blank" rel="noopener">Lisensi dan sumber</a></section></div>`
 const $=s=>root.querySelector(s),fileInput=$('#artFile'),tools=$('fieldset'),start=$('#artRun'),stop=$('#artStop'),status=$('#artStatus'),bar=$('progress'),stageBox=$('.artStage'),result=$('#artResult'),buttons=$('.artExports'),compare=$('#artCompare')
 let originalPreview,file,serial=0,release=()=>{},urls=[],busy=false
 const control=k=>tools.querySelector('[name="'+k+'"]')
 const val=k=>control(k)?.value
 const stage=node=>stageBox.replaceChildren(node)
 function empty(){const b=document.createElement('button');b.innerHTML=icon(p.ic)+'<b>'+(types||'PNG · JPG')+'</b><small>Pilih atau jatuhkan berkas di sini</small>';b.onclick=()=>fileInput.click();stage(b)}
 function clear(){
  urls.forEach(u=>URL.revokeObjectURL(u));urls=[]
  buttons.replaceChildren();result.replaceChildren();compare.hidden=true;compare.onclick=null
 }
 function reset(){
  serial++;release();release=()=>{}
  loading(false);status.textContent='';status.className=''
 }
 function loading(active){
  busy=active;stop.hidden=bar.hidden=!active;start.hidden=active||auto&&!!file
  start.disabled=!file||active;tools.disabled=active;fileInput.disabled=active
  bar.removeAttribute('value')
 }
 function fail(msg){status.textContent=msg;status.className='artError';start.hidden=false}
 async function modelInfo(){
  if(!model)return
  const state=await MintModels.info(),selected=val('engine')||model,size=state.needed(selected),box=$('.artModel')
  box.hidden=false
  box.textContent=MintModels.names[selected]+' · '+(size?'Unduh '+MintModels.mb(size)+' saat diproses.':'Siap di perangkat.')+' Pemrosesan CPU bisa memakan beberapa menit.'
 }
 function addButton(label,fn){
  const b=document.createElement('button')
  b.textContent=label
  b.onclick=async()=>{b.disabled=true;try{await fn(b)}catch(e){fail(e.message)}finally{b.disabled=false}}
  buttons.append(b);return b
 }
 function action(label,ext,make){
  const b=addButton(label,async()=>{
   const blob=await make()
   if(!b.isConnected)return
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob)
   a.download=file.name.replace(/\.[^.]+$/,'')+'-minttuck.'+ext
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  })
  b.dataset.ext=ext
 }
 function swap(source,node){
  let original=false
  compare.hidden=false;compare.textContent='Lihat asli'
  compare.onclick=()=>{original=!original;stage(original?source:node);compare.textContent=original?'Lihat hasil':'Lihat asli'}
 }
 function worker(script,data,transfer=[],limit=0){
  return new Promise((ok,bad)=>{
   const w=new Worker('/art/'+script,{type:script.endsWith('mjs')?'module':'classic'})
   let timer
   const done=(msg,value)=>{w.terminate();clearTimeout(timer);release=()=>{};if(msg)bad(Error(msg));else ok(value)}
   release=()=>done('Dibatalkan')
   if(limit)timer=setTimeout(()=>done('Waktu proses habis. Coba berkas lebih kecil.'),limit)
   w.onerror=e=>done(e.message||'Modul gagal dimuat. Coba buka ulang.')
   w.onmessage=({data:d})=>{
    if(d.label){status.textContent=d.label;bar.value=d.value}
    else done(d.error,d)
   }
   w.postMessage(data,transfer)
  })
 }
 const alive=id=>id===serial&&root.isConnected
 async function process(){
  if(!file||busy)return
  for(const input of tools.querySelectorAll('input'))if(!input.reportValidity())return
  reset();clear();loading(true);status.textContent='Membaca berkas…'
  const id=serial
  const ui={canvas,decode,worker:(...args)=>{if(!alive(id))throw Error('Dibatalkan');return worker(...args)},stage,clear,tools,action,fail,alive:()=>alive(id),release:fn=>{if(alive(id))release=fn;else fn()}}
  try{
   if(path==='editor-psd'){
    const {layers}=await import('./layers.mjs')
    if(!alive(id))return
    const note=await layers(file,ui)
    if(alive(id))status.textContent=note
    return
   }
   if(path==='preview-desain'){
    const {preview}=await import('./preview.mjs')
    if(!alive(id))return
    const {out,note,pages}=await preview(file,ui,+val('page')||1)
    if(!alive(id))return
    stage(out)
    if(pages>1&&!control('page'))tools.innerHTML=number('page','Halaman (1–'+pages+')',1,pages,1)
    action('Unduh PNG','png',()=>png(out))
    status.textContent=note+' · '+out.width+' × '+out.height+' px'
    return
   }
   const source=await decode(file,+val('side')||(model==='florence'?1024:2048))
   if(!alive(id))return
   stage(source);originalPreview=source
   const {width:w,height:h}=source
   if(path==='favicon'){
    const pack=await icons(source,+val('pad')/100)
    if(!alive(id))return
    const tray=document.createElement('div');tray.className='artIcons'
    for(const size of [128,64,32,16]){
     const img=new Image()
     img.width=img.height=size;img.alt=size+' px'
     img.src=URL.createObjectURL(pack.pics.get(size));urls.push(img.src);tray.append(img)
    }
    stage(tray)
    action('Unduh ICO','ico',()=>pack.ico)
    action('Paket ZIP','zip',pack.zip)
    status.textContent='ICO · 16, 32, 48, 64, 128 dan 256 px'
    return
   }
   const src=source.getContext('2d').getImageData(0,0,w,h)
   if(vector){
    status.textContent='Melacak kontur…'
    const mm=+val('mm')
    const v=await worker('vector.mjs',{src,colors:+val('colors'),mode:val('mode'),speckle:+val('speckle'),white:control('white').checked},[src.data.buffer],90000)
    if(!alive(id))return
    const img=new Image()
    img.src=URL.createObjectURL(new Blob([svg(v,mm)],{type:'image/svg+xml'}));urls.push(img.src);img.alt='Hasil pelacakan vektor'
    stage(img);swap(source,img)
    for(const ext of new Set([vector,'svg','pdf','eps','dxf']))action('Unduh '+ext.toUpperCase(),ext,()=>vectorFile(v,mm,ext))
    status.textContent=mm+' × '+Number((mm*h/w).toFixed(2))+' mm · '+new Set(v.paths.map(a=>a.color)).size+' warna · '+v.paths.length+' path'
    return
   }
   const d=await worker('neural.js',{model:val('engine')||model,src,scale:+val('scale'),strength:+val('strength')/100,detail:val('detail')==='1'},[src.data.buffer])
   if(!alive(id))return
   modelInfo()
   if(d.text){
    const t=document.createElement('textarea')
    t.rows=6;t.setAttribute('aria-label','Prompt hasil')
    t.value=[d.text,w===h?'Square composition.':w>h?'Landscape composition.':'Portrait orientation.',val('style')].filter(Boolean).join(' ')
    result.append(t)
    addButton('Salin prompt',async b=>{await navigator.clipboard.writeText(t.value);b.textContent='Tersalin'})
    action('Unduh TXT','txt',()=>new Blob([t.value],{type:'text/plain'}))
    status.textContent='Prompt siap disunting.'
   }else{
    const out=canvas(d.image.width,d.image.height)
    out.getContext('2d').putImageData(d.image,0,0)
    stage(out);swap(source,out)
    action('Unduh PNG','png',()=>png(out))
    status.textContent=out.width+' × '+out.height+' px · PNG'
   }
  }catch(e){
   if(alive(id)){console.error(e);fail(e.name==='Error'?e.message:'Berkas tidak dapat dibaca. Periksa format dan ukuran.')}
  }finally{if(alive(id)){loading(false);if(status.className)start.hidden=false;else if(buttons.childElementCount)root.closest('dialog').scrollTop=0}}
 }
 async function pick(input){
  if(!input||busy)return
  reset();clear();originalPreview=null;file=null;start.disabled=true;empty()
  if(auto)tools.replaceChildren()
  $('.artPick b').textContent=input.name
  if(!input.size||input.size>(auto?60:20)*1e6)return fail('Berkas kosong atau melewati batas ukuran.')
  if(!auto&&!new RegExp(path==='favicon'?'\\.png$':'\\.(png|jpe?g)$','i').test(input.name))return fail('Pilih '+(types||'PNG atau JPG')+'.')
  file=input
  if(auto)return process()
  const id=serial
  try{
   const src=await decode(file,1024)
   if(alive(id)){originalPreview=src;stage(src);start.disabled=false;status.textContent='Siap diproses.'}
  }catch{if(alive(id)){file=null;start.disabled=true;fail('Gambar rusak atau format tidak didukung.')}}
 }
 tools.oninput=e=>{
  if(e.target.name==='strength')$('output').textContent=e.target.value+'%'
  if(!auto&&buttons.childElementCount){clear();if(originalPreview)stage(originalPreview);status.textContent='Pengaturan berubah. Proses ulang untuk memperbarui hasil.'}
 }
 tools.onchange=e=>{if(e.target.name==='engine')modelInfo();if(e.target.name==='page')process()}
 fileInput.onchange=()=>{pick(fileInput.files[0]);fileInput.value=''}
 root.ondragover=e=>e.preventDefault()
 root.ondrop=e=>{e.preventDefault();pick(e.dataTransfer.files[0])}
 start.onclick=process;stop.onclick=()=>{reset();fail('Proses dibatalkan.')}
 empty();modelInfo()
 return ()=>{reset();clear()}
}
