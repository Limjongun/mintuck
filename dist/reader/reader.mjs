import {readable} from './render.mjs'
const sample=[
 '# Panduan cetak jersey','',
 'Catatan produksi untuk **tim desain** dan operator cetak. Gunakan [daftar periksa](#sebelum-cetak) untuk meninjau berkas akhir.','',
 '## Spesifikasi desain','',
 '| Bagian | Format | Catatan |','| :--- | :--- | :--- |','| Logo | SVG | Kurva tertutup |','| Nomor | PDF | Huruf menjadi kurva |','| Pola | PDF | Skala 1:1 |','',
 '> Periksa ukuran fisik dengan mencetak satu potongan pola terlebih dulu.','',
 '## Sebelum cetak','',
 '- [x] Pisahkan bagian depan dan belakang','- [x] Cek ejaan nama pemain','- [ ] Minta persetujuan warna','',
 '## Hitung resolusi','',
 'Contoh untuk gambar selebar 30 cm pada 300 DPI.','',
 '~~~js','const piksel = (cm, dpi) => Math.round(cm / 2.54 * dpi)','console.log(piksel(30, 300))','~~~'
].join('\n')
const template=()=>`
 <div id="reader">
  <input type="file" id="file" hidden accept=".md,.markdown,.mdown,.mkd,.txt,text/markdown,text/plain">
  <div id="welcome">
   <div id="tag">${icon('Lock')} Diproses di perangkatmu</div>
   <button id="pick">
    <span class="book">${icon('BookOpen')}</span>
    <strong>Buka file Markdown</strong>
    <small>Letakkan file di sini atau pilih dari perangkat</small>
    <span class="lime">${icon('Upload')} Pilih file</span>
    <small>.md, .markdown, .txt · UTF-8 · maks. 2 MB</small>
   </button>
   <div class="between"><label for="paste">Atau tempel Markdown</label><button id="example">Coba contoh ${icon('ArrowUpRight')}</button></div>
   <textarea id="paste" placeholder="# Judul catatan&#10;&#10;Tempel teks di sini…" spellcheck="false"></textarea>
   <button id="go" disabled>Baca dokumen ${icon('ChevronRight')}</button>
  </div>
  <div id="desk" hidden>
   <div id="toolbar">
    <button id="tocBtn" title="Daftar isi" aria-label="Daftar isi" aria-controls="toc">${icon('Menu')}</button>
    <div class="info"><b id="name"></b><small id="stats"></small></div>
    <button id="sourceBtn" title="Lihat dan sunting Markdown" aria-label="Sumber Markdown">&lt;/&gt;</button>
    <button id="searchBtn" title="Cari dalam dokumen" aria-label="Cari dalam dokumen">${icon('Search')}</button>
    <button id="typeBtn" aria-label="Tampilan" title="Tampilan">Aa</button>
    <button id="moreBtn" aria-label="File dan ekspor" title="File dan ekspor">•••</button>
   </div>
   <div class="panel" id="typePanel" hidden>
    <div class="row"><button data-theme="light">Terang</button><button data-theme="paper">Kertas</button><button data-theme="dark">Gelap</button></div>
    <div class="row"><button id="smaller" aria-label="Perkecil huruf">A−</button><output id="size">17 px</output><button id="larger" aria-label="Perbesar huruf">A+</button><button id="family">Serif</button></div>
   </div>
   <div class="panel" id="morePanel" hidden>
    <button id="download">${icon('Download')} Unduh Markdown</button>
    <button id="copy">${icon('Copy')} Salin Markdown</button>
    <button id="print">${icon('FileText')} Cetak / Simpan PDF</button>
    <button id="again">${icon('BookOpen')} Buka dokumen lain</button>
   </div>
   <div id="find" hidden>
    <input id="query" placeholder="Cari dalam dokumen" aria-label="Teks yang dicari" autocomplete="off" maxlength="200">
    <output id="count" aria-live="polite"></output>
    <button id="prev" aria-label="Hasil sebelumnya">${icon('ChevronUp')}</button>
    <button id="next" aria-label="Hasil berikutnya">${icon('ChevronDown')}</button>
    <button id="clear" aria-label="Tutup pencarian">${icon('X')}</button>
   </div>
   <div id="track"><div id="meter"></div></div>
   <div id="layout">
    <div id="toc"><b>Daftar isi</b><div id="outline"></div></div>
    <div id="page" tabindex="0" aria-label="Isi dokumen"><article></article></div>
   </div>
   <div id="edit" hidden><textarea id="source" aria-label="Kode Markdown" spellcheck="false"></textarea>
    <div class="between"><small>Unduh salinan untuk menyimpan perubahan.</small><button id="apply" class="lime">Baca</button></div>
   </div>
  </div>
  <div id="notice" role="status" hidden></div>
  <div id="busy" hidden><b>Membaca dokumen…</b><button id="cancel">Batalkan</button></div>
 </div>`

