import {choices,fields,textLines} from './write.mjs'
import {canvas,encode} from './images.mjs'
const types={text:'Teks',check:'Centang',radio:'Pilih satu',select:'Dropdown',image:'Gambar',draw:'Pena',rect:'Kotak',highlight:'Sorot'}
const clamp=(x,max,min=0)=>Math.min(max,Math.max(min,x))
function control(f){
 if(f.kind==='check')return `<input type="checkbox" data-key="value" ${f.value?'checked':''}>`
 if(f.kind==='text')return `<textarea data-key="value" rows="${f.multi?3:1}" maxlength="${Math.min(f.max||3000,3000)}">${esc(f.value)}</textarea>`
 return '<select data-key="value"><option value="">Kosong</option>'+f.options.map(s=>`<option ${s===f.value?'selected':''} value="${esc(s)}">${esc(s)}</option>`).join('')+'</select>'
}
function num(name,key,value,max,min=0){
 return `<label>${name}<input type="number" min="${min}" max="${Math.ceil(max)}" step="any" data-key="${key}" value="${+value.toFixed(2)}"></label>`
}
export function editor({q,doc,e,forms,page,changed,error,valid}){
 const svg=q('Layer'),bar=q('Bar'),settings=q('Props'),changes=new Map(),existing=forms?fields(doc,e):[]
 const undo=[],redo=[]
 let tools=[],sel=-1,pen=false,gesture=null,next=1,penColor='#5b38cf',penWidth=2
 const owner=()=>tools[sel]
 const snapshot=()=>({sel,tools:tools.map(t=>({...t}))})
 function record(s=snapshot()){
  undo.push(s);if(undo.length>30)undo.shift()
  redo.length=0;changed()
 }
 const visible=()=>tools.map((o,i)=>o.page===page().n?i:-1).filter(i=>i!==-1)
 const data=()=>({tools,forms,changes,flatten:!!q('Flat')?.checked})
 bar.innerHTML=(forms?['text','check','radio','select']:['text','highlight','draw','rect','image']).map(k=>`<button data-add="${k}">${k==='draw'?'✎ ':'＋ '}${types[k]}</button>`).join('')+
 '<button id="docUndo" aria-label="Urungkan elemen" title="Urungkan">↶</button><button id="docRedo" aria-label="Ulangi elemen" title="Ulangi">↷</button><input hidden id="docPhoto" type="file" accept="image/png,image/jpeg,image/webp">'
 if(forms){
  q('Fill').innerHTML=`<details ${existing.length?'open':''}><summary>Kolom yang bisa diisi (${existing.length})</summary><div class="dc-stack">${existing.map((f,i)=>`<label data-field="${i}">${esc(f.name)}${control(f)}</label>`).join('')||'Belum ada kolom yang dapat diisi. Tambahkan kolom di atas halaman.'}</div></details><label class="dc-check"><input type="checkbox" id="docFlat"> Jadikan PDF statis setelah diisi</label>`
  q('Fill').oninput=ev=>{
   const t=ev.target,i=t.closest('[data-field]')?.dataset.field
   if(i!=null){const f=existing[i];changes.set(f.name,{kind:f.kind,value:t.type==='checkbox'?t.checked:t.value})}
   changed()
  }
 }
 function constrain(t){
  const {w,h}=page()
  if(t.kind==='text'&&!forms)t.h=t.size*1.2*textLines(t).length
  t.w=clamp(t.w,w,Math.min(8,w));t.h=clamp(t.h,h,Math.min(4,h))
  if(t.kind==='check')t.h=t.w=Math.min(t.w,h)
  if(t.kind==='image'){
   t.w=Math.min(t.w,h*t.ratio);t.h=t.w/t.ratio
  }
  t.x=clamp(t.x,w-t.w);t.y=clamp(t.y,h-t.h)
 }
 function add(kind,more={}){
  const {n,w,h}=page(),s=Math.min(h,w)
  const a={kind,page:n,x:w*.12,y:h*(.18+visible().length%6*.1),w:w*.44,h:Math.min(h*.1,32),
   stroke:penWidth,color:kind==='highlight'?'#ffca16':penColor,size:15,bold:false,text:'Teks baru'}
  if(kind==='rect')a.h=h*.15
  if(forms){
   while(existing.some(f=>f.name==='Kolom '+next))next++
   Object.assign(a,{name:'Kolom '+next++,value:kind==='check'?false:'',options:'Ya, Tidak',multi:false,required:false})
   if(kind==='check')a.w=Math.min(s*.06,20)
   if(kind==='radio')a.h=Math.min(h*.22,65)
  }
  Object.assign(a,more);constrain(a)
  record();tools.push(a);sel=tools.length-1;refresh()
 }
 function paint(){
  const {w,h}=page()
  svg.setAttribute('viewBox','0 0 '+w+' '+h)
  svg.classList.toggle('drawing',pen)
  const unit=w/Math.max(160,svg.clientWidth)
  svg.innerHTML=visible().map(i=>{
   const a=tools[i],{kind,w:W,h:H}=a
   let part=''
   if(forms){
    const labels=kind==='radio'?choices(a.options):[kind==='check'?(a.value?'✓':''):a.value||a.name]
    part=`<rect width="${W}" height="${H}" fill="#eae5ff" fill-opacity=".82" stroke="#634fbb"/>`+labels.map((v,j)=>{
     const text=(kind==='radio'?(v===a.value?'◉ ':'○ '):'')+v
     return `<text x="3" y="${(j+.65)*H/labels.length}" font-size="${Math.min(13,H/labels.length*.68,(W-4)/Math.max(1,text.length*.55))}">${esc(text)}</text>`
    }).join('')
   }else if(kind==='text'){
    const c=document.createElement('canvas').getContext('2d')
    c.font=(a.bold?'bold ':'')+a.size+'px Arial'
    part=textLines(a).map((s,j)=>`<text xml:space="preserve" y="${(j*1.2+.88)*a.size}" font-size="${a.size*Math.min(1,W/Math.max(.01,c.measureText(s).width))}" font-weight="${a.bold?700:400}" fill="${a.color}">${esc(s)}</text>`).join('')
   }else if(kind==='image')part=`<image href="${a.src}" width="${W}" height="${H}"/>`
   else if(kind==='draw')part=`<polyline fill="none" stroke="${a.color}" stroke-width="${a.stroke}" stroke-linecap="round" stroke-linejoin="round" points="${a.points.map(([x,y])=>x*W+','+y*H).join(' ')}"/>`
   else part=`<rect width="${W}" height="${H}" ${kind==='rect'?'fill="none" stroke="'+a.color+'" stroke-width="'+a.stroke+'"':'fill="'+a.color+'" opacity=".32"'}/>`
   return `<g data-idx="${i}" transform="translate(${a.x} ${a.y})">${part}<rect width="${W}" height="${H}" fill="transparent" stroke="${sel===i?'#5d3eee':'none'}" stroke-dasharray="4 2" vector-effect="non-scaling-stroke"/>${sel===i?'<circle data-handle="1" cx="'+W+'" cy="'+H+'" r="'+unit*8+'" fill="#6145da" stroke="white" stroke-width="'+unit*2+'"/>':''}</g>`
  }).join('')
 }
 function refresh(){
  paint()
  q('Undo').disabled=!undo.length;q('Redo').disabled=!redo.length
  bar.querySelector('[data-add="draw"]')?.setAttribute('aria-pressed',String(pen))
  const a=owner(),ids=visible(),{w,h}=page()
  const list=ids.length?'<label>Elemen di halaman ini<select id="docSelect"><option value="-1">Pilih elemen</option>'+ids.map(i=>`<option value="${i}" ${i===sel?'selected':''}>${i+1} · ${esc(tools[i].name||types[tools[i].kind])}</option>`).join('')+'</select></label>':''
  if(!a){settings.innerHTML=list+'<small>'+(pen?'Goreskan pena pada halaman. Ketuk Pena lagi untuk berpindah ke mode geser.':'Tambahkan elemen di atas pratinjau. Geser elemen atau tarik titik ungu untuk mengatur ukuran.')+'</small>';return}
  const k=a.kind,chk=(label,key)=>`<label class="dc-check"><input type="checkbox" data-key="${key}" ${a[key]?'checked':''}>${label}</label>`
  let input=''
  if(forms){
   input=`<label>Nama kolom<input data-key="name" maxlength="80" value="${esc(a.name)}"></label>`
   if(['radio','select'].includes(k))input+=`<label>Pilihan dipisahkan koma<input data-key="options" maxlength="300" value="${esc(a.options)}"></label>`
   input+=`<label>${k==='check'?'Dicentang':'Nilai awal'}${control({...a,options:choices(a.options)})}</label>`+chk('Wajib diisi','required')+(k==='text'?chk('Beberapa baris','multi'):'')
  }else{
   if(k==='text')input=`<label>Isi teks<textarea data-key="text" rows="2" maxlength="1000">${esc(a.text)}</textarea></label>`+num('Ukuran huruf (pt)','size',a.size,100,5)+chk('Tebal','bold')
   if(k!=='image')input+=`<label>Warna<input type="color" data-key="color" value="${a.color}"></label>`
   if(['draw','rect'].includes(k))input+=num('Tebal garis (pt)','stroke',a.stroke,18,.5)
  }
  settings.innerHTML=list+input+'<div class="dc-pair">'+num('Kiri (pt)','x',a.x,w)+num('Atas (pt)','y',a.y,h)+num('Lebar (pt)','w',a.w,w,8)+
   (k==='image'||k==='check'||k==='text'&&!forms?'':num('Tinggi (pt)','h',a.h,h,4))+'</div><button class="dc-del" id="docDelete">Hapus elemen</button>'
 }
 settings.onclick=ev=>{
  if(ev.target.id==='docDelete'){record();tools.splice(sel,1);sel=-1;refresh()}
 }
 settings.oninput=ev=>{
  const t=ev.target,key=t.dataset.key,a=owner()
  if(t.id==='docSelect'){sel=Number(t.value);pen=false;refresh();return}
  if(!key||!a||t.type==='number'&&!t.validity.valid)return
  if(t.type==='number'&&t.value==='')return
  if(!t.dataset.saved){record();t.dataset.saved='yes'}
  a[key]=t.type==='checkbox'?t.checked:t.type==='number'?+t.value:t.value
  if(key==='color'&&a.kind==='draw')penColor=a.color
  if(key==='stroke')penWidth=a.stroke
  if(key==='options'){
   if(!choices(a.options).includes(a.value))a.value=''
   settings.querySelector('[data-key=value]').outerHTML=control({...a,options:choices(a.options)})
  }
  constrain(a);changed();paint()
 }
 settings.onchange=ev=>{
  if(['multi','name'].includes(ev.target.dataset.key))refresh()
  else if(ev.target.type==='number'&&owner())ev.target.value=+owner()[ev.target.dataset.key].toFixed(2)
 }
 bar.onclick=ev=>{
  const b=ev.target.closest('button')
  if(!b)return
  const k=b.dataset.add
  pen=k==='draw'?!pen:false
  if(k==='draw'){sel=-1;refresh()}
  else if(k==='image')q('Photo').click()
  else if(k)add(k)
  else{
   const [from,to]=b===q('Undo')?[undo,redo]:[redo,undo]
   if(!from.length)return
   to.push(snapshot())
   const state=from.pop();tools=state.tools;sel=state.sel
   if(owner()?.page!==page().n)sel=-1
   changed();refresh()
  }
 }
 q('Photo').onchange=async ev=>{
  const file=ev.target.files[0],startPage=page().n;ev.target.value=''
  if(!file)return
  try{
   if(file.size>8e6||!/^image\/(png|webp|jpeg)$/.test(file.type))throw Error('Pilih JPG, PNG atau WebP hingga 8 MB.')
   const bmp=await createImageBitmap(file),ratio=bmp.width/bmp.height,scale=Math.min(1,2200/Math.max(bmp.width,bmp.height))
   const c=canvas(Math.max(1,Math.round(bmp.width*scale)),Math.max(1,Math.round(bmp.height*scale)))
   c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);bmp.close()
   const blob=await encode(c),bytes=new Uint8Array(await blob.arrayBuffer())
   if(valid()&&startPage===page().n)add('image',{ratio,src:c.toDataURL(),bytes})
  }catch(ex){error(ex.message)}
 }
 function loc(ev){
  const r=svg.getBoundingClientRect(),{w,h}=page()
  return [clamp((ev.clientX-r.left)/r.width*w,w),clamp((ev.clientY-r.top)/r.height*h,h)]
 }
 svg.onpointerdown=ev=>{
  if(gesture||ev.button!==0)return
  const el=ev.target.closest('[data-idx]'),[x,y]=loc(ev)
  sel=!pen&&el?+el.dataset.idx:-1
  if(!pen&&!el){refresh();return}
  svg.setPointerCapture(ev.pointerId)
  gesture={id:ev.pointerId,x,y,resize:!!ev.target.dataset.handle,start:{...owner()},old:snapshot(),points:pen?[[x,y]]:null}
  paint()
 }
 svg.onpointermove=ev=>{
  const d=gesture
  if(!d||d.id!==ev.pointerId)return
  const [x,y]=loc(ev),a=owner()
  if(d.points){
   d.points.push([x,y])
   let path=svg.querySelector('#inkStroke')
   if(!path){svg.insertAdjacentHTML('beforeend',`<polyline id="inkStroke" fill="none" stroke="${penColor}" stroke-width="${penWidth}"/>`);path=svg.lastChild}
   path.setAttribute('points',d.points.join(' '))
  }else{
   if(d.resize){a.w=d.start.w+x-d.x;a.h=d.start.h+y-d.y}
   else{a.x=d.start.x+x-d.x;a.y=d.start.y+y-d.y}
   constrain(a);d.moved=true;paint()
  }
 }
 svg.onpointerup=svg.onpointercancel=ev=>{
  if(!gesture||gesture.id!==ev.pointerId)return
  const d=gesture;gesture=null
  if(d.points?.length>1){
   const xs=d.points.map(p=>p[0]),ys=d.points.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys)
   const w=Math.max(8,Math.max(...xs)-x),h=Math.max(4,Math.max(...ys)-y)
   add('draw',{x,y,w,h,points:d.points.map(([a,b])=>[(a-x)/w,(b-y)/h])})
  }else if(d.moved)record(d.old)
  refresh()
 }
 return {data,render(){sel=-1;gesture=null;refresh()}}
}
