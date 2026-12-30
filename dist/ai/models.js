// Shared manifest for the editor, cache manager and dedicated classic worker.
const MintModels = (() => {
  const mp = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/'
  const ort = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/'
  const g = 'https://storage.googleapis.com/mediapipe-models/'
  const hf = 'https://huggingface.co/'
  const assets = {
    face: [g+'face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',229746,'b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f'],
    selfie: [g+'image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite',249537,'191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b'],
    u2: [hf+'edgetools/u2netp/resolve/main/u2netp.onnx',4574861,'309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8'],
    mod: [hf+'Xenova/modnet/resolve/main/onnx/model_quantized.onnx',6632188,'92e49898c3e05a6d7a944fc67a8cb87c4aad754ffb6ebd949528c7d1105fee3a'],
    sr: [hf+'Xenova/swin2SR-lightweight-x2-64/resolve/main/onnx/model.onnx',8078888,'c2abbfe0cc8e685b5e11964970f8ebe3d24072e904fd5545a30ac31ec1e110db'],
    vision: [mp+'vision_bundle.mjs',137809,'3252b10e0fd26c4095e4b6ee545c1c898120b3a3813388ecd4876abe6f1399a9'],
    loader: [mp+'wasm/vision_wasm_internal.js',204284,'4a97e2520ba506c680ecd6ba6acfb146888afa0e2746d57f205352bc6ebb82eb'],
    visionWasm: [mp+'wasm/vision_wasm_internal.wasm',9574032,'f00ec4731faa23b3e714d00e88d4d10e2df5c0a427d3a2b4ae6e3526fdd14ef7'],
    ort: [ort+'ort.wasm.bundle.min.mjs',48273,'e53392ea5f0e654acf1866c16564b340661ed5d238f692c3c2bd40b940f924a2'],
    ortLoader: [ort+'ort-wasm-simd-threaded.mjs',20856,'30dd851d9c00622940500f71ddd2ff8820c5cb65270816080175b958705385a8'],
    ortWasm: [ort+'ort-wasm-simd-threaded.wasm',11210254,'71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4']
  }
  const names = {u2:'U²-NetP',mod:'MODNet Q8',sr:'Swin2SR 2×',face:'BlazeFace',selfie:'Selfie Segmenter'}
  const cacheName='minttuck-vision-v1'
  const keys=id=>[id,...(['face','selfie'].includes(id)?['vision','loader','visionWasm']:['ort','ortLoader','ortWasm'])]
  const path=k=>location.origin+'/ai/cache/'+assets[k][2]
  const size=ks=>ks.reduce((n,k)=>n+assets[k][1],0)
  const mb=n=>(n/1e6).toLocaleString('id-ID',{maximumFractionDigits:2})+' MB'
  async function storage(){try{return await caches.open(cacheName)}catch{return null}}
  async function info(){
    const cache=await storage(), saved=new Set((await cache?.keys().catch(()=>[])||[]).map(r=>r.url))
    const has=k=>saved.has(path(k))
    return {enabled:!!cache,has,needed:id=>size(keys(id).filter(k=>!has(k))),used:size(Object.keys(assets).filter(has))}
  }
  async function remove(id){
    if(!id)return caches.delete(cacheName)
    const cache=await storage()
    if(!cache)throw Error('Penyimpanan tidak tersedia.')
    await cache.delete(path(id))
    const rest=await info()
    if(!Object.keys(names).some(k=>rest.has(k)&&keys(k)[1]===keys(id)[1]))
      for(const k of keys(id).slice(1))await cache.delete(path(k))
  }
  async function valid(buf,k){
    if(buf.byteLength!==assets[k][1])return false
    const hash=await crypto.subtle.digest('SHA-256',buf)
    return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')===assets[k][2]
  }
  async function load(id,progress,signal){
    const cache=await storage(),buffers={},files=keys(id)
    let done=0
    for(const k of files){
      const [url,len]=assets[k]
      const cached=await cache?.match(path(k)).catch(()=>null)
      let buf=await cached?.arrayBuffer()
      if(!buf||!await valid(buf,k)){
        if(cached)await cache.delete(path(k))
        const timeout=new AbortController()
        const stop=()=>timeout.abort()
        signal?.addEventListener('abort',stop,{once:true})
        const timer=setTimeout(stop,120000)
        try{
          if(signal?.aborted)throw Error()
          const res=await fetch(url,{credentials:'omit',signal:timeout.signal,referrerPolicy:'no-referrer'})
          if(!res.ok)throw Error()
          const reader=res.body.getReader(),bytes=new Uint8Array(len)
          let pos=0
          while(true){
            const part=await reader.read()
            if(part.done)break
            bytes.set(part.value,pos)
            pos+=part.value.length
            progress((done+pos)/size(files))
          }
          if(pos!==len||!await valid(bytes.buffer,k))throw Error()
          buf=bytes.buffer
        }catch{throw Error('Unduhan gagal atau file tidak cocok. Periksa koneksi lalu coba lagi.')}
        finally{clearTimeout(timer);signal?.removeEventListener('abort',stop)}
        await cache?.put(path(k),new Response(buf)).catch(()=>{})
      }
      buffers[k]=buf
      done+=len
      progress(done/size(files))
    }
    return buffers
  }
  return {names,keys,info,remove,load,size,mb}
})()