export function mount(host){
 const shadow=host.attachShadow({mode:'open'})
 shadow.innerHTML=template()
 const style=document.createElement('link')
 style.rel='stylesheet';style.href=new URL('./reader.css',import.meta.url)
 shadow.prepend(style)
 const id=k=>shadow.getElementById(k)
 const root=id('reader'),page=id('page'),article=page.querySelector('article'),desk=id('desk')
 const mobile=matchMedia('(max-width: 740px)')
 let source='',filename='',heads=[],size=17,timer,delay,searchTimer,worker,run=0,frame,disposed=false,last=0
 let hits=[],hit=-1,editing=false,active=null,changed=false,urls=[]
 function say(text){
  if(disposed)return
  id('notice').textContent=text;id('notice').hidden=false
  clearTimeout(delay);delay=setTimeout(()=>id('notice').hidden=true,3600)
 }
 function stop(){
  run++;worker?.terminate();worker=null;clearTimeout(timer)
  id('busy').hidden=true;desk.inert=id('welcome').inert=false
 }
 function fail(msg){stop();say(msg)}
 function panels(which){
  for(const name of ['type','more']){
   id(name+'Panel').hidden=which!==name
   id(name+'Btn').setAttribute('aria-expanded',String(name===which))
  }
 }
 function toc(open){
  id('toc').hidden=!open||!heads.length
  id('tocBtn').setAttribute('aria-expanded',String(!id('toc').hidden))
 }
 function resize(){toc(!mobile.matches&&!editing)}
 mobile.addEventListener('change',resize)
 function jump(node){
  if(mobile.matches)toc(false)
  page.scrollTop+=node.getBoundingClientRect().top-page.getBoundingClientRect().top-24
  page.focus({preventScroll:true})
  update()
 }
 function update(){
  cancelAnimationFrame(frame)
  frame=requestAnimationFrame(()=>{
   const end=page.scrollHeight-page.clientHeight
   id('meter').style.width=(end>0?Math.max(0,Math.min(100,page.scrollTop/end*100)):100)+'%'
   const top=page.getBoundingClientRect().top+50
   let low=0,high=heads.length
   while(low<high){
    const m=(low+high)>>1
    if(heads[m].node.getBoundingClientRect().top<=top)low=m+1;else high=m
   }
   const now=heads[end>0&&page.scrollTop>=end-1?heads.length-1:Math.max(0,low-1)]?.btn
   if(active!==now){
    active?.removeAttribute('aria-current');active=now;now?.setAttribute('aria-current','true')
    if(now&&!id('toc').hidden&&!mobile.matches){
     const rect=now.getBoundingClientRect(),box=id('toc').getBoundingClientRect()
     if(rect.top<box.top||rect.bottom>box.bottom)id('toc').scrollTop+=rect.top-box.top-box.height/3
    }
   }
  })
 }
 page.onscroll=update
 const observer=new ResizeObserver(update);observer.observe(article)
 async function copy(text,btn){
  try{await navigator.clipboard.writeText(text);say('Tersalin ke papan klip.')}
  catch{
   const input=document.createElement('textarea')
   root.append(input);input.value=text;input.select()
   const done=document.execCommand('copy')
   input.remove();btn?.focus();say(done?'Teks disalin.':'Salin teks secara manual dari mode sumber.')
  }
 }
 function unmark(){
  const parents=new Set()
  for(const group of hits)for(const item of group){
   parents.add(item.parentNode);item.replaceWith(document.createTextNode(item.textContent))
  }
  for(const p of parents)p.normalize()
  hits=[];hit=-1;id('count').textContent=''
 }
 function gotoMatch(step){
  if(!hits.length)return
  for(const node of hits[hit]||[])node.classList.remove('current')
  hit=(hit+step+hits.length)%hits.length
  const group=hits[hit]
  for(const node of group)node.classList.add('current')
  id('count').textContent=(hit+1)+'/'+hits.length+(hits.length===1000?'+':'')
  jump(group[0])
  const scroller=group[0].closest('pre,.tablebox')
  if(scroller)scroller.scrollLeft+=group[0].getBoundingClientRect().left-scroller.getBoundingClientRect().left-30
  id('query').focus({preventScroll:true})
 }
 function search(){
  unmark()
  const term=id('query').value.trim()
  if(!term)return
  const pattern=new RegExp(term.replace(/[.*+?^$`{}()|[\]\\]/g,'\\$&'),'gi')
  const walker=document.createTreeWalker(article,NodeFilter.SHOW_TEXT)
  let block=null,parts=[],text=''
  // Consecutive inline fragments share offsets so searches can cross emphasis.
  function flush(){
   let match,j=0
   pattern.lastIndex=0
   while(hits.length<1000&&(match=pattern.exec(text))){
    const group=[]
    while(parts[j]?.end<=match.index)j++
    for(let k=j;parts[k]&&parts[k].start<pattern.lastIndex;k++){
     const part=parts[k],at=Math.max(part.start,match.index),end=Math.min(part.end,pattern.lastIndex)
     if(end<=at)continue
     const n=part.node.splitText(at-part.start)
     part.node=n.splitText(end-at);part.start=end
     const mark=document.createElement('mark')
     n.replaceWith(mark);mark.append(n);group.push(mark)
    }
    if(group.length)hits.push(group)
   }
   parts=[];text=''
  }
  const nodes=[]
  while(walker.nextNode())nodes.push(walker.currentNode)
  for(const node of nodes){
   if(node.parentElement.closest('.codebar,button'))continue
   const group=node.parentElement.closest('h1,h2,h3,h4,h5,h6,p,li,td,th,pre,blockquote')
   if(block!==group){flush();block=group}
   if(hits.length>=1000)break
   parts.push({node,start:text.length,end:text.length+node.length});text+=node.data
  }
  flush()
  if(hits.length)gotoMatch(1);else id('count').textContent='0 hasil'
 }
 function find(open){
  id('find').hidden=!open;id('searchBtn').setAttribute('aria-pressed',String(open))
  if(open){
   if(mobile.matches)toc(false)
   id('query').focus();id('query').select()
  }else{clearTimeout(searchTimer);id('query').value='';unmark()}
 }
 function mode(on){
  editing=on
  id('layout').hidden=on;id('edit').hidden=!on
  id('sourceBtn').setAttribute('aria-pressed',String(on))
  for(const k of ['searchBtn','typeBtn','tocBtn','print'])id(k).hidden=on
  if(on){
   last=page.scrollTop;find(false)
   id('source').value=source;id('source').focus()
  }else{page.scrollTop=last;update()}
 }
 function display(tokens,text,name,edit){
  const parsed=readable(tokens,{jump,say,copy})
  find(false);panels()
  source=text;filename=name;heads=parsed.heads
  if(!edit){last=0;changed=false}
  id('welcome').hidden=true;desk.hidden=false;host.classList.add('reading')
  article.replaceChildren(parsed.body)
  const words=article.innerText.trim().split(/\s+/).length
  id('name').textContent=name;id('name').title=name
  id('stats').textContent=words.toLocaleString('id-ID')+' kata · '+Math.max(1,Math.ceil(words/210))+' mnt baca'
  id('outline').replaceChildren()
  const firstLevel=heads.reduce((n,h)=>Math.min(n,h.level),6)
  for(const h of heads){
   const btn=document.createElement('button')
   btn.textContent=h.label;btn.style.paddingLeft=(12+Math.min(3,h.level-firstLevel)*13)+'px'
   btn.onclick=()=>jump(h.node);id('outline').append(btn);h.btn=btn
  }
  id('tocBtn').disabled=!heads.length
  id('paste').value='';id('go').disabled=true
  mode(false);resize();page.focus({preventScroll:true})
 }
 function parse(text,name,edit=false){
  if(!text.trim())return say('Dokumen masih kosong.')
  if(text.includes('\0'))return say('Gunakan dokumen teks UTF-8.')
  if(text.length>2e6||new Blob([text]).size>2e6)return say('Ukuran maksimum 2 MB.')
  stop()
  const ticket=run
  desk.inert=id('welcome').inert=true;id('notice').hidden=true;id('busy').hidden=false
  try{
   worker=new Worker(new URL('../docs/generated/reader.mjs',import.meta.url),{type:'module'})
   timer=setTimeout(()=>fail('Pemrosesan terlalu lama. Coba dokumen lebih kecil.'),15000)
   worker.onmessage=({data})=>{
    if(disposed||ticket!==run)return
    stop()
    if(data.error)return say(data.error)
    try{display(data.tokens,text,name,edit)}catch{say('Dokumen gagal ditampilkan. Coba bagian yang lebih pendek.')}
   }
   worker.onerror=()=>{if(ticket===run)fail('Modul gagal dimuat. Periksa koneksi lalu coba lagi.')}
   worker.postMessage(text)
  }catch{fail('Browser ini tidak dapat membuka modul pembaca.')}
 }
 async function loadFile(files){
  if(!files?.length)return
  if(files.length>1)return say('Pilih satu file untuk dibaca.')
  const file=files[0],ticket=++run
  if(!/\.(md|mdown|markdown|mkd|txt)$/i.test(file.name))return say('Pilih file Markdown atau TXT.')
  if(file.size>2e6)return say('Ukuran maksimum 2 MB.')
  try{
   const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
   if(!disposed&&ticket===run)parse(text,file.name)
  }catch{say('Tidak dapat membaca file. Simpan sebagai teks UTF-8.')}
 }
 id('file').onchange=e=>{loadFile([...e.target.files]);e.target.value=''}
 id('pick').onclick=()=>id('file').click()
 id('welcome').ondragover=e=>{e.preventDefault();id('pick').classList.add('hover')}
 id('welcome').ondragleave=()=>id('pick').classList.remove('hover')
 id('welcome').ondrop=e=>{e.preventDefault();id('pick').classList.remove('hover');loadFile(e.dataTransfer.files)}
 id('paste').oninput=()=>id('go').disabled=!id('paste').value.trim()
 id('go').onclick=()=>parse(id('paste').value,'Catatan.md')
 id('example').onclick=()=>parse(sample,'Panduan jersey.md')
 id('cancel').onclick=stop
 id('tocBtn').onclick=()=>toc(id('toc').hidden)
 id('searchBtn').onclick=()=>find(id('find').hidden)
 id('query').oninput=()=>{clearTimeout(searchTimer);unmark();searchTimer=setTimeout(search,160)}
 id('query').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(searchTimer);if(hits.length)gotoMatch(e.shiftKey?-1:1);else search()}}
 id('prev').onclick=()=>gotoMatch(-1)
 id('next').onclick=()=>gotoMatch(1)
 id('clear').onclick=()=>find(false)
 const text=()=>editing?id('source').value:source
 function apply(){if(text()===source)mode(false);else parse(text(),filename,true)}
 id('apply').onclick=apply
 id('sourceBtn').onclick=()=>editing?apply():mode(true)
 id('source').oninput=()=>changed=true
 for(const name of ['type','more'])id(name+'Btn').onclick=()=>panels(id(name+'Panel').hidden?name:'')
 root.addEventListener('click',e=>{
  if(!e.target.closest('.panel,#moreBtn,#typeBtn'))panels()
  if(mobile.matches&&e.target.closest('#page'))toc(false)
 })
 for(const b of shadow.querySelectorAll('[data-theme]'))b.onclick=()=>{
  root.dataset.mode=b.dataset.theme;host.dataset.mode=root.dataset.mode
  shadow.querySelectorAll('[data-theme]').forEach(el=>el.setAttribute('aria-pressed',String(b===el)))
 }
 shadow.querySelector('[data-theme=light]').click()
 function font(delta){
  size=Math.min(26,Math.max(13,size+delta))
  article.style.fontSize=size+'px';id('size').textContent=size+' px'
 }
 id('larger').onclick=()=>font(1);id('smaller').onclick=()=>font(-1)
 id('family').onclick=e=>e.target.setAttribute('aria-pressed',String(article.classList.toggle('serif')))
 id('copy').onclick=()=>{panels();copy(text(),id('moreBtn'))}
 id('print').onclick=()=>{panels();find(false);window.print()}
 id('download').onclick=()=>{
  const a=document.createElement('a')
  a.download=filename.replace(/\.(md|mdown|markdown|mkd|txt)$/i,'')+'.md'
  a.href=URL.createObjectURL(new Blob([text()],{type:'text/markdown;charset=utf-8'}));urls.push(a.href)
  root.append(a);a.click();a.remove();panels();changed=false
 }
 id('again').onclick=()=>{
  panels()
  if(changed&&!confirm('Perubahan belum diunduh. Buka dokumen lain dan hapus perubahan?'))return
  mode(false);find(false);desk.hidden=true;id('welcome').hidden=false
  host.classList.remove('reading');article.replaceChildren();id('outline').replaceChildren()
  source=filename=id('source').value='';heads=[];active=null;changed=false
  urls.forEach(u=>URL.revokeObjectURL(u));urls=[]
  shadow.querySelector('[data-theme=light]').click();id('pick').focus()
 }
 function key(ev){
  if(ev.key==='Escape'){
   if(!id('morePanel').hidden||!id('typePanel').hidden)panels()
   else if(!id('find').hidden)find(false)
   else if(mobile.matches&&!id('toc').hidden)toc(false)
   else return
   ev.preventDefault()
  }
  if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='f'&&!desk.hidden&&!editing){
   ev.preventDefault();panels();find(true)
  }
 }
 const dialog=host.closest('dialog')
 function warn(ev){
  if(!changed||ev.type==='click'&&!ev.target.closest('[data-action=close]')&&ev.target!==dialog)return
  if(!confirm('Perubahan belum diunduh. Tutup pembaca dan hapus perubahan?')){
   ev.stopImmediatePropagation();ev.preventDefault()
  }
 }
 dialog.addEventListener('click',warn,true)
 dialog.addEventListener('cancel',warn)
 document.addEventListener('keydown',key)
 return ()=>{
  dialog.removeEventListener('click',warn,true);dialog.removeEventListener('cancel',warn)
  disposed=true;stop();clearTimeout(delay);clearTimeout(searchTimer);cancelAnimationFrame(frame)
  document.removeEventListener('keydown',key);mobile.removeEventListener('change',resize)
  observer.disconnect();urls.forEach(u=>URL.revokeObjectURL(u))
 }
}
