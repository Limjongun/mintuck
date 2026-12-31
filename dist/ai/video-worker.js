importScripts('./models.js')
let detector
const url=(data,type='text/javascript')=>URL.createObjectURL(new Blob([data],{type}))
onmessage=async({data:frame})=>{
 try{
  if(!frame){
   const files=await MintModels.load('face',progress=>postMessage({progress}))
   const {FaceDetector}=await import(url(files.vision))
   detector=await FaceDetector.createFromOptions({
    wasmLoaderPath:url(files.loader),wasmBinaryPath:url(files.visionWasm,'application/wasm')
   },{baseOptions:{modelAssetBuffer:new Uint8Array(files.face)},runningMode:'IMAGE',minDetectionConfidence:.4})
   postMessage({ready:true})
   return
  }
  const boxes=detector.detect(frame).detections.map(({boundingBox:b})=>[
   b.originX/frame.width,b.originY/frame.height,b.width/frame.width,b.height/frame.height
  ])
  postMessage({boxes})
 }catch{postMessage({error:frame?'Pemeriksaan wajah terhenti. Coba video lain.':'Model wajah gagal dimuat. Periksa koneksi dan memori browser.'})}
 finally{frame?.close()}
}
