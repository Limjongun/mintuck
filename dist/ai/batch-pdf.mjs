// All geometry is expressed in displayed page coordinates before mapping back to PDF space.
export function pageList(settings,count){
  if(settings.mode==='last')return [count]
  if(settings.mode==='first')return [1]
  if(settings.mode==='all')return Array.from({length:count},(_,i)=>i+1)
  const out=new Set()
  for(const part of settings.range.replace(/[–—]/g,'-').split(',')){
    const m=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
    if(!m)return []
    const a=Number(m[1]),b=Number(m[2]||m[1])
    if(a<1||b<a||b>count)return []
    for(let i=a;i<=b;i++)out.add(i)
  }
  return [...out].sort((a,b)=>a-b)
}
export function geometry(page){
  const m=page.getMediaBox(),c=page.getCropBox()
  let x=Math.max(m.x,c.x),y=Math.max(m.y,c.y)
  let w=Math.min(m.x+m.width,c.x+c.width)-x,h=Math.min(m.y+m.height,c.y+c.height)-y
  if(w<=0||h<=0){x=m.x;y=m.y;w=m.width;h=m.height}
  const angle=(page.getRotation().angle%360+360)%360
  if(![0,90,180,270].includes(angle)||!(w>0&&h>0)||![w,h,x,y].every(Number.isFinite))throw Error('Ukuran atau rotasi halaman tidak didukung.')
  return {x,y,w,h,angle,width:angle%180?h:w,height:angle%180?w:h}
}
export function placement(g,s,aspect){
  const width=Math.min(g.width*s.size/100,g.height*.95*aspect)
  const height=width/aspect
  const left=(g.width-width)*s.x/100,top=(g.height-height)*s.y/100
  const b=top+height
  const [x,y]=g.angle===90?[b,left]:g.angle===180?[g.w-left,b]:g.angle===270?[g.w-b,g.h-left]:[left,g.h-b]
  return {left,top,width,height,x:g.x+x,y:g.y+y}
}
export function filename(name,index){
  const base=name.replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'_').replace(/^\.+/,'').trim().slice(0,110)
  return String(index+1).padStart(2,'0')+'-'+(base||'Dokumen')+'-TTD.pdf'
}
export async function readPDF(file,engine){
  let doc
  try{doc=await engine.PDFDocument.load(await file.arrayBuffer(),{updateMetadata:false})}
  catch{throw Error('Gagal dibuka. Periksa format atau kata sandi.')}
  const key=engine.PDFName.of('ByteRange')
  for(const [,value] of doc.context.enumerateIndirectObjects()){
    if(value instanceof engine.PDFDict&&value.has(key))throw Error('Ada tanda tangan elektronik. File dilewati agar validasinya terjaga.')
  }
  if(!doc.getPageCount()||doc.getPageCount()>500)throw Error('Jumlah halaman harus 1–500.')
  return doc
}
export async function stamp(item,png,engine,check){
  const doc=await readPDF(item.file,engine)
  check()
  const pic=await doc.embedPng(png)
  for(const [i,n] of item.targets.entries()){
    if(i%20===0){await new Promise(resolve=>setTimeout(resolve,0));check()}
    const page=doc.getPage(n-1),g=geometry(page)
    const {x,y,width,height}=placement(g,item.settings,pic.width/pic.height)
    page.drawImage(pic,{x,y,width,height,rotate:engine.degrees(g.angle)})
  }
  return doc.save({updateFieldAppearances:false,objectsPerTick:40})
}
