// Shared manifest for the editor, cache manager and dedicated classic worker.
const MintModels = (() => {
  const mp = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/'
  const ort = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/'
  const g = 'https://storage.googleapis.com/mediapipe-models/'
  const hf = 'https://huggingface.co/'
  const fast='https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@4.1.0/'
  const tess='https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0/tesseract-core-simd-lstm'
  const assets = {
    anime:['https://huggingface.co/RekluzLabs/realesrgan_anime6b.onnx/resolve/d5377ec6204295bca15f0a7967579dc5e25e2ae6/realesrgan_anime6b.onnx',18352469,'45bd54934aeabe8df744c8fdacb9e8846c9b55cb4e60c499db77405d1625a667'],
    general:['https://huggingface.co/tamnvcc/Real-ESRGAN-General-x4v3_float/resolve/5d54986bf904e8d88e3b0a26957ff40e3af7463c/onnx/model.onnx',4876654,'83adcbbe5f96dc323c839abef6ca540e719bbdbd4c1bc91ffc7526f83073bedf'],
    restore:["https://huggingface.co/bukuroo/RealESRGAN-ONNX/resolve/e45e9be5844c286aefee70aeabf99917cef1c9f2/realesrgan_x4plus-128.onnx", 67160311, "6a6f4a3d58553d40fdd443d9e5f4b2deb9b52bef1ec2947700fc2167ac876c7d"],
    ddcolor:["https://huggingface.co/edgetools/ddcolor/resolve/4755ae9f1f7a35a9e7693b96c2a88f3432cb6ab0/ddcolor-tiny-fp16.onnx", 135444402, "2653da00dc15e54a45e5200b61dbf82ee9ceaf56b02bb9b9657569ac775e82e6"],
    fl_config:["https://huggingface.co/onnx-community/Florence-2-base-ft/resolve/e88a44eaf3791a35eae0c5a47b3dbcd36e67eb6f/config.json", 5432, "d90c22ed72eb55291f183fcd9b98ebd3bd3d92bfcffb6c7f6e1606085e793525"],
    fl_generation_config:["https://huggingface.co/onnx-community/Florence-2-base-ft/resolve/e88a44eaf3791a35eae0c5a47b3dbcd36e67eb6f/generation_config.json", 292, "7b8eb17bbd6cf8a07f619ad83ae03881eff05b6b9237bab89005b40e77783c29"],
    fl_decoder_model_merged_quantized:["https://huggingface.co/onnx-community/Florence-2-base-ft/resolve/e88a44eaf3791a35eae0c5a47b3dbcd36e67eb6f/onnx/decoder_model_merged_quantized.onnx", 98177697, "f22f52f980c33df0efa15932c2f3db6d9d3595ce6387eca938b8cfe23dc4c641"],
    fl_embed_tokens_quantized:["https://huggingface.co/onnx-community/Florence-2-base-ft/resolve/e88a44eaf3791a35eae0c5a47b3dbcd36e67eb6f/onnx/embed_tokens_quantized.onnx", 39390433, "6b2258db1c8ee9b160576ccde3cd3814d83a2edaed0dd1c6ca9ff3c38fa62214"],
    fl_encoder_model_quantized:["https://huggingface.co/onnx-community/Florence-2-base-ft/resolve/e88a44eaf3791a35eae0c5a47b3dbcd36e67eb6f/onnx/encoder_model_quantized.onnx", 43651493, "f4ad7a68f1fb875d3bcf735ea14a7021b7ba7e83baf7cf10289881b4ed6d9b85"],
    fl_vision_encoder_quantized:["https://huggingface.co/onnx-community/Florence-2-base-ft/resolve/e88a44eaf3791a35eae0c5a47b3dbcd36e67eb6f/onnx/vision_encoder_quantized.onnx", 93746540, "3b79d54f23f666f731549db23cb070c35a979ce19cbd9720e90e67a78dc9768c"],
    fl_preprocessor_config:["https://huggingface.co/onnx-community/Florence-2-base-ft/resolve/e88a44eaf3791a35eae0c5a47b3dbcd36e67eb6f/preprocessor_config.json", 2673, "c892857e34a7082284983a7717717d39c9bf7e574f1f41d80d4c918c97502efa"],
    fl_tokenizer:["https://huggingface.co/onnx-community/Florence-2-base-ft/resolve/e88a44eaf3791a35eae0c5a47b3dbcd36e67eb6f/tokenizer.json", 2297961, "d69dcdb2323e124ac4f800cb9863ddccea0d7bb11e16125e8df3bd60f2f8aeac"],
    fl_tokenizer_config:["https://huggingface.co/onnx-community/Florence-2-base-ft/resolve/e88a44eaf3791a35eae0c5a47b3dbcd36e67eb6f/tokenizer_config.json", 197658, "d8e64607233cb53b619fb46664f6cad08176c26e0e8735b2d30d888364f19600"],

    ind:[fast+'ind.traineddata',1122661,'69786901da87ab8766c1ea7fbb10b28f2110c14da3f6c8f2735df131fba95d88'],
    eng:[fast+'eng.traineddata',4113088,'7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2'],
    tess:[tess+'.js',124752,'be3504705d7111d1d1f3f7f9dff326c26d334031ede36e31c4d3cf883027e982'],
    tessWasm:[tess+'.wasm',2871377,'187d76742dfc0d8929f0b49a619f145bb6370730776c7bd0d3e20c6b2098808d'],
    vad: [hf+'onnx-community/silero-vad/resolve/main/onnx/model.onnx',2243022,'a4a068cd6cf1ea8355b84327595838ca748ec29a25bc91fc82e6c299ccdc5808'],
    whisper: [hf+'Xenova/whisper-tiny/resolve/main/onnx/encoder_model_quantized.onnx',10124910,'fd9d995b9dcb0520f0dbf6cf68651af639fc385f594d9d876e69ca2802dc438e'],
    decoder: [hf+'Xenova/whisper-tiny/resolve/main/onnx/decoder_model_merged_quantized.onnx',30727765,'6c0c125986b007d2e3734bec84c18bda0152071b90b87fadac6d7764499927a0'],
    asr: ['https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6/dist/transformers.web.min.js',458512,'8affd106ca9bacfcd0781be528e38ac10211fbc070cc23ca8d02a0322fdb7fc2'],
    config: [hf+'Xenova/whisper-tiny/resolve/main/config.json',2248,'2b2e4e519084e0ea028b19b153f95202735a971870d6844aa26e559edd292e94'],
    tokenizer: [hf+'Xenova/whisper-tiny/resolve/main/tokenizer.json',2480466,'27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566'],
    tokenizer_config: [hf+'Xenova/whisper-tiny/resolve/main/tokenizer_config.json',282683,'2a4c4281cf9f51ac6ccc406fdc711a087afe6530f671fa7b80953edc498275ce'],
    generation_config: [hf+'Xenova/whisper-tiny/resolve/main/generation_config.json',3716,'68ac791fcb4999461a313472125042934656240ba1cba7d1c2627fcbb19ac24c'],
    preprocessor_config: [hf+'Xenova/whisper-tiny/resolve/main/preprocessor_config.json',339,'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d'],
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
  const names = {anime:'Real-ESRGAN Anime 6B',general:'Real-ESRGAN General x4v3',restore:'Real-ESRGAN x4plus',ddcolor:'DDColor Tiny FP16',florence:'Florence-2 Base FT Q8',ind:'OCR Indonesia',eng:'OCR Inggris',u2:'U²-NetP',mod:'MODNet Q8',sr:'Swin2SR 2×',face:'BlazeFace',selfie:'Selfie Segmenter',vad:'Silero VAD',whisper:'Whisper Tiny Q8'}
  const cacheName='minttuck-vision-v1'
  const parts=id=>id==='florence'?["fl_config", "fl_generation_config", "fl_decoder_model_merged_quantized", "fl_embed_tokens_quantized", "fl_encoder_model_quantized", "fl_vision_encoder_quantized", "fl_preprocessor_config", "fl_tokenizer", "fl_tokenizer_config"]:id==='whisper'?['whisper','decoder','asr','config','tokenizer','tokenizer_config','generation_config','preprocessor_config']:[id]
  const runtime=id=>id==='florence'?['asr','ort','ortLoader','ortWasm']:['ind','eng'].includes(id)?['tess','tessWasm']:
    ['face','selfie'].includes(id)?['vision','loader','visionWasm']:['ort','ortLoader','ortWasm']
  const keys=id=>[...parts(id),...(id==='whisper'?['vad']:[]),...runtime(id)]
  const path=k=>location.origin+'/ai/cache/'+assets[k][2]
  const size=ks=>ks.reduce((n,k)=>n+assets[k][1],0)
  const mb=n=>(n/1e6).toLocaleString('id-ID',{maximumFractionDigits:2})+' MB'
  async function storage(){try{return await caches.open(cacheName)}catch{return null}}
  async function info(){
    const cache=await storage(), saved=new Set((await cache?.keys().catch(()=>[])||[]).map(r=>r.url))
    const has=k=>k==='florence'?parts(k).every(x=>saved.has(path(x))):saved.has(path(k))
    return {enabled:!!cache,has,missing:ks=>size(ks.filter(k=>!has(k))),needed:id=>size(keys(id).filter(k=>!has(k))),used:size(Object.keys(assets).filter(has))}
  }
  async function remove(id){
    if(!id)return caches.delete(cacheName)
    const cache=await storage()
    if(!cache)throw Error('Penyimpanan tidak tersedia.')
    for(const k of parts(id))await cache.delete(path(k))
    const rest=await info()
    if(!Object.keys(names).some(k=>rest.has(k)&&keys(k).at(-1)===keys(id).at(-1)))
      for(const k of runtime(id))await cache.delete(path(k))
  }
  async function valid(buf,k){
    if(buf.byteLength!==assets[k][1])return false
    const hash=await crypto.subtle.digest('SHA-256',buf)
    return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')===assets[k][2]
  }
  async function load(id,progress,signal){
    const cache=await storage(),buffers={},files=Array.isArray(id)?[...new Set(id.flatMap(keys))]:keys(id)
    let done=0
    for(const k of files){
      if(signal?.aborted)throw Error("Dibatalkan")
      const [url,len]=assets[k]
      const cached=await cache?.match(path(k)).catch(()=>null)
      let buf=await cached?.arrayBuffer()
      if(!buf||!await valid(buf,k)){
        if(cached)await cache.delete(path(k))
        const timeout=new AbortController()
        const stop=()=>timeout.abort()
        signal?.addEventListener('abort',stop,{once:true})
        const timer=setTimeout(stop,len>30e6?420000:120000)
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
  return {names,parts,keys,info,remove,load,size,mb}
})()
