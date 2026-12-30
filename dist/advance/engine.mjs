import {vectorFile} from '../art/export.mjs'

const clamp=n=>Math.max(0,Math.min(1,n))
function canvas(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 const ctx=c.getContext('2d',{willReadFrequently:true})
 if(!ctx)throw Error('Memori tidak cukup. Coba gambar yang lebih kecil.')
 ctx.imageSmoothingQuality='high'
 return ctx
}
function draw(img,w,h){
 const c=canvas(w,h)
 c.drawImage(img,0,0,w,h)
 return c
}
function fit(img,max){
 const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height,k=Math.min(1,max/Math.max(w,h))
 return draw(img,Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)))
}
export function thumbnail(img){
 const c=fit(img,384)
 c.globalCompositeOperation='destination-over'
 c.fillStyle='white'
 c.fillRect(0,0,c.canvas.width,c.canvas.height)
 return c.canvas.toDataURL('image/jpeg',.8)
}
const pixels=c=>c.getImageData(0,0,c.canvas.width,c.canvas.height)
function worker(path,data,transfer,{signal,progress}){
 signal.throwIfAborted()
 return new Promise((resolve,reject)=>{
  const w=new Worker(path,path.endsWith('.mjs')?{type:'module'}:{})
  function finish(fn,value){
   signal.removeEventListener('abort',stop)
   w.terminate()
   fn(value)
  }
  function stop(){finish(reject,signal.reason)}
  signal.addEventListener('abort',stop,{once:true})
  w.onerror=()=>finish(reject,Error('Mesin gambar gagal dimuat. Perbarui browser dan coba lagi.'))
  w.onmessage=({data:d})=>{
   if(d.error)finish(reject,Error(d.error))
   else if(d.label)progress(d.label,d.value)
   else finish(resolve,d)
  }
  w.postMessage(data,transfer)
 })
}
async function detect(c,id,job){
 const img=await createImageBitmap(c.canvas)
 return (await worker('/ai/worker.js',{id,img},[img],job)).result
}
function tones(c,p,amount=1){
 const image=pixels(c),d=image.data
 const contrast=1+p.contrast*amount/100,saturation=1+p.saturation*amount/100,warm=p.warmth*amount*.65
 for(let i=0;i<d.length;i+=4){
  const y=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]
  for(let k=0;k<3;k++)d[i+k]=128+(y-128+(d[i+k]-y)*saturation)*contrast+(1-k)*warm
 }
 c.putImageData(image,0,0)
}
function scratches(c,strength){
 const {width:w,height:h}=c.canvas,img=pixels(c),d=img.data,src=d.slice()
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=4*(w*y+x)
  for(const step of [4,w*4]){
   const a=i-step,b=i+step
   const gray=j=>(src[j]+2*src[j+1]+src[j+2])/4
   if(Math.abs(gray(a)-gray(b))<17&&Math.abs(gray(i)-gray(a))>72){
    for(let k=0;k<3;k++)d[i+k]=src[i+k]*(1-strength)+strength*(src[a+k]+src[b+k])/2
    break
   }
  }
 }
 c.putImageData(img,0,0)
}
async function neural(img,opt,job){
 const {tool,choice,level,plan,x,y}=opt
 const up=tool==='image-upscale',dtf=tool==='dtf-enhance'
 const src=fit(img,up?1248:dtf?832:1040)
 const auto=choice==='Otomatis'
 const model=up&&(['Ilustrasi','Teks & logo'].includes(choice)||auto&&plan.kind!=='photo')?'anime':'general'
 const issue=auto?plan.issue:choice
 if(!up&&!dtf&&(issue==='Goresan'||issue==='scratches'))scratches(src,level)
 const faded=!up&&!dtf&&(issue==='Warna pudar'||issue==='faded')
 const image=pixels(src),scale=up&&opt.scale>=4?4:2
 const {image:high}=await worker('/art/neural.js',{model,src:image,scale,strength:.25+.75*level},[image.data.buffer],job)
 const out=canvas(high.width,high.height)
 out.putImageData(high,0,0)
 if(dtf)await isolate(src,job,level,choice,plan)
 out.globalCompositeOperation='destination-in'
 out.drawImage(src.canvas,0,0,high.width,high.height)
 out.globalCompositeOperation='source-over'
 if(!up&&!dtf){
  const base=draw(img,x,y)
  base.globalAlpha=level
  base.drawImage(out.canvas,0,0,x,y)
  base.globalAlpha=1
  tones(base,{...plan,contrast:plan.contrast+(faded?18:4),saturation:plan.saturation+(faded?25:2)},level)
  return base
 }
 tones(out,{...plan,contrast:plan.contrast+(dtf?9:2),saturation:plan.saturation+(dtf?9:0)},level)
 return high.width===x&&high.height===y?out:draw(out.canvas,x,y)
}
// Preserve existing transparency. For flat fabric, flood only pixels connected to the border.
async function isolate(c,job,amount,fabric,plan){
 const img=pixels(c),{data:d,width:w,height:h}=img,n=w*h
 let clear=0
 for(let i=3;i<d.length;i+=4)if(d[i]<32)clear++
 if(clear>n*.01)return
 if(fabric){
  const samples=[]
  for(let j=0;j<w;j++)samples.push(j,n-w+j)
  for(let j=0;j<h;j++)samples.push(j*w,j*w+w-1)
  const bg=[0,1,2].map(k=>samples.map(i=>d[4*i+k]).sort((a,b)=>a-b)[samples.length>>1])
  const delta=i=>Math.max(...bg.map((v,k)=>Math.abs(v-d[4*i+k])))
  const t=({Gelap:46,Terang:30,Berwarna:36})[fabric]+amount*12
  if(samples.filter(i=>delta(i)<t).length>samples.length*.76){
   const q=new Uint32Array(n),seen=new Uint8Array(n)
   let end=0
   function add(i){
    if(seen[i])return
    seen[i]=1
    const dif=delta(i)
    if(dif<t+14){
     d[4*i+3]*=clamp((dif-t)/14)
     if(dif<t+7)q[end++]=i
    }
   }
   samples.forEach(add)
   for(let j=0;j<end;j++){
    const i=q[j]
    if(i%w)add(i-1)
    if(i%w<w-1)add(i+1)
    if(i>=w)add(i-w)
    if(i<n-w)add(i+w)
   }
   if(end<n*.98){c.putImageData(img,0,0);return}
  }
 }
 const {mask}=await detect(c,'u2',job)
 const m=draw(mask,w,h)
 mask.close()
 const alpha=pixels(m).data
 const slope=1.1+amount*3+plan.edge/100
 const pivot=fabric==='Terang'?.54:fabric==='Gelap'?.42:.48
 for(let i=3;i<d.length;i+=4)d[i]*=clamp((alpha[i]/255-pivot)*slope+.5)
 c.putImageData(img,0,0)
}
const colors={
 'Pastel':['#fff0d9','#ecdfff'],'Putih bersih':['#fff','#fff'],'Gelap':['#565862','#101117'],
 'Tekstur alami':['#ecdfcb','#baa489'],'Hangat':['#fff4d0','#d68b64'],'Minimalis':['#fafafa','#cfdbec'],
 'Tropis':['#e3ef94','#408678'],'Urban':['#acb7c9','#48455d']
}
async function studio(img,opt,job){
 const {x,y,level,choice,plan,tool}=opt
 const c=draw(img,x,y)
 const product=tool==='product-studio'
 await isolate(c,job,product ? .5 : level,null,plan)
 tones(c,plan)
 const out=canvas(x,y),right=plan.light==='right'
 const g=out.createLinearGradient(right?x:0,0,right?0:x,y)
 colors[choice].forEach((s,i)=>g.addColorStop(i,s))
 out.fillStyle=g;out.fillRect(0,0,x,y)
 if(choice==='Tekstur alami'){
  const paper=pixels(out)
  for(let i=0;i<paper.data.length;i+=4){
   const v=Math.random()*11-5
   for(let k=0;k<3;k++)paper.data[i+k]+=v
  }
  out.putImageData(paper,0,0)
 }
 out.shadowColor='rgba(20,16,26,'+level*(product ? .62 : .34)+')'
 out.shadowOffsetY=y*.025;out.shadowOffsetX=(right?-1:1)*x*.016
 out.shadowBlur=Math.max(3,Math.min(x,y)*.055)
 out.drawImage(c.canvas,0,0)
 return out
}
function extend(img,{x,y,plan,level}){
 const w=img.naturalWidth,h=img.naturalHeight,ox=Math.floor((x-w)/2),oy=Math.floor((y-h)/2)
 const out=canvas(x,y)
 // Mirror edges until the canvas is covered, soften only the new margins.
 const thumb=fit(img,1440)
 const tw=thumb.canvas.width,th=thumb.canvas.height
 const tile=canvas(tw*2,th*2)
 for(const sx of [1,-1])for(const sy of [1,-1]){
  tile.setTransform(sx,0,0,sy,sx===1?0:2*tw,sy===1?0:2*th)
  tile.drawImage(thumb.canvas,0,0)
 }
 out.translate(ox,oy)
 const pattern=out.createPattern(tile.canvas,'repeat')
 pattern.setTransform(new DOMMatrix().scale(w/tw,h/th))
 out.fillStyle=pattern
 out.fillRect(-ox,-oy,x,y)
 out.resetTransform()
 tile.canvas.width=1
 const blur=Math.min(48,Math.max(1,Math.min(x,y)*level*.075*(1.2-plan.edge/250)))
 const margin=fit(out.canvas,1280)
 tones(margin,plan)
 out.filter='blur('+blur+'px)'
 out.drawImage(margin.canvas,-blur*3,-blur*3,x+6*blur,y+6*blur)
 out.filter='none'
 out.clearRect(ox,oy,w,h)
 out.drawImage(img,ox,oy)
 return out
}
async function portrait(img,opt,job){
 const {x,y,level,choice,plan}=opt
 const c=draw(img,x,y),sample=fit(img,640)
 const {faces}=await detect(sample,'face',job)
 const blurred=canvas(x,y)
 blurred.filter='blur('+Math.max(1,Math.min(x,y)*.006)+'px)'
 blurred.drawImage(c.canvas,0,0)
 const layer=pixels(blurred).data,orig=pixels(c),d=orig.data
 const k=x/sample.canvas.width
 for(const face of faces){
  const cx=(face.originX+face.width*.5)*k,cy=(face.originY+face.height*.48)*k,rx=face.width*.55*k,ry=face.height*.68*k
  for(let j=Math.max(0,Math.floor(cy-ry));j<Math.min(y,cy+ry);j++)for(let i=Math.max(0,Math.floor(cx-rx));i<Math.min(x,cx+rx);i++){
   const idx=4*(j*x+i)
   const edge=Math.abs(layer[idx+1]-d[idx+1])
   const blend=level*clamp((1-((i-cx)/rx)**2-((j-cy)/ry)**2)*3)*clamp(1-edge/24)
   for(let a=idx;a<idx+3;a++)d[a]+=blend*((layer[a]-d[a])*.72+5)
  }
 }
 c.putImageData(orig,0,0)
 tones(c,{...plan,contrast:plan.contrast+({Natural:0,Editorial:12,Studio:5,Sinematik:16})[choice],warmth:plan.warmth+(choice==='Studio'?5:0),saturation:plan.saturation-(choice==='Sinematik'?15:0)},level)
 return c
}

