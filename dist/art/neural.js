// Disposable worker. Only versioned model files leave the application origin.
importScripts('/ai/models.js?v=redraw1')
const send=(label,value)=>postMessage({label,value})
const url=(bytes,type='text/javascript')=>URL.createObjectURL(new Blob([bytes],{type}))
const clip=(v,n)=>Math.min(n-1,Math.max(0,v))
const surface=(w,h)=>new OffscreenCanvas(w,h).getContext('2d')
const linear=Float64Array.from({length:256},(_,i)=>i<11?i/3294.6:((i/255+.055)/1.055)**2.4)
const gamma=x=>255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)
const invLab=v=>v>6/29?v*v*v:(v-16/116)*108/841
async function colorize(ort,net,src,strength){
 const {width:w,height:h,data:p}=src,n=512*512
 const small=surface(512,512),orig=surface(w,h)
 orig.putImageData(src,0,0)
 small.drawImage(orig.canvas,0,0,512,512)
 const gray=small.getImageData(0,0,512,512).data,buf=new Float32Array(n*3)
 for(let j=0;j<n;j++){
  const k=j*4
  buf[j]=buf[j+n]=buf[j+2*n]=gamma(.2126729*linear[gray[k]]+.7151522*linear[gray[k+1]]+.072175*linear[gray[k+2]])/255
 }
 send('Memprediksi warna dengan DDColor',.66)
 const result=await net.run({input:new ort.Tensor('float32',buf,[1,3,512,512])})
 const ab=result.output.data
 if(ab.length!==2*n||!ab.every(Number.isFinite))throw Error('Prediksi warna tidak valid.')
 send('Memadukan warna dengan luminans asli',.93)
 for(let y=0;y<h;y++){
  const v=clip((y+.5)*512/h-.5,512),top=Math.floor(v)*512,bottom=Math.min(top+512,n-512),dy=v%1
  for(let x=0;x<w;x++){
   const u=clip((x+.5)*512/w-.5,512),i=Math.floor(u),j=Math.min(i+1,511),dx=u-i
   const channel=k=>strength*((1-dy)*((1-dx)*ab[k+top+i]+dx*ab[k+top+j])+dy*((1-dx)*ab[k+bottom+i]+dx*ab[k+bottom+j]))
   const k=4*(y*w+x),Y=.2126729*linear[p[k]]+.7151522*linear[p[k+1]]+.072175*linear[p[k+2]]
   const fy=Y>.008856?Math.cbrt(Y):7.787*Y+16/116
   const X=.95047*invLab(fy+channel(0)/500),Z=1.08883*invLab(fy-channel(n)/200)
   p[k]=gamma(3.24045*X-1.53714*Y-.49853*Z)
   p[k+1]=gamma(-.96927*X+1.87601*Y+.041556*Z)
   p[k+2]=gamma(.05564*X-.20403*Y+1.05723*Z)
  }
 }
 return src
}
async function restore(ort,net,src,scale,strength){
 const {width:w,height:h,data:p}=src,step=104,pad=12,total=Math.ceil(w/step)*Math.ceil(h/step)
 const output=surface(w*scale,h*scale),original=surface(w,h),tile=surface(512,512)
 original.putImageData(src,0,0)
 const rgb=new Float32Array(128*128*3),image=new ImageData(512,512)
 let done=0
 for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
  send('Memulihkan bagian '+(++done)+' dari '+total,.55+.44*(done-1)/total)
  for(let v=0;v<128;v++)for(let u=0;u<128;u++){
   const k=4*(clip(v+y-pad,h)*w+clip(u+x-pad,w))
   for(let ch=0;ch<3;ch++)rgb[ch*16384+128*v+u]=p[k+ch]/255
  }
  const res=await net.run({[net.inputNames[0]]:new ort.Tensor('float32',rgb,[1,3,128,128])})
  const data=res[net.outputNames[0]].data
  for(let i=0;i<262144;i++){
   for(let ch=0;ch<3;ch++)image.data[4*i+ch]=255*data[ch*262144+i]
   image.data[4*i+3]=255
  }
  tile.putImageData(image,0,0)
  const a=Math.min(step,w-x),b=Math.min(step,h-y)
  output.drawImage(tile.canvas,4*pad,4*pad,4*a,4*b,x*scale,y*scale,a*scale,b*scale)
 }
 output.globalAlpha=1-strength
 output.drawImage(original.canvas,0,0,w*scale,h*scale)
 return output.getImageData(0,0,w*scale,h*scale)
}
async function prompt(files,ortURL,src,detail){
 const script=new TextDecoder().decode(files.asr).replace(/from"onnxruntime-(common|web)"/g,'from'+JSON.stringify(ortURL))
 const {env,Florence2ForConditionalGeneration,AutoProcessor,RawImage}=await import(url(script))
 env.allowRemoteModels=false;env.allowLocalModels=true;env.useBrowserCache=false;env.useCustomCache=true
 env.customCache={async match(path){
  const k='fl_'+String(path).split('/').pop().split('.')[0]
  if(Object.hasOwn(files,k))return new Response(files[k])
 },async put(){}}
 const repo='onnx-community/Florence-2-base-ft'
 const processor=await AutoProcessor.from_pretrained(repo)
 const model=await Florence2ForConditionalGeneration.from_pretrained(repo,{device:'wasm',dtype:'q8'})
 const img=new RawImage(src.data,src.width,src.height,4).rgb()
 const task=detail?'<MORE_DETAILED_CAPTION>':'<DETAILED_CAPTION>'
 const inputs=await processor(img,task)
 send('Membaca subjek, komposisi dan latar',.76)
 const ids=await model.generate({...inputs,max_new_tokens:detail?160:80,num_beams:1,do_sample:false})
 const text=processor.batch_decode(ids,{skip_special_tokens:true})[0].trim()
 if(!text)throw Error('Tidak ada deskripsi.')
 return text
}
onmessage=async({data:{model,src,scale,strength,detail}})=>{
 let stage='Unduhan'
 try{
  const files=await MintModels.load(model,t=>send('Menyiapkan berkas model · '+Math.round(t*100)+'%',t*.48))
  stage='Inferensi'
  send('Membuka '+MintModels.names[model],.50)
  const ortURL=url(files.ort),ort=await import(ortURL)
  ort.env.logLevel='error'
  ort.env.wasm.numThreads=1
  ort.env.wasm.wasmPaths={mjs:url(files.ortLoader),wasm:url(files.ortWasm,'application/wasm')}
  if(model==='florence')postMessage({text:await prompt(files,ortURL,src,detail)})
  else{
   const net=await ort.InferenceSession.create(new Uint8Array(files[model]),{executionProviders:['wasm']})
   const image=(model==='anime'||model==='restore'||model==='general')?await restore(ort,net,src,scale,strength):await colorize(ort,net,src,strength)
   postMessage({image},[image.data.buffer])
  }
 }catch(e){
  console.error(stage,e.message)
  postMessage({error:stage==='Unduhan'?'Unduhan model gagal. Periksa koneksi dan ruang penyimpanan.':'Pemrosesan AI gagal. Tutup tab lain atau coba perangkat dengan memori lebih besar.'})
 }
}
