const fmt=n=>+n.toFixed(5)
export function svg({w,h,paths},mm){
 const groups=new Map()
 for(const {color,segments} of paths){
  if(!groups.has(color))groups.set(color,[])
  groups.get(color).push('<path d="'+segments.map(([op,...a])=>op+a.join(' ')).join('')+'"/>')
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+mm+'mm" height="'+fmt(mm*h/w)+'mm" viewBox="0 0 '+w+' '+h+'" fill-rule="evenodd">'+
 [...groups].map(([c,items])=>'<g id="warna-'+c.slice(1)+'" fill="'+c+'">'+items.join('')+'</g>').join('\n')+'</svg>'
}
export async function vectorFile(v,mm,ext){
 if(ext==='svg')return new Blob([svg(v,mm)],{type:'image/svg+xml'})
 if(ext==='dxf')return new Blob([dxf(v,mm)],{type:'image/vnd.dxf'})
 const {w,h,paths}=v,eps=ext==='eps',s=mm*72/25.4/w,W=w*s,H=h*s
 const op=eps?{M:'moveto',L:'lineto',C:'curveto',Z:'closepath'}:{M:'m',L:'l',C:'c',Z:'h'}
 const lines=eps?['%!PS-Adobe-3.0 EPSF-3.0','%%BoundingBox: 0 0 '+Math.ceil(W)+' '+Math.ceil(H),'%%HiResBoundingBox: 0 0 '+fmt(W)+' '+fmt(H),'%%EndComments','gsave','0 '+fmt(H)+' translate',fmt(s)+' '+fmt(-s)+' scale']:['q',fmt(s)+' 0 0 '+fmt(-s)+' 0 '+fmt(H)+' cm']
 for(const {color,segments} of paths){
  const rgb=color.slice(1).match(/../g).map(c=>fmt(parseInt(c,16)/255)).join(' ')
  lines.push(rgb+(eps?' setrgbcolor\nnewpath':' rg'))
  for(const [cmd,...a] of segments)lines.push([...a,op[cmd]].join(' '))
  lines.push(eps?'eofill':'f*')
 }
 if(eps)return new Blob([lines.join('\n')+'\ngrestore\nshowpage\n%%EOF\n'],{type:'application/postscript'})
 const {PDFDocument}=await lib('pdf'),doc=await PDFDocument.create(),page=doc.addPage([W,H])
 page.node.addContentStream(doc.context.register(doc.context.flateStream(lines.join('\n')+'\nQ\n')))
 return new Blob([await doc.save()],{type:'application/pdf'})
}
// Flatten curves adaptively to 0.08 mm for CAD readers.
function dxf({w,h,paths},mm){
 const k=mm/w,rows=['0','SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES']
 let n=0
 for(const {color,segments} of paths){
  let pts=[]
  function add(x,y){
   if(++n>400000)throw Error('DXF terlalu kompleks. Kurangi detail.')
   pts.push([x,y])
  }
  function curve(x,y,a,b,c,d,u,v,depth){
   if(depth>=10||k*Math.max(Math.hypot(3*a-2*x-u,3*b-2*y-v),Math.hypot(3*c-x-2*u,3*d-y-2*v))<=.24)return add(u,v)
   const mx=(x+3*a+3*c+u)/8,my=(y+3*b+3*d+v)/8
   curve(x,y,(x+a)/2,(y+b)/2,(x+2*a+c)/4,(y+2*b+d)/4,mx,my,depth+1)
   curve(mx,my,(a+2*c+u)/4,(b+2*d+v)/4,(c+u)/2,(d+v)/2,u,v,depth+1)
  }
  function close(){
   if(pts.length&&pts.at(-1).every((p,i)=>p===pts[0][i]))pts.pop()
   if(pts.length>=3){
    rows.push(0,'LWPOLYLINE',100,'AcDbEntity',8,'RGB_'+color.slice(1),100,'AcDbPolyline',90,pts.length,70,1)
    for(const [x,y] of pts)rows.push(10,fmt(x*k),20,fmt((h-y)*k))
   }
   pts=[]
  }
  for(const [op,...a] of segments){
   if(op==='M')close()
   if(op==='Z')close()
   else if(op==='C')curve(...pts.at(-1),...a,0)
   else add(...a)
  }
  close()
 }
 return [...rows,0,'ENDSEC',0,'EOF',''].join('\r\n')
}
export function png(canvas){
 return new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(Error('Memori gambar tidak cukup.')),'image/png'))
}
export async function icons(source,pad){
 const pics=new Map()
 for(const size of [16,32,48,64,128,256,180,192,512]){
  const c=document.createElement('canvas')
  c.width=c.height=size
  const ctx=c.getContext('2d'),s=size*(1-2*pad)/Math.max(source.width,source.height)
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(source,(size-source.width*s)/2,(size-source.height*s)/2,source.width*s,source.height*s)
  pics.set(size,await png(c))
 }
 const sizes=[16,32,48,64,128,256],header=new DataView(new ArrayBuffer(6+16*sizes.length))
 header.setUint16(2,1,true);header.setUint16(4,sizes.length,true)
 let offset=header.byteLength
 sizes.forEach((n,i)=>{
  const j=6+i*16
  header.setUint8(j,n%256);header.setUint8(j+1,n%256)
  header.setUint16(j+4,1,true);header.setUint16(j+6,32,true)
  header.setUint32(j+8,pics.get(n).size,true);header.setUint32(j+12,offset,true)
  offset+=pics.get(n).size
 })
 const ico=new Blob([header,...sizes.map(n=>pics.get(n))],{type:'image/x-icon'})
 return {pics,ico,async zip(){
  const zip=new (await lib('zip'))()
  zip.file('favicon.ico',ico)
  for(const [n,b] of pics)zip.file(n===180?'apple-touch-icon.png':'icon-'+n+'.png',b)
  zip.file('site.webmanifest',JSON.stringify({icons:[192,512].map(n=>({src:'icon-'+n+'.png',sizes:n+'x'+n,type:'image/png'}))}))
  return zip.generateAsync({type:'blob'})
 }}
}