async function logo(img,opt,job){
 const src=fit(img,1440)
 tones(src,opt.plan)
 const data=pixels(src)
 const vector=await worker('/art/vector.mjs',{src:data,mode:'spline',speckle:Math.round(opt.level*10),
  colors:parseInt(opt.choice)||opt.plan.colors,white:false},[data.data.buffer],job)
 const out=canvas(opt.x,opt.y)
 out.scale(opt.x/vector.w,opt.y/vector.h)
 for(const {segments,color} of vector.paths){
  out.fillStyle=color
  out.fill(new Path2D(segments.map(([op,...a])=>op+a.join(' ')).join('')),'evenodd')
 }
 const blob=opt.ext==='png'?null:await vectorFile(vector,opt.x*25.4/96,opt.ext)
 return {out,blob}
}
// Set PNG print density without changing pixel dimensions.
async function density(blob,dpi){
 const chunk=new Uint8Array(21),view=new DataView(chunk.buffer)
 view.setUint32(0,9)
 chunk.set([112,72,89,115],4)
 for(const offset of [8,12])view.setUint32(offset,Math.round(dpi/.0254))
 chunk[16]=1
 let crc=-1
 for(let i=4;i<17;i++){
  crc^=chunk[i]
  for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
 }
 view.setUint32(17,~crc)
 let pos=33
 const parts=[blob.slice(0,pos),chunk]
 const original=new DataView(await blob.arrayBuffer())
 while(pos+12<=original.byteLength){
  const end=pos+12+original.getUint32(pos)
  if(original.getUint32(pos+4)!==0x70485973)parts.push(blob.slice(pos,end))
  pos=end
 }
 return new Blob(parts,{type:'image/png'})
}
async function encode(out,{ext,dpi}){
 const type=ext==='jpg'?'image/jpeg':'image/'+ext
 if(ext==='jpg'){
  out.globalCompositeOperation='destination-over'
  out.fillStyle='#fff';out.fillRect(0,0,out.canvas.width,out.canvas.height)
 }
 const blob=await new Promise(resolve=>out.canvas.toBlob(resolve,type,.95))
 if(!blob||blob.type!==type)throw Error('Format gagal dibuat. Coba PNG atau kurangi ukuran.')
 return dpi?density(blob,dpi):blob
}
export function checkSize({tool,x,y},img){
 if(!x||!y||x*y>16000000||Math.max(x,y)>8192)throw Error('Hasil maksimal 16 megapiksel dan 8.192 px per sisi. Kurangi skala, lebar, DPI, atau ukuran gambar.')
 if(tool==='image-upscale'&&Math.max(img.naturalWidth,img.naturalHeight)>1248)throw Error('Pilih gambar dengan sisi terpanjang hingga 1.248 px untuk upscale AI.')
}
export async function render(img,opt,job){
 const {tool}=opt
 checkSize(opt,img)
 job.signal.throwIfAborted()
 job.progress('Menyiapkan gambar',0)
 let out,blob
 if(['image-upscale','dtf-enhance','image-restoration'].includes(tool))out=await neural(img,opt,job)
 else if(['product-studio','background-replace'].includes(tool))out=await studio(img,opt,job)
 else if(tool==='logo-rebuild')({out,blob}=await logo(img,opt,job))
 else if(tool==='portrait-retouch')out=await portrait(img,opt,job)
 else if(tool==='image-extend')out=extend(img,opt)
 else throw Error('Alat tidak dikenal.')
 job.signal.throwIfAborted()
 job.progress('Menyiapkan unduhan',.99)
 if(!blob)blob=await encode(out,opt)
 const preview=fit(out.canvas,1536).canvas
 out.canvas.width=1
 return {preview,blob}
}
