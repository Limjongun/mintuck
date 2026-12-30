// One dedicated worker per run. Only anonymous model GETs leave this context.
importScripts('./models.js')
const send=(label,value)=>postMessage({label,value})
const url=(data,type='text/javascript')=>URL.createObjectURL(new Blob([data],{type}))
const hz=16000
async function activity(ort,files,audio){
  const net=await ort.InferenceSession.create(new Uint8Array(files.vad),{executionProviders:['wasm']})
  const sr=new ort.Tensor('int64',BigInt64Array.of(16000n),[])
  let state=new ort.Tensor('float32',new Float32Array(256),[2,1,128])
  const scores=[]
  try{
    // Silero 16 kHz expects a 32 ms frame preceded by the last 4 ms of context.
    for(let offset=0;offset<audio.length;offset+=512){
      const data=new Float32Array(576)
      data.set(audio.subarray(Math.max(0,offset-64),offset+512),offset===0?64:0)
      const input=new ort.Tensor('float32',data,[1,576])
      const {stateN,output}=await net.run({input,state,sr})
      scores.push(output.data[0])
      input.dispose();output.dispose();state.dispose()
      state=stateN
      if(offset%16384===0)send('Mendeteksi ucapan',offset/audio.length)
    }
    return scores
  }finally{state.dispose();sr.dispose();await net.release()}
}
function spans(scores,duration,threshold){
  let start=null,last=0
  const result=[]
  function close(){
    if(start!==null&&last-start>=.096)result.push({start,end:Math.min(duration,last)})
    start=null
  }
  scores.forEach((score,i)=>{
    const t=i*.032
    if(score>=threshold&&start===null)start=t
    if(start!==null){
      if(score>=threshold-.14)last=t+.032
      else if(t-last>=.16)close()
    }
  })
  close()
  return result
}
async function recognize(ortURL,files,samples,regions,lang){
  // Resolve both verified Transformers.js imports to the same pinned WASM runtime.
  const code=new TextDecoder().decode(files.asr).replace(/from"onnxruntime-(common|web)"/g,'from'+JSON.stringify(ortURL))
  const {env,pipeline}=await import(url(code))
  env.useBrowserCache=false
  env.useCustomCache=true
  env.allowRemoteModels=false
  env.allowLocalModels=true
  const names={'encoder_model_quantized.onnx':'whisper','decoder_model_merged_quantized.onnx':'decoder'}
  env.customCache={
    async match(path){
      const file=String(path).split('/').pop()
      const key=names[file]||file.replace(/\.json$/,'')
      if(Object.hasOwn(files,key))return new Response(files[key])
    },async put(){}
  }
  send('Menyiapkan Whisper',0)
  const pipe=await pipeline('automatic-speech-recognition','Xenova/whisper-tiny',{device:'wasm',dtype:'q8'})
  const duration=samples.length/hz,windows=[]
  // Prefer a pause at each boundary. Bound the decoder context for long speech.
  for(const r of regions){
    const prev=windows.at(-1)
    if(prev&&r.end-prev.start<27&&r.start-prev.end<2.4)prev.end=r.end
    else windows.push({...r})
  }
  const chunks=[]
  for(const w of windows){
    let start=Math.max(0,w.start-.22),end=Math.min(duration,w.end+.26)
    while(start<end){
      const stop=end-start>28?start+26:end
      chunks.push({start,end:stop})
      start=stop
    }
  }
  const lines=[]
  function add(text,start,end){
    text=text.trim()
    if(!text)return
    start=Math.max(lines.at(-1)?.end||0,start)
    end=Math.min(duration,end)
    if(end>start)lines.push({start,end,text})
  }
  try{
    for(const [i,{start,end}] of chunks.entries()){
      send('Transkripsi bagian '+(i+1)+' dari '+chunks.length,i/chunks.length)
      const clip=samples.subarray(Math.floor(start*hz),Math.ceil(end*hz))
      const output=await pipe(clip,{language:lang,task:'transcribe',return_timestamps:true,max_new_tokens:210})
      const before=lines.length
      for(const line of output.chunks||[]){
        const [a,b]=line.timestamp||[]
        add(line.text,start+(a??0),Math.min(end,start+(b??end-start)))
      }
      if(lines.length===before)add(output.text,start,end)
      postMessage({preview:lines.map(x=>x.text).join(' ')})
    }
  }finally{await pipe.dispose()}
  if(!lines.length)throw Error('Tidak ada teks yang terbaca. Periksa bahasa dan kejernihan suara.')
  return lines
}
onmessage=async({data:{samples,transcribe,lang,threshold}})=>{
  try{
    const files=await MintModels.load(transcribe?['vad','whisper']:['vad'],n=>send('Menyiapkan model',n))
    const ortURL=url(files.ort),ort=await import(ortURL)
    ort.env.wasm.numThreads=1
    ort.env.wasm.wasmPaths={mjs:url(files.ortLoader),wasm:url(files.ortWasm,'application/wasm')}
    send('Membaca suara',0)
    const scores=await activity(ort,files,samples)
    const regions=spans(scores,samples.length/hz,threshold)
    if(!regions.length)throw Error('Tidak ada ucapan terdeteksi. Coba sensitivitas tinggi atau rekaman lain.')
    const lines=transcribe?await recognize(ortURL,files,samples,regions,lang):[]
    postMessage({result:{regions,lines}})
  }catch(e){
    console.error('MintTuck audio',String(e.message).slice(0,180))
    postMessage({error:/^(Tidak ada|Unduhan)/.test(e.message)?e.message:'Pemrosesan gagal. Coba klip lebih pendek di browser terbaru.'})
  }
}
