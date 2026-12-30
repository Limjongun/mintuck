const fmt=n=>+n.toFixed(2)
const pair=([x,y])=>fmt(x)+' '+fmt(y)
const middle=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2]
export function penPath(points){
  let d='M'+pair(points[0])
  if(points.length===1)return d+'l0.01 0'
  for(let i=1;i<points.length-1;i++)d+='Q'+pair(points[i])+' '+pair(middle(points[i],points[i+1]))
  return d+'L'+pair(points.at(-1))
}
export function bounds(pixels,w,h){
  let left=w,right=-1,top=h,bottom=-1
  for(let i=3;i<pixels.length;i+=4){
    if(pixels[i]<22)continue
    const pos=(i-3)/4,x=pos%w,y=Math.floor(pos/w)
    if(x<left)left=x
    if(x>right)right=x
    if(y<top)top=y
    bottom=y
  }
  if(right<0)return null
  const pad=Math.max(4,Math.ceil(Math.max(right-left,bottom-top)*.026))
  return {left:left-pad,top:top-pad,width:right-left+1+pad*2,height:bottom-top+1+pad*2}
}
// Reduce staircase segments without recursively processing large outlines.
function simplify(a){
  const keep=new Uint8Array(a.length)
  const stack=[0,a.length-1]
  keep[0]=keep[a.length-1]=1
  while(stack.length){
    const last=stack.pop(),first=stack.pop()
    const [x,y]=a[first],dx=a[last][0]-x,dy=a[last][1]-y
    const len=dx*dx+dy*dy||1
    let error=.55**2,best=0
    for(let i=first+1;i<last;i++){
      const u=a[i][0]-x,v=a[i][1]-y,t=Math.max(0,Math.min(1,(u*dx+v*dy)/len))
      const e=(u-t*dx)**2+(v-t*dy)**2
      if(e>error){best=i;error=e}
    }
    if(best){keep[best]=1;stack.push(first,best,best,last)}
  }
  return a.filter((_,i)=>keep[i])
}
// Follow directed pixel edges with ink on the right. Even-odd fill retains loops.
export function trace(data,w,h){
  const stride=w+1,edges=new Uint8Array(stride*(h+1)),steps=[1,stride,-1,-stride]
  const on=i=>data[i*4+3]>=96
  let count=0
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,k=y*stride+x
    if(!on(i))continue
    if(!y||!on(i-w)){edges[k]|=1;count++}
    if(x===w-1||!on(i+1)){edges[k+1]|=2;count++}
    if(y===h-1||!on(i+w)){edges[k+stride+1]|=4;count++}
    if(!x||!on(i-1)){edges[k+stride]|=8;count++}
  }
  if(count>160000)throw Error('Terlalu banyak detail untuk SVG. Bersihkan bintik atau unduh PNG.')
  const paths=[]
  for(let start=0;start<edges.length;start++)while(edges[start]){
    let k=start,d=31-Math.clz32(edges[start])
    const points=[[k%stride,Math.floor(k/stride)]]
    do{
      edges[k]&=~(1<<d)
      k+=steps[d]
      const right=(d+1)%4
      const next=edges[k]&(1<<right)?right:edges[k]&(1<<d)?d:(d+3)%4
      if(next!==d||k===start)points.push([k%stride,Math.floor(k/stride)])
      d=next
    }while(k!==start)
    const small=simplify(points)
    if(small.length>=4){
      const a=small.slice(0,-1)
      let path='M'+pair(middle(a.at(-1),a[0]))
      for(let i=0;i<a.length;i++){
        const pt=a[i],b=a[(i+1)%a.length],m=middle(pt,b)
        const l=Math.hypot(m[0]-pt[0],m[1]-pt[1])
        const prev=a[(i+a.length-1)%a.length]
        const near=[prev,b].map(v=>{
          const scale=Math.min(.5,.65/Math.hypot(v[0]-pt[0],v[1]-pt[1]))
          return pair([pt[0]+(v[0]-pt[0])*scale,pt[1]+(v[1]-pt[1])*scale])
        })
        path+='L'+near[0]+'Q'+pair(pt)+' '+near[1]+(l>.65?'L'+pair(m):'')
      }
      paths.push(path+'Z')
    }
  }
  if(!paths.length)throw Error('Tinta terlalu tipis untuk SVG. Naikkan sensitivitas atau simpan PNG.')
  return paths.join('')
}
