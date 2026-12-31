// Render a single page in a disposable worker. Keep binary image data byte exact.
function extract(buffer){
 const view=new DataView(buffer)
 if(buffer.byteLength>=4&&view.getUint32(0)===0xc5d0d3c6){
  if(buffer.byteLength<30)throw Error('Header EPS biner tidak lengkap.')
  const start=view.getUint32(4,true),size=view.getUint32(8,true)
  if(start<30||!size||start+size>buffer.byteLength)throw Error('Bagian PostScript pada EPS biner terpotong.')
  return new Uint8Array(buffer,start,size)
 }
 const start=new TextDecoder('latin1').decode(buffer.slice(0,4096)).indexOf('%!PS')
 if(start<0)throw Error('Header PostScript tidak ditemukan.')
 return new Uint8Array(buffer,start)
}
function bounds(data){
 const decoder=new TextDecoder('latin1')
 const head=decoder.decode(data.subarray(0,65536)).split(/^%%(?:EndComments|BeginDocument|BeginProlog|Page:)/m)[0]
 const tail=decoder.decode(data.subarray(-65536))
 const trailer=tail.slice(Math.max(0,tail.lastIndexOf('%%Trailer')))
 for(const name of ['HiResBoundingBox','BoundingBox']){
  const re=new RegExp('^%%'+name+':[ \\t]*([^\\r\\n]+)','gm')
  const line=head.match(re)?.[0]||''
  const value=/\(atend\)/i.test(line)||!line?trailer.match(re)?.at(-1):line
  if(!value)continue
  const [x,y,right,top]=value.split(':')[1].trim().split(/\s+/).map(Number)
  const w=right-x,h=top-y
  if(!(w>0&&h>0))continue
  if(Math.max(Math.abs(x),Math.abs(y),w,h)>50000)throw Error('Batas halaman EPS di luar jangkauan.')
  return {x,y,w,h,framing:''}
 }
 return {x:0,y:0,w:612,h:792,framing:' · Ukuran standar, batas gambar tidak tersedia'}
}
onmessage=async({data:{bytes}})=>{
 let data,box,gs
 try{data=extract(bytes);box=bounds(data)}
 catch(e){postMessage({error:e.message});return}
 try{
  self.console={...console,log(){},warn(){}}
  importScripts('/docs/generated/gs.js')
  gs=await Module({locateFile:()=>'/docs/generated/gs.wasm'})
 }catch{postMessage({error:'Mesin PostScript tidak dapat dimuat. Periksa koneksi dan memori browser.'});return}
 try{
  const {x,y,w,h,framing}=box
  const dpi=Math.min(180,144000/Math.max(w,h))
  const size=[w,h].map(n=>Math.max(1,Math.ceil(n*dpi/72))).join('x')
  // Ghostscript 9.56 fails in EPSBoundingBoxProcess on (atend). Neutralize the
  // DSC directives in the header only, keeping all byte offsets intact.
  const header=new TextDecoder('latin1').decode(data.subarray(0,65536)).split(/^%%(?:EndComments|BeginDocument|BeginProlog|Page:|BeginBinary|BeginData)/m)[0]
  const signature=header.split(/[\r\n]/)[0].indexOf('EPSF-')
  if(signature>=0)data[signature]=32
  for(const match of header.matchAll(/^%%(?:HiRes)?BoundingBox:/gm))data[match.index+1]=32
  const input=new Uint8Array(data.length+10)
  input.set(data)
  input.set(new TextEncoder().encode('\nshowpage\n'),data.length)
  gs.FS.writeFile('/source.eps',input)
  // Fixed media and an offset also work for old AI and EPS without a DSC bounding box.
  // First-page filtering allows an explicit final showpage for print fragments.
  const code=gs.callMain(['-dSAFER','-dBATCH','-dNOPAUSE','-dFirstPage=1','-dLastPage=1','-dFIXEDMEDIA',
   '-dMaxBitmap=64000000','-sDEVICE=pngalpha','-r'+dpi,'-g'+size,'-sOutputFile=/preview.png',
   '-c',(-x)+' '+(-y)+' translate','-f','/source.eps'])
  if(code)throw Error()
  const png=gs.FS.readFile('/preview.png')
  if(png.length<32)throw Error()
  postMessage({png,framing},[png.buffer])
 }catch{postMessage({error:'Isi PostScript tidak bisa dibuka. Jika berkas dibuat di Illustrator, simpan dengan PDF Compatible File atau ekspor ulang sebagai EPS standar.'})}
}
