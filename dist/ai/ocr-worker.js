// Run one Tesseract instance for the selected pages. The caller terminates it after the job.
importScripts('./models.js')
let engine,api
async function init(lang){
  const files=await MintModels.load(lang.split('+'),progress=>postMessage({progress}))
  const src=URL.createObjectURL(new Blob([files.tess],{type:'text/javascript'}))
  try{importScripts(src)}finally{URL.revokeObjectURL(src)}
  engine=await TesseractCore({wasmBinary:new Uint8Array(files.tessWasm),print:()=>{},printErr:()=>{}})
  for(const name of lang.split('+'))engine.FS.writeFile('/'+name+'.traineddata',new Uint8Array(files[name]))
  api=new engine.TessBaseAPI()
  if(api.Init(null,lang,1,null))throw Error('init')
  api.SetVariable('preserve_interword_spaces','1')
  api.SetVariable('user_defined_dpi','250')
}
onmessage=async({data})=>{
  try{
    if(data.lang){
      await init(data.lang)
      postMessage({ready:true})
      return
    }
    engine.FS.writeFile('/input',new Uint8Array(data.png))
    if(api.SetImageFile(1,0))throw Error('image')
    api.SetVariable('tessedit_pageseg_mode',data.layout)
    if(api.Recognize(null))throw Error('ocr')
    const text=api.GetUTF8Text().trim()
    const words=[]
    for(const line of api.GetTSVText().split('\n')){
      const row=line.split('\t')
      if(row[0]!=='5'||!row[11]?.trim())continue
      const [x,y,w,h,score]=row.slice(6,11).map(Number)
      words.push({x,y,w,h,score,t:row[11].trim(),line:row.slice(2,5).join('.')})
    }
    postMessage({text,words,confidence:api.MeanTextConf()})
    api.Clear()
  }catch(e){
    postMessage({error:e.message?.startsWith('Unduhan')?e.message:'OCR gagal. Coba gambar yang lebih kecil di browser terbaru.'})
  }
}
