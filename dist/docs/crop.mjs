export function cropper(q,changed){
 const svg=q('Layer'),box={left:5,right:5,top:5,bottom:5}
 const names={left:'Kiri',right:'Kanan',top:'Atas',bottom:'Bawah'}
 const entries=Object.keys(names)
 q('Props').innerHTML='<b>Margin yang dipotong (%)</b><div class="dc-pair">'+entries.map(k=>`<label>${names[k]}<input data-side="${k}" type="number" value="5" min="0" max="98" step=".1"></label>`).join('')+'</div><button class="dc-del" id="docReset">Kembalikan seluruh halaman</button><small>Tarik titik sudut atau geser area. Crop hanya menyembunyikan bagian luar. Jangan gunakan untuk menyensor data.</small>'
 const inputs=[...q('Props').querySelectorAll('input')]
 const clamp=(v,max,min=0)=>Math.max(min,Math.min(Number(v.toFixed(2)),max))
 function render(){
  const {left:x,top:y,right,bottom}=box,r=100-right,b=100-bottom
  svg.setAttribute('viewBox','0 0 100 100')
  svg.setAttribute('preserveAspectRatio','none')
  svg.innerHTML=`<path fill-rule="evenodd" d="M0 0H100V100H0Z M${x} ${y}H${r}V${b}H${x}Z" fill="#18132b88"/><rect data-hit="move" x="${x}" y="${y}" width="${r-x}" height="${b-y}" fill="transparent" stroke="#6741dc" vector-effect="non-scaling-stroke" stroke-width="2"/>`+
  [[x,y,'lt'],[r,y,'rt'],[x,b,'lb'],[r,b,'rb']].map(([u,v,k])=>`<ellipse data-hit="${k}" cx="${u}" cy="${v}" rx="${950/Math.max(120,svg.clientWidth)}" ry="${950/Math.max(120,svg.clientHeight)}" fill="#6741dc" stroke="white" stroke-width="2" vector-effect="non-scaling-stroke"/>`).join('')
 }
 function sync(){inputs.forEach(i=>i.value=box[i.dataset.side]);changed();render()}
 for(const t of inputs){
  t.oninput=()=>{
   const k=t.dataset.side,other=entries[entries.indexOf(k)^1]
   box[k]=clamp(+t.value,98-box[other]);changed();render()
  }
  t.onchange=sync
 }
 q('Reset').onclick=()=>{entries.forEach(k=>box[k]=0);sync()}
 let drag
 svg.onpointerdown=ev=>{
  if(drag)return
  svg.setPointerCapture(ev.pointerId)
  drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,hit:ev.target.dataset.hit||'move',a:{...box}}
 }
 svg.onpointermove=ev=>{
  if(!drag||drag.id!==ev.pointerId)return
  const {hit,a,x,y}=drag,dx=(ev.clientX-x)*100/svg.clientWidth,dy=(ev.clientY-y)*100/svg.clientHeight
  if(hit==='move'){
   const mx=clamp(dx,a.right,-a.left),my=clamp(dy,a.bottom,-a.top)
   Object.assign(box,{left:a.left+mx,right:a.right-mx,top:a.top+my,bottom:a.bottom-my})
  }else{
   if(hit[0]==='l')box.left=clamp(a.left+dx,98-a.right)
   else box.right=clamp(a.right-dx,98-a.left)
   if(hit[1]==='t')box.top=clamp(a.top+dy,98-a.bottom)
   else box.bottom=clamp(a.bottom-dy,98-a.top)
  }
  for(const k of entries)box[k]=+box[k].toFixed(2)
  sync()
 }
 svg.onpointercancel=svg.onpointerup=()=>drag=null
 return {data:()=>({margins:box}),render}
}
