import {readPsd,writePsd} from '../docs/generated/psd.mjs'
import {png} from './export.mjs'
const blends={'normal':'source-over','multiply':'multiply','screen':'screen','overlay':'overlay','darken':'darken','lighten':'lighten','soft light':'soft-light','difference':'difference'}
export async function layers(file,ui){
 const {canvas,decode,stage,tools,action,fail,clear,alive}=ui
 const bytes=await file.arrayBuffer()
 if(bytes.byteLength<26)throw Error('Dokumen terlalu pendek.')
 const view=new DataView(bytes),h=view.getUint32(14),w=view.getUint32(18)
 if(view.getUint32(0)!==0x38425053||view.getUint16(4)!==1||view.getUint16(22)!==8||view.getUint16(24)!==3)throw Error('Pilih PSD RGB 8-bit. PSB dan CMYK belum didukung.')
 if(!w||!h||w*h>12000000||Math.max(w,h)>8192)throw Error('Kanvas melebihi batas 12 MP atau 8.192 piksel.')
 const psd=readPsd(bytes,{skipThumbnail:true,skipLinkedFilesData:true,skipLayerImageData:false})
 const stack=[],out=canvas(w,h),ctx=out.getContext('2d')
 let selected,drag
 function walk(items,opacity=1,hidden=false){
  for(const item of items){
   const alpha=opacity*(item.opacity??1),hide=!!(item.hidden||hidden)
   if(item.children?.length)walk(item.children,alpha,hide)
   else if(item.canvas)stack.push({name:item.name||'Layer',canvas:item.canvas,left:item.left||0,top:item.top||0,hidden:hide,opacity:alpha,blendMode:Object.hasOwn(blends,item.blendMode)?item.blendMode:'normal'})
  }
 }
 walk(psd.children||[])
 if(!stack.length&&psd.canvas)walk([{name:'Gambar gabungan',canvas:psd.canvas}])
 if(!stack.length)throw Error('Tidak ada layer piksel.')
 const panel=document.createElement('div')
 panel.className='layerPanel'
 panel.innerHTML=`<div class="artLine"><b>Layer</b><label class="artBtn">+ Gambar<input hidden type="file" accept="image/png,image/jpeg"></label></div>
 <div class="layerList"></div>
 <label>Nama layer<input data-prop="name" maxlength="100"></label>
 <div class="artLine"><label>Posisi X<input type="number" data-prop="left"></label><label>Posisi Y<input type="number" data-prop="top"></label></div>
 <label>Opasitas <output></output><input type="range" min="0" max="100" data-prop="opacity"></label>
 <label>Mode campur<select data-prop="blendMode">${Object.keys(blends).map(m=>'<option>'+m+'</option>').join('')}</select></label>
 <div class="artLine"><button>Naik</button><button>Turun</button><button>Salin</button><button>Hapus</button></div>
 <small>Geser layer aktif di kanvas atau ubah koordinatnya. Unduh salinan untuk menyimpan perubahan.</small>`
 const $=s=>panel.querySelector(s)
 function draw(){
  ctx.clearRect(0,0,w,h)
  for(const item of stack)if(!item.hidden){
   ctx.globalAlpha=item.opacity
   ctx.globalCompositeOperation=blends[item.blendMode]
   ctx.drawImage(item.canvas,item.left,item.top)
  }
  $('output').textContent=Math.round(selected.opacity*100)+'%'
 }
 function choose(item){
  selected=item
  $('.layerList').replaceChildren(...[...stack].reverse().map(layer=>{
   const line=document.createElement('div'),eye=document.createElement('button'),name=document.createElement('button')
   line.className='artLine'
   eye.innerHTML=icon(layer.hidden?'EyeOff':'Eye')
   eye.setAttribute('aria-label',(layer.hidden?'Tampilkan ':'Sembunyikan ')+layer.name)
   eye.onclick=()=>{layer.hidden=!layer.hidden;choose(layer)}
   name.textContent=layer.name
   name.setAttribute('aria-pressed',String(selected===layer))
   name.onclick=()=>choose(layer)
   line.append(eye,name)
   return line
  }))
  for(const control of panel.querySelectorAll('[data-prop]')){
   const k=control.dataset.prop
   control.value=k==='opacity'?Math.round(item[k]*100):item[k]
   control.oninput=()=>{
    item[k]=k==='opacity'?+control.value/100:control.type==='number'?Math.min(32000,Math.max(-32000,Math.round(+control.value))):control.value
    if(k==='name')$('[aria-pressed=true]').textContent=item.name
    draw()
   }
  }
  const i=stack.indexOf(item),[up,down,copy,del]=panel.querySelectorAll(':scope>.artLine>button')
  up.disabled=i===stack.length-1;down.disabled=i===0;del.disabled=stack.length===1
  function move(n){stack.splice(i,1);stack.splice(i+n,0,item);choose(item)}
  up.onclick=()=>move(1);down.onclick=()=>move(-1)
  copy.onclick=()=>{if(stack.length>=100)return fail('Batas 100 layer.');const next={...item,name:item.name+' salinan'};stack.splice(i+1,0,next);choose(next)}
  del.onclick=()=>{stack.splice(i,1);choose(stack[Math.min(i,stack.length-1)])}
  draw()
 }
 $('input[type=file]').onchange=async e=>{
  try{
   const pick=e.target.files[0]
   if(!pick)return
   if(stack.length>=100)throw Error('Batas 100 layer.')
   const img=await decode(pick,Math.max(w,h))
   if(!alive())return
   walk([{name:pick.name,canvas:img,left:Math.round((w-img.width)/2),top:Math.round((h-img.height)/2)}])
   choose(stack.at(-1))
  }catch(e){fail(e.message)}
 }
 out.style.touchAction='none';out.style.cursor='move'
 out.onpointerdown=e=>{out.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,l:selected.left,t:selected.top}}
 out.onlostpointercapture=()=>drag=null
 out.onpointermove=e=>{
  if(!drag)return
  const r=out.getBoundingClientRect()
  $('[data-prop=left]').value=selected.left=Math.round(drag.l+(e.clientX-drag.x)*w/r.width)
  $('[data-prop=top]').value=selected.top=Math.round(drag.t+(e.clientY-drag.y)*h/r.height)
  draw()
 }
 if(!alive())return
 clear()
 stage(out)
 tools.append(panel)
 choose(stack.at(-1))
 action('Simpan PSD','psd',()=>new Blob([writePsd({width:w,height:h,canvas:out,children:stack})],{type:'image/vnd.adobe.photoshop'}))
 action('Unduh PNG','png',()=>png(out))
 return w+' × '+h+' px · Layer piksel'
}
