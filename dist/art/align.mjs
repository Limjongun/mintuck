const bound=x=>Math.min(1,Math.max(0,x))
export const rectangle=(l=0,t=0,r=1,b=1)=>[[l,t],[r,t],[r,b],[l,b]]
export function suggest(image){
 const {width:w,height:h,data:p}=image
 // Look for a connected island of contrast relative to the median perimeter.
 const median=a=>a.sort((a,b)=>a-b)[a.length>>1]
 const edge=[[],[],[]],mask=new Uint8Array(w*h),queue=new Int32Array(w*h)
 for(let i=0;i<w*h;i++)if(!(i%w)||i%w===w-1||i<w||i>=w*(h-1)){
  for(let k=0;k<3;k++)edge[k].push(p[i*4+k])
 }
 const [r,g,b]=edge.map(median)
 for(let i=0;i<w*h;i++){
  const j=4*i
  if(p[j+3]>100&&Math.hypot(p[j]-r,p[j+1]-g,p[j+2]-b)>123){
   for(let y=Math.max(0,Math.floor(i/w)-2);y<=Math.min(h-1,Math.floor(i/w)+2);y++)
    mask.fill(1,y*w+Math.max(0,i%w-2),y*w+Math.min(w,i%w+3))
  }
 }
 let best=w*h*.007,box=rectangle()
 for(let i=0;i<w*h;i++){
  if(!mask[i])continue
  let n=1,l=w,t=h,r=0,b=0
  queue[0]=i;mask[i]=0
  for(let k=0;k<n;k++){
   const j=queue[k],x=j%w,y=Math.floor(j/w)
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
   for(const z of [j-w,j+w,x?j-1:-1,x<w-1?j+1:-1])if(mask[z]){mask[z]=0;queue[n++]=z}
  }
  const score=n*((l===0||r===w-1||t===0||b===h-1) ? .14 : 1)
  if(score>best){
   best=score
   box=rectangle(bound((l-4)/w),bound((t-4)/h),bound((r+5)/w),bound((b+5)/h))
  }
 }
 return box
}
// Inverse map the unit square to the four source points. Bilinear sampling
// keeps oblique edges smooth and avoids holes from forward mapping.
export function warp(image,points,limit){
 const {width:W,height:H,data:p}=image
 const q=points.map(([x,y])=>[x*(W-1),y*(H-1)])
 for(let k=0;k<4;k++){
  const [a,b]=q[k],[c,d]=q[(k+1)%4],[e,f]=q[(k+2)%4]
  if((c-a)*(f-b)-(d-b)*(e-c)<12)throw Error('Susun empat titik searah jarum jam tanpa menyilangkan garis.')
 }
 const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q
 const dist=(a,b)=>Math.hypot(q[a][0]-q[b][0],q[a][1]-q[b][1])
 const width=1+(dist(0,1)+dist(3,2))/2,height=1+(dist(0,3)+dist(1,2))/2
 const scale=Math.min(1,limit/Math.max(width,height))
 const w=Math.round(width*scale),h=Math.round(height*scale)
 if(Math.min(w,h)<8)throw Error('Pilih area yang lebih lebar.')
 const ux=x1-x2,uy=y1-y2,vx=x3-x2,vy=y3-y2
 const dx=x0-x1+x2-x3,dy=y0-y1+y2-y3,det=ux*vy-vx*uy
 const g=(dx*vy-dy*vx)/det,k=(dy*ux-dx*uy)/det
 const out=new ImageData(w,h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/(w-1),v=y/(h-1),z=1+g*u+k*v
  const a=bound((x0+((1+g)*x1-x0)*u+((1+k)*x3-x0)*v)/(z*(W-1)))*(W-1)
  const b=bound((y0+((1+g)*y1-y0)*u+((1+k)*y3-y0)*v)/(z*(H-1)))*(H-1)
  const i=Math.min(Math.floor(a),W-2),j=Math.min(Math.floor(b),H-2),s=a-i,t=b-j
  for(let ch=0;ch<4;ch++){
   const off=(j*W+i)*4+ch
   out.data[4*(y*w+x)+ch]=(1-t)*((1-s)*p[off]+s*p[off+4])+t*((1-s)*p[off+4*W]+s*p[off+4*W+4])
  }
 }
 return out
}
