importScripts('./models.js')
const send=(label,value)=>postMessage({label,value})
const asURL=(buffer,type='text/javascript')=>URL.createObjectURL(new Blob([buffer],{type}))
const surface=(w,h)=>new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true})
const clamp=x=>Math.min(1,Math.max(0,x))

async function media(id,files,img){
  const {FaceDetector,ImageSegmenter}=await import(asURL(files.vision))
  const engine={wasmLoaderPath:asURL(files.loader),wasmBinaryPath:asURL(files.visionWasm,'application/wasm')}
  const opts={baseOptions:{modelAssetBuffer:new Uint8Array(files[id])},runningMode:'IMAGE'}
  if(id==='face'){
    const net=await FaceDetector.createFromOptions(engine,{...opts,minDetectionConfidence:0.45})
    const faces=net.detect(img).detections.map(d=>d.boundingBox).filter(Boolean)
    net.close()
    if(!faces.length)throw Error('Wajah belum terdeteksi. Coba potret lebih dekat dengan cahaya merata.')
    return {faces}
  }
  const net=await ImageSegmenter.createFromOptions(engine,{...opts,outputConfidenceMasks:true,outputCategoryMask:false})
  const view=surface(256,256)
  view.drawImage(img,0,0,256,256)
  const result=net.segment(view.canvas)
  const foreground=result.confidenceMasks.at(-1)
  const data=foreground.getAsFloat32Array().slice()
  const mask=matte(data,foreground.width,foreground.height)
  result.close()
  net.close()
  return {mask}
}
function matte(data,w,h){
  const ctx=surface(w,h),image=ctx.createImageData(w,h)
  for(let i=0;i<data.length;i++)image.data[4*i+3]=255*clamp(data[i])
  ctx.putImageData(image,0,0)
  return ctx.canvas.transferToImageBitmap()
}
function input(ort,ctx,id){
  const {width:w,height:h}=ctx.canvas,n=w*h
  const raw=ctx.getImageData(0,0,w,h).data
  const values=new Float32Array(3*n)
  const mean=[.485,.456,.406],std=[.229,.224,.225]
  for(let c=0;c<3;c++)for(let i=0;i<n;i++){
    const x=raw[4*i+c]/255
    values[i+c*n]=id==='sr'?x:id==='mod'?2*x-1:(x-mean[c])/std[c]
  }
  return new ort.Tensor('float32',values,[1,3,h,w])
}
async function infer(net,ort,ctx,id){
  const t=input(ort,ctx,id)
  const key=net.outputNames[0]
  const result=await net.run({[net.inputNames[0]]:t},[key])
  const data=result[key].data
  t.dispose()
  return data
}
async function segment(net,ort,img,id){
  const ratio=512/Math.max(img.width,img.height)
  const dim=n=>id==='mod'?Math.max(32,Math.round(n*ratio/32)*32):320
  const w=dim(img.width),h=dim(img.height),ctx=surface(w,h)
  ctx.drawImage(img,0,0,w,h)
  const data=await infer(net,ort,ctx,id)
  if(id==='u2'){
    let min=1,max=0
    for(const v of data){min=Math.min(min,v);max=Math.max(max,v)}
    if(max-min<.01)throw Error('Objek kurang jelas. Coba foto dengan latar lebih kontras.')
    for(let i=0;i<data.length;i++)data[i]=(data[i]-min)/(max-min)
  }
  return {mask:matte(data,w,h)}
}
// Each tile includes a reflected 8px halo. Discard that border after inference.
async function upscale(net,ort,img){
  const {width:w,height:h}=img
  const side=64,pad=8,step=side-2*pad,out=side*2
  const dest=surface(2*w,2*h),tile=surface(side,side)
  const source=surface(w,h)
  source.drawImage(img,0,0)
  const src=source.getImageData(0,0,w,h).data
  const reflect=(v,n)=>{const p=((v%(2*n))+2*n)%(2*n);return p<n?p:2*n-1-p}
  const block=tile.createImageData(side,side),high=tile.createImageData(out,out)
  const total=Math.ceil(w/step)*Math.ceil(h/step)
  let count=0
  for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
    for(let j=0;j<side;j++)for(let i=0;i<side;i++){
      const p=4*(reflect(y+j-pad,h)*w+reflect(x+i-pad,w))
      block.data.set(src.subarray(p,p+4),4*(j*side+i))
    }
    tile.putImageData(block,0,0)
    const data=await infer(net,ort,tile,'sr')
    for(let i=0;i<out*out;i++){
      for(let c=0;c<3;c++)high.data[4*i+c]=255*data[c*out*out+i]
      high.data[4*i+3]=255
    }
    dest.putImageData(high,2*(x-pad),2*(y-pad),2*pad,2*pad,2*step,2*step)
    send('Memperbesar bagian '+(++count)+' dari '+total,count/total)
  }
  dest.globalCompositeOperation='destination-in'
  dest.drawImage(img,0,0,w*2,h*2)
  return {image:dest.canvas.transferToImageBitmap()}
}
async function onnx(id,files,img){
  const ort=await import(asURL(files.ort))
  ort.env.wasm.wasmPaths={mjs:asURL(files.ortLoader),wasm:asURL(files.ortWasm,'application/wasm')}
  ort.env.wasm.numThreads=1
  const net=await ort.InferenceSession.create(new Uint8Array(files[id]),{executionProviders:['wasm']})
  send('Memproses gambar',0)
  try{return await (id==='sr'?upscale(net,ort,img):segment(net,ort,img,id))}
  finally{await net.release()}
}
onmessage=async({data:{id,img}})=>{
  try{
    const files=await MintModels.load(id,n=>send('Menyiapkan model',n))
    send('Membaca gambar',0)
    const result=await (files.vision?media:onnx)(id,files,img)
    postMessage({result},[result.mask||result.image].filter(Boolean))
  }catch(e){
    const message=/^(Wajah|Objek|Unduhan)/.test(e.message)?e.message:'Model gagal berjalan. Coba browser terbaru dengan WebAssembly dan akselerasi grafis.'
    console.error('AI worker:',e.message?.slice(0,200))
    postMessage({error:message})
  }finally{img.close()}
}
