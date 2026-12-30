import svgpath from '../docs/generated/paths.mjs'
function normalize(d){
 // Polygon simplification can remove the first vertex but retain its closing
 // coordinate. Rotate those closed rings so each subpath starts with moveto.
 d=d.replace(/(^|Z)L/g,'$1M')
 const path=svgpath(d).abs().unshort().unarc().round(3)
 if(path.err)throw Error()
 path.iterate(([cmd,...a],i,px,py)=>{
   if(!a.every(Number.isFinite))throw Error()
   if(cmd==='H')return [['L',a[0],py]]
   if(cmd==='V')return [['L',px,a[0]]]
   if(cmd==='Q'){
     const [u,v,x,y]=a
     return [['C',(px+2*u)/3,(py+2*v)/3,(x+2*u)/3,(y+2*v)/3,x,y]]
   }
   if(!['M','L','C','Z'].includes(cmd))throw Error()
 })
 return path.round(3).segments
}
self.onmessage=async({data:{src,colors,mode,speckle,white}})=>{
 try{
  const {vectorize_rgba}=await import('../docs/generated/trace.mjs')
  const {width:w,height:h,data}=src
  const raw=vectorize_rgba(new Uint8Array(data.buffer),w,h,{mode,maxColors:colors,hierarchical:'cutout',filterSpeckle:speckle,pathPrecision:2,optimize:0})
  const paths=[]
  let count=0,seen=0
  for(const [,d,color] of raw.matchAll(/<path d="([^"]+)" fill="(#[a-f\d]{6})"/gi)){
    seen++
    if(white&&[1,3,5].every(i=>parseInt(color.slice(i,i+2),16)>=245))continue
    const segments=normalize(d)
    count+=segments.length
    if(count>125000)throw Error('Kontur terlalu banyak. Kurangi resolusi atau tingkatkan penyaring bintik.')
    paths.push({color,segments})
  }
  if(!paths.length||seen!==raw.split('<path ').length-1)throw Error('Tidak ada kontur terbaca. Periksa transparansi dan pilihan warna putih.')
  postMessage({w,h,paths,count})
 }catch(e){postMessage({error:e.message?.includes('kontur')||e.message?.startsWith('Kontur')?e.message:'Gagal melacak kontur. Coba logo sederhana dengan resolusi lebih kecil.'})}
}
