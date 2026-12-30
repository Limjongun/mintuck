// Render at the requested output size, independently from the on-screen zoom.
export function canvas(w,h){
 if(!(w>0&&h>0&&w*h<=16e6&&Math.max(w,h)<=8192))throw Error('Gambar terlalu besar. Pilih DPI lebih rendah atau halaman lain.')
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c
}
export function encode(c,type='png',quality=.92){
 return new Promise((ok,fail)=>c.toBlob(b=>b?ok(b):fail(Error('Memori gambar tidak cukup. Kurangi resolusi.')),type==='jpg'?'image/jpeg':'image/png',quality))
}
export async function raster(page,dpi,format,quality,watch){
 const v=page.getViewport({scale:dpi/72})
 const c=canvas(Math.round(v.width),Math.round(v.height))
 try{
  const task=page.render({canvasContext:c.getContext('2d'),viewport:v,background:'white'})
  watch(task)
  await task.promise
  return await encode(c,format,quality)
 }finally{c.width=0;watch(null)}
}
// A DCT stream is already a JPEG. Never re-encode it when its raw bytes
// describe the complete image. Soft masks and other encodings need decoding.
function jpeg(img,doc,engine){
 const m=/^(\d+)R(\d*)$/.exec(String(img.ref))
 if(!m)return
 const obj=doc.context.lookup(engine.PDFRef.of(+m[1],Number(m[2])))
 if(!obj?.dict)return
 const get=k=>obj.dict.get(engine.PDFName.of(k))
 if(get('SMask')||get('Mask')||!/^\/DCTDecode$/.test(String(get('Filter'))))return
 const b=obj.contents
 if(b?.[0]===255&&b[1]===216)return new Blob([b],{type:'image/jpeg'})
}
async function pixels(img,crop){
 const {width:w,height:h,bitmap,data,kind}=img
 const c=canvas(crop?.w||w,crop?.h||h),g=c.getContext('2d')
 if(bitmap)g.drawImage(bitmap,0,0)
 else{
  const box=g.createImageData(c.width,c.height),rgba=box.data
  if(!data||![1,2,3].includes(kind))throw Error('Format piksel tidak didukung.')
  if(kind===3&&!crop)rgba.set(data)
  else for(let y=0,k=0;y<c.height;y++)for(let x=0;x<c.width;x++,k+=4){
   const sx=x+(crop?.x||0),sy=y+(crop?.y||0),i=sy*w+sx
   if(kind===1){
    const mask=data[sy*Math.ceil(w/8)+(sx>>3)]&(128>>(sx&7))
    rgba[k]=rgba[k+1]=rgba[k+2]=mask?255:0
   }else{
    const j=i*(kind===2?3:4)
    rgba[k]=data[j];rgba[k+1]=data[j+1];rgba[k+2]=data[j+2]
   }
   rgba[k+3]=kind===3?data[i*4+3]:255
  }
  g.putImageData(box,0,0)
 }
 try{return await encode(c)}finally{c.width=0}
}
export async function extract(page,reader,doc,engine,accept,check){
 const ops=reader.OPS,{fnArray,argsArray}=await page.getOperatorList({annotationMode:reader.AnnotationMode.DISABLE})
 const seen=new Set()
 let skipped=0
 for(let i=0;i<fnArray.length;i++){
  check()
  const fn=fnArray[i],args=argsArray[i]
  let img,parts=[null]
  if(fn===ops.paintImageXObject||fn===ops.paintImageXObjectRepeat){
   const id=args[0]
   if(seen.has(id))continue
   seen.add(id)
   const objects=id.startsWith('g_')?page.commonObjs:page.objs
   img=await new Promise(resolve=>objects.get(id,resolve))
  }else if(fn===ops.paintInlineImageXObject)img=args[0]
  else if(fn===ops.paintInlineImageXObjectGroup){img=args[0];parts=args[1]}
  else continue
  if(!img){skipped++;continue}
  for(const part of parts){
   check()
   let blob
   try{blob=(!part&&jpeg(img,doc,engine))||await pixels(img,part)}
   catch{skipped++;continue}
   await accept(blob,part?.w||img.width,part?.h||img.height)
  }
 }
 return skipped
}
