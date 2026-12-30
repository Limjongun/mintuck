export async function preview(file,ui,page){
 const {canvas,worker,release,decode}=ui
 const bytes=await file.arrayBuffer()
 const head=new TextDecoder('latin1').decode(bytes.slice(0,4096))
 if(head.slice(0,1024).includes('%PDF-')){
  await import('../ai/ocr-compat.mjs')
  const js=await import('../pdf.min.mjs')
  js.GlobalWorkerOptions.workerSrc=new URL('../ai/ocr-pdf-worker.mjs',import.meta.url).href
  const job=js.getDocument({data:bytes,isEvalSupported:false,useSystemFonts:true,stopAtErrors:true,maxImageSize:40000000})
  release(()=>job.destroy())
  try{
   const pdf=await job.promise,idx=Math.min(pdf.numPages,page),item=await pdf.getPage(idx)
   const v=item.getViewport({scale:1}),vp=item.getViewport({scale:Math.min(3,2400/Math.max(v.width,v.height))})
   const out=canvas(Math.ceil(vp.width),Math.ceil(vp.height))
   await item.render({canvasContext:out.getContext('2d'),viewport:vp}).promise
   return {out,note:'AI kompatibel PDF · Halaman '+idx+' dari '+pdf.numPages,pages:pdf.numPages}
  }catch{throw Error('Bagian PDF tidak terbaca atau terlindungi sandi. Simpan ulang dengan opsi PDF Compatible File.')}
  finally{await job.destroy()}
 }
 if(head.startsWith('%!PS')||new DataView(bytes).getUint32(0)===0xc5d0d3c6){
  const box=head.match(/%%(?:HiRes)?BoundingBox:\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/)
  const side=box?Math.max(box[3]-box[1],box[4]-box[2]):1000
  if(!Number.isFinite(side)||side<1||side>50000)throw Error('Batas halaman EPS di luar jangkauan.')
  const {png}=await worker('postscript.js',{bytes,dpi:Math.min(180,Math.floor(144000/side))},[bytes],45000)
  return {out:await decode(new Blob([png],{type:'image/png'}),2400),note:'PostScript · Halaman pertama'}
 }
 if(/\.(eps|ai|pdf)$/i.test(file.name))throw Error('Gunakan AI kompatibel PDF atau EPS PostScript.')
 const {default:Raw}=await import('../docs/generated/raw/index.js')
 const raw=new Raw()
 release(()=>raw.dispose())
 try{
  await raw.open(new Uint8Array(bytes),{halfSize:true,useCameraWb:true,outputBps:8})
  const {width:w,height:h,bits,colors,data}=await raw.imageData()
  if(bits!==8||colors<1||w*h*colors>data.length)throw Error()
  const out=canvas(w,h),ctx=out.getContext('2d'),img=ctx.createImageData(w,h)
  for(let i=0,j=0;j<data.length&&i<img.data.length;i+=4,j+=colors){
   for(let c=0;c<3;c++)img.data[i+c]=data[j+(colors>=3?c:0)]
   img.data[i+3]=255
  }
  ctx.putImageData(img,0,0)
  return {out,note:'LibRaw · Setengah resolusi kamera'}
 }catch{
  try{
   const thumb=await raw.thumbnailData()
   if(thumb?.data)return {out:await decode(new Blob([thumb.data],{type:'image/jpeg'}),2400),note:'Hanya JPEG tertanam · RAW tidak didukung'}
  }catch{}
  throw Error('RAW kamera ini belum dapat dibaca atau terlalu besar. Coba DNG.')
 }finally{raw.dispose()}
}
