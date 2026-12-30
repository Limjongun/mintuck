// Run the unmodified Ghostscript command in a fresh, short-lived virtual filesystem.
importScripts('/docs/generated/gs.js')
onmessage=async({data:{bytes,dpi}})=>{
 try{
  const gs=await Module({locateFile:()=>'/docs/generated/gs.wasm',print(){},printErr(){}})
  gs.FS.writeFile('/source.eps',new Uint8Array(bytes))
  const status=gs.callMain(['-dSAFER','-dBATCH','-dNOPAUSE','-dFirstPage=1','-dLastPage=1','-dEPSCrop','-dMaxBitmap=64000000','-sDEVICE=pngalpha','-r'+dpi,'-sOutputFile=/preview.png','/source.eps'])
  if(status)throw Error()
  const png=gs.FS.readFile('/preview.png')
  postMessage({png},[png.buffer])
 }catch{postMessage({error:'PostScript gagal dirender. Coba ekspor EPS dengan BoundingBox atau AI yang kompatibel dengan PDF.'})}
}
