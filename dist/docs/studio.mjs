import '../ai/ocr-compat.mjs'
import {pageList,readPDF} from '../ai/batch-pdf.mjs'
import {write} from './write.mjs'
import {extract,raster} from './images.mjs'
import {editor} from './editor.mjs'
import {cropper} from './crop.mjs'

const size=n=>n>1e6?(n/1e6).toFixed(2)+' MB':Math.ceil(n/1000)+' KB'
const actions=['Ekspor gambar','Cari gambar','Terapkan crop','Simpan PDF','Simpan formulir','Konversi ke DOCX','Konversi ke PDF']
const notes=[
 'Setiap halaman menjadi satu gambar. Beberapa halaman dikemas menjadi ZIP.',
 'JPEG tanpa mask disalin jika memungkinkan. Gambar lain disimpan sebagai PNG pada resolusi tertanam. Vektor dan teks tidak ikut.',
 '',
 'Tambahan menyatu ke dalam halaman. Teks asli tetap utuh. Gunakan Enter untuk baris baru. Teks panjang diperkecil agar muat.',
 'Kolom tetap interaktif kecuali opsi statis dipilih. Periksa hasil di pembaca PDF. Formulir XFA tidak didukung.',
 'Teks asli dapat disunting di Word. Hasil pindai tanpa teks tetap berupa gambar. Untuk mengubahnya menjadi teks, gunakan OCR PDF dahulu.',
 'Periksa pratinjau PDF sebelum mengunduh. Font yang tidak tersedia diganti dengan Arimo atau Tinos.'
]
function layout(t){
 const word=t===127
 return `<div class="dc-intro"><b>PDF & surat · ${t}</b><span>${icon('Lock')} Lokal di browser</span></div>
 <div id="docLoad"><p></p>
 <label id="docDrop"><input type="file" id="docFile" accept="${word?'.doc,.docx':'.pdf,application/pdf'}">
 ${icon('Upload')}<b>Pilih dokumen ${word?'Word':'PDF'}</b><small>atau letakkan di sini · ${word?'DOC / DOCX':'PDF'} · maks. ${t>=126?20:50} MB</small></label>
 <small>File asli tidak berubah. Menutup alat akan menghapus sesi ini.</small></div>
 <div id="docReady" hidden>
 <div class="dc-row"><b id="docName"></b><button id="docChange">Ganti file</button></div>
 <div class="dc-grid">
 <div class="dc-view">
 <div class="dc-row" id="docNav">
 <button id="docPrev" aria-label="Halaman sebelumnya">‹</button><input aria-label="Halaman" type="number" id="docPage" min="1" value="1"><span id="docCount"></span><button id="docNext" aria-label="Halaman berikutnya">›</button>
 <select id="docZoom" aria-label="Perbesaran"><option value="1">Pas</option><option value="1.5">150%</option><option value="2">200%</option><option value="3">300%</option></select>
 </div>
 <div id="docBar"></div>
 <div id="docScroll"><div id="docPaper"><canvas id="docCanvas"></canvas><svg xmlns="http://www.w3.org/2000/svg" id="docLayer" preserveAspectRatio="none" aria-label="Area kerja halaman"></svg></div></div>
 </div>
 <div class="dc-stack" id="docSettings">
 ${t<=123?`<label>Halaman yang diproses<select id="docMode"><option value="all">Semua halaman</option><option value="current">Halaman saat ini</option><option value="custom">Pilih rentang</option></select></label>
 <label hidden id="docCustom">Nomor halaman<input id="docRange" placeholder="Contoh 1, 3-5, 9" maxlength="1000"></label>`:''}
 ${t===121?`<div class="dc-pair"><label>Format<select id="docFormat"><option>JPG</option><option>PNG</option></select></label><label>Resolusi<select id="docDpi">${[72,96,150,200,300].map(x=>'<option '+(x===150?'selected':'')+' value="'+x+'">'+x+' DPI</option>').join('')}</select></label></div>
 <label id="docQualityLabel">Kualitas JPG <output id="docValue">92%</output><input type="range" min="30" max="100" value="92" id="docQuality"></label><small id="docPixels"></small>`:''}
 ${t===122?'<label class="dc-check"><input id="docUnique" type="checkbox" checked> Lewati duplikat identik</label>':''}
 <div class="dc-stack" id="docFill"></div><div id="docProps" class="dc-stack"></div>
 <small>${notes[t-121]}</small>
 ${t>=126?'<small>Tata letak, tabel, simbol dan gambar kompleks bisa berubah. Batas konversi 20 MB.</small>':''}
 <button class="action green" id="docMake">${actions[t-121]}</button>
 </div></div></div>
 <div id="docBusy" hidden><progress></progress><div class="dc-row"><span role="status"></span><button id="docStop">Batalkan</button></div></div>
 <div id="docError" role="alert"></div>
 <div id="docResult" hidden><b id="docReport"></b><div id="docGallery"></div><a id="docView" target="_blank" rel="noopener noreferrer" class="textlink" hidden>Buka pratinjau PDF ↗</a><a id="docLink"  class="action green" hidden></a></div>`
}
export function mount(root,p){
 let dispose
 const reset=()=>{dispose?.();dispose=start(root,p,reset)}
 reset()
 return ()=>dispose()
}
function start(root,p,reset){
 root.classList.remove('dc-busy');root.removeAttribute('aria-live')
 const t=p.num,word=t===127,forms=t===125
 root.innerHTML=layout(t)
 const q=id=>root.querySelector('#doc'+id)
 q('Load').querySelector('p').textContent=p.desc
 let file,base,reader,e,pdf,src,index=1,viewport,edit,loading,task,worker,abortWord
 let dead=false,epoch=0,work=false,urls=[],archiveUrl
 const valid=()=>!dead&&root.isConnected
 const check=id=>{if(!valid()||id!==epoch)throw new DOMException('Dibatalkan','AbortError')}
 const error=s=>{if(valid()){q('Error').textContent=s;if(s)q('Error').scrollIntoView({block:'nearest'})}}
 function clear(){
  urls.forEach(u=>URL.revokeObjectURL(u));urls=[]
  q('Link').hidden=q('View').hidden=q('Result').hidden=true;q('View').removeAttribute('href')
  q('Link').removeAttribute('href');q('Gallery').replaceChildren()
  q('Report').textContent='';error('')
 }
 function cancel(){
  epoch++;task?.cancel();task=null;abortWord?.();worker?.terminate()
  worker=abortWord=null
 }
 function destroy(){dead=true;cancel();clear();loading?.destroy();q('Canvas').width=0}
 function progress(label,frac){
  const b=q('Busy'),meter=b.querySelector('progress')
  b.querySelector('span').textContent=label
  if(frac==null)meter.removeAttribute('value');else meter.value=frac
 }
 function lock(on){
  work=on
  q('Ready').inert=q('Load').inert=on
  q('Busy').hidden=!on
  root.classList.toggle('dc-busy',on)
 }
 async function job(label,fn){
  if(work||dead)return
  clear();lock(true);progress(label);q('Busy').scrollIntoView({block:'nearest'})
  const id=++epoch
  try{await fn(id)}
  catch(ex){
   if(epoch!==id||!valid())return
   clear()
   const msg=ex.message||''
   error(ex.name==='PasswordException'||/encrypted|password/i.test(msg)?'PDF terkunci. Gunakan salinan tanpa sandi.':
    /cannot encode|winansi/i.test(msg)?'Ada simbol yang tidak didukung font PDF. Ganti simbol tersebut lalu simpan ulang.':
    /InvalidPDF|MissingPDF/.test(ex.name)||/PDF header|invalid pdf/i.test(msg)?'PDF tidak valid atau rusak.':
    /fetch|import|module/i.test(msg)?'Modul gagal dimuat. Periksa koneksi dan coba lagi.':msg.slice(0,240)||'Pemrosesan gagal. Coba berkas yang lebih kecil.')
   if(!index||!viewport||!edit&&[123,124,125].includes(t)){loading?.destroy();loading=null;pdf=null;q('Ready').hidden=true;q('Load').hidden=false}
  }finally{if(epoch===id&&valid())lock(false)}
 }
 q('Stop').onclick=()=>{reset()}
 q('Change').onclick=reset
 function url(blob){const u=URL.createObjectURL(blob);urls.push(u);return u}
 function link(blob,name,report){
  const a=q('Link')
  if(archiveUrl)URL.revokeObjectURL(archiveUrl)
  a.href=archiveUrl=url(blob);a.download=name
  if(blob.type==='application/pdf'&&!word){
   q('View').href=a.href;q('View').hidden=false
  }
  a.textContent='Unduh '+name.split('.').pop().toUpperCase()+' · '+size(blob.size)
  a.hidden=q('Result').hidden=false
  if(report)q('Report').textContent=report
 }
 async function chooseImages(list,skipped){
  const gallery=q('Gallery')
  q('Result').hidden=false
  if(!list.length){
   q('Report').textContent='Tidak ada gambar raster yang dapat diekstrak.'+(skipped?' '+skipped+' gambar tidak terbaca.':' Coba PDF ke JPG/PNG untuk menyimpan tampilan halaman.')
   return
  }
  gallery.innerHTML='<div class="dc-row"><label class="dc-check"><input type="checkbox" checked id="docAll"> Pilih semua</label><button id="docZip">Buat ZIP</button></div><div class="dc-images"></div>'
  q('Report').textContent=list.length+' gambar ditemukan'+(skipped?' · '+skipped+' tidak terbaca':'')
  for(const [i,item] of list.entries()){
   const src=url(item.blob)
   gallery.lastChild.insertAdjacentHTML('beforeend',`<div><label><input type="checkbox" checked value="${i}"><img loading="lazy" alt="Gambar ${i+1}" src="${src}"><small>Hal. ${item.page} · ${item.w} × ${item.h}</small></label><a download="${esc(item.name)}" href="${src}">Unduh ${item.blob.type==='image/png'?'PNG':'JPG'}</a></div>`)
  }
  const boxes=[...gallery.querySelectorAll('.dc-images input')]
  function selection(){
   q('Link').hidden=true
   const n=boxes.filter(x=>x.checked).length
   q('All').indeterminate=n>0&&n<list.length;q('All').checked=n===list.length
   q('Zip').textContent='Buat ZIP ('+n+')';q('Zip').disabled=!n
  }
  gallery.onchange=ev=>{if(ev.target===q('All'))boxes.forEach(x=>x.checked=ev.target.checked);selection()}
  selection()
  q('Zip').onclick=async()=>{
   const id=epoch
   lock(true);gallery.inert=true;progress('Mengemas gambar…')
   try{
    const z=new (await lib('zip'))()
    for(const [i,x] of boxes.entries())if(x.checked)z.file(list[i].name,list[i].blob)
    const blob=await z.generateAsync({type:'blob'})
    check(id);link(blob,base+'-gambar.zip')
   }catch{if(valid())error('ZIP gagal dibuat. Pilih lebih sedikit gambar.')}
   finally{if(valid()){lock(false);gallery.inert=false}}
  }
 }
 function wordConvert(input,to){
  return new Promise((ok,fail)=>{
   worker=new Worker(new URL('./generated/word.mjs',import.meta.url),{type:'module'})
   const finish=(err,out)=>{
    clearTimeout(timer);worker?.terminate();worker=abortWord=null
    if(err)fail(Error(err));else ok(out)
   }
   abortWord=()=>finish('Dibatalkan.')
   const timer=setTimeout(()=>finish('Konversi melewati batas 120 detik. Coba dokumen lebih kecil.'),120000)
   worker.onmessage=({data})=>{
    if(data.progress)progress('Menyusun halaman dan font…')
    else finish(data.error,data)
   }
   worker.onerror=()=>finish('Modul Word tidak dapat dijalankan. Periksa koneksi dan memori perangkat.')
   worker.postMessage({input,to},[input])
  })
 }
 async function openPdf(input,id){
  loading=reader.getDocument({data:input,isEvalSupported:false,useSystemFonts:true,disableAutoFetch:true,maxImageSize:32000000,isOffscreenCanvasSupported:false})
  pdf=await loading.promise;check(id)
  if(!pdf.numPages||pdf.numPages>500)throw Error('Gunakan dokumen dengan 1–500 halaman.')
  q('Page').max=pdf.numPages
  q('Count').textContent='/ '+pdf.numPages
 }
 function page(){return {n:index,w:viewport.width/pdfUser(),h:viewport.height/pdfUser()}}
 const pdfUser=()=>viewport.userUnit||1
 function dimensions(){
  if(t!==121||!viewport)return
  const scale=+q('Dpi').value/72
  q('Pixels').textContent='Halaman '+index+' · '+Math.round(viewport.width*scale)+' × '+Math.round(viewport.height*scale)+' px'
  q('QualityLabel').hidden=q('Format').value==='PNG'
  q('Value').textContent=q('Quality').value+'%'
 }
 let viewId=0
 async function preview(n,id){
  const ticket=++viewId
  task?.cancel()
  const pg=await pdf.getPage(n);check(id)
  if(ticket!==viewId)return
  const v=pg.getViewport({scale:1}),c=q('Canvas')
  const scale=Math.min(1550/v.width,1900/v.height)
  const view=pg.getViewport({scale})
  c.width=Math.max(1,Math.round(view.width));c.height=Math.max(1,Math.round(view.height))
  task=pg.render({canvasContext:c.getContext('2d'),viewport:view})
  try{await task.promise}catch(ex){if(ticket!==viewId)return;throw ex}
  check(id);if(ticket!==viewId)return
  task=null;index=n;viewport=v
  q('Page').value=n;q('Prev').disabled=n<=1;q('Next').disabled=n>=pdf.numPages
  q('Paper').style.aspectRatio=v.width+'/'+v.height
  q('Scroll').scrollTop=0
  edit?.render();dimensions()
 }
 function navigate(n){
  if(work||!pdf)return
  if(!Number.isInteger(n)||n<1||n>pdf.numPages){q('Page').value=index;return}
  if(q('Mode')?.value==='current')clear()
  q('Ready').inert=true
  preview(n,epoch).catch(()=>{if(valid())error('Halaman tidak dapat ditampilkan.')}).finally(()=>{if(valid())q('Ready').inert=false})
 }
 q('Page').onchange=ev=>navigate(Number(ev.target.value))
 q('Page').onkeydown=ev=>{if(ev.key==='Enter')ev.target.blur()}
 q('Prev').onclick=()=>navigate(index-1);q('Next').onclick=()=>navigate(index+1)
 q('Zoom').onchange=()=>{q('Paper').style.width=100*q('Zoom').value+'%'}
 q('Settings').addEventListener('input',()=>{
  if(q('Mode'))q('Custom').hidden=q('Mode').value!=='custom'
  dimensions();clear()
 })
 function converted(result){
  const extension=word?'pdf':'docx',type=word?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  const labels={text:'teks',tables:'tabel',table:'tabel',images:'gambar',image:'gambar',fonts:'font',shapes:'bentuk',layout:'tata letak',lists:'daftar'}
  const areas=[...new Set(result.warnings.map(k=>labels[k]||'format dokumen'))]
  const warnings=areas.length?' · Periksa perubahan pada '+areas.join(', ')+'.':''
  link(new Blob([result.out],{type}),base+'.'+extension,(word?pdf.numPages+' halaman PDF':'DOCX siap diperiksa')+warnings)
 }
 function inputFile(f){
  if(!f)return
  job('Membuka dokumen…',async id=>{
   if(!f.size||f.size>(t>=126?20:50)*1e6)throw Error('Berkas kosong atau melampaui batas ukuran.')
   if(word?!/\.docx?$/i.test(f.name):!/\.pdf$/i.test(f.name))throw Error(word?'Pilih berkas DOC atau DOCX.':'Pilih berkas PDF.')
   file=f;base=f.name.replace(/\.[^.]+$/,'').replace(/[\\/:*?"<>|\x00-\x1f\u202a-\u202e]/g,'_').slice(0,100)||'Dokumen'
   reader=await import('../pdf.min.mjs');check(id)
   reader.GlobalWorkerOptions.workerSrc=new URL('../ai/ocr-pdf-worker.mjs',import.meta.url).href
   let result
   if(word){
    progress('Membaca dokumen Word…')
    const input=await f.arrayBuffer();check(id)
    result=await wordConvert(input,'pdf');check(id)
    await openPdf(result.out.slice(),id)
   }else{
    if(t>=122&&t<=125){
     e=await lib('pdf');check(id)
     if(t===122)src=await e.PDFDocument.load(await f.arrayBuffer(),{updateMetadata:false})
     else src=await readPDF(f,e)
     if(forms&&src.catalog.lookupMaybe(e.PDFName.of('AcroForm'),e.PDFDict)?.has(e.PDFName.of('XFA')))throw Error('Formulir XFA belum didukung.')
    }
    const bytes=await f.arrayBuffer();check(id)
    await openPdf(bytes,id)
   }
   await preview(1,id);check(id)
   q('Name').textContent=f.name+' · '+size(f.size)
   q('Load').hidden=true;q('Ready').hidden=false;q('Scroll').scrollTop=0
   if(t===123)edit=cropper(q,clear)
   if(t===124||forms)edit=editor({q,doc:src,e,forms,page,changed:clear,error,valid})
   edit?.render()
   if(word){q('Make').hidden=true;converted(result);q('Result').scrollIntoView({block:'nearest'})}
  })
 }
 q('File').onchange=ev=>{inputFile(ev.target.files[0]);ev.target.value=''}
 const drop=q('Drop')
 drop.ondragover=ev=>{ev.preventDefault();drop.classList.add('over')}
 drop.ondragleave=()=>drop.classList.remove('over')
 drop.ondrop=ev=>{ev.preventDefault();drop.classList.remove('over');inputFile(ev.dataTransfer.files[0])}
 function selected(){
  if(!q('Mode'))return []
  if(q('Mode').value==='current')return [index]
  const list=pageList({mode:q('Mode').value,range:q('Range').value},pdf.numPages)
  if(!list.length)throw Error('Periksa rentang halaman. Gunakan nomor 1 sampai '+pdf.numPages+'.')
  return list
 }
 async function images(id,targets){
  const list=[],unique=new Set(),fmt=q('Format')?.value.toLowerCase()
  let total=0,skipped=0
  for(const [i,n] of targets.entries()){
   check(id);progress('Halaman '+n+' · '+(i+1)+' dari '+targets.length,i/targets.length)
   const pg=await pdf.getPage(n)
   async function accept(blob,w,h){
    check(id)
    if(t===122&&q('Unique').checked){
     const key=new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toHex()
     if(unique.has(key))return
     unique.add(key)
    }
    total+=blob.size
    if(total>120e6||list.length>=300)throw Error('Hasil melebihi 120 MB atau 300 gambar. Pilih rentang halaman lebih pendek.')
    const ext=blob.type==='image/png'?'png':'jpg'
    const name=base+'-hal-'+String(n).padStart(3,'0')+(t===122?'-'+(list.length+1):'')+'.'+ext
    list.push({blob,name,w,h,page:n})
   }
   try{
    check(id)
    if(t===121)await accept(await raster(pg,+q('Dpi').value,fmt,+q('Quality').value/100,x=>task=x))
    else skipped+=await extract(pg,reader,src,e,accept,()=>check(id))
   }finally{pg.cleanup()}
  }
  check(id)
  if(t===122)return chooseImages(list,skipped)
  if(list.length===1)return link(list[0].blob,list[0].name,'Halaman '+list[0].page+' siap.')
  progress('Menyiapkan ZIP…')
  const z=new (await lib('zip'))()
  for(const a of list)z.file(a.name,a.blob)
  const blob=await z.generateAsync({type:'blob'})
  check(id);link(blob,base+'-halaman.zip',list.length+' gambar siap.')
 }
 q('Make').onclick=()=>job('Memproses salinan…',async id=>{
  const targets=selected()
  if(t<=122)await images(id,targets)
  else if(t===126){
   const input=await file.arrayBuffer();check(id)
   const result=await wordConvert(input,'docx');check(id);converted(result)
  }else{
   const data=edit.data()
   if(t===124&&!data.tools.length)throw Error('Tambahkan setidaknya satu elemen.')
   if(forms&&!data.tools.length&&!data.changes.size&&!data.flatten)throw Error('Isi kolom atau buat kolom baru.')
   const bytes=await write({file,e,targets,...data,check:()=>check(id)})
   check(id);link(new Blob([bytes],{type:'application/pdf'}),base+'-'+p.path+'.pdf',forms?(data.flatten?'PDF statis siap.':'Formulir interaktif siap.'):'Salinan PDF siap.')
  }
  if(valid())q('Result').scrollIntoView({block:'nearest'})
 })
 return destroy
}
