const clip=x=>Math.max(0,Math.min(255,Math.round(x)))
const hex=c=>'#'+c.map(v=>clip(v).toString(16).padStart(2,'0')).join('')
const dist=(a,b,c,p)=>(a-p[0])**2+(b-p[1])**2+(c-p[2])**2
function closest(a,b,c,centers){
 let key=0,best=Infinity
 for(let k=0;k<centers.length;k++){
  const d=dist(a,b,c,centers[k])
  if(d<best){key=k;best=d}
 }
 return key
}
// Integral image of bright pixels estimates changes in illumination across fabric.
function lighting(p,w,h){
 const stride=w+1,n=stride*(h+1),sum=new Float64Array(n),weight=new Float64Array(n)
 for(let y=0;y<h;y++){
  let row=0,light=0
  for(let x=0;x<w;x++){
   const i=y*w+x,k=(y+1)*stride+x+1
   const v=Math.max(p[4*i],p[4*i+1],p[4*i+2])
   const f=(v/255)**6*p[4*i+3]/255
   row+=v*f;light+=f
   sum[k]=sum[k-stride]+row;weight[k]=weight[k-stride]+light
  }
 }
 const radius=Math.round(Math.min(w,h)*.13)+2
 return (x,y)=>{
  const t=Math.max(0,y-radius)*stride,b=Math.min(h,y+radius+1)*stride
  const l=Math.max(0,x-radius),r=Math.min(w,x+radius+1)
  const s=sum[b+r]-sum[b+l]-sum[t+r]+sum[t+l]
  const z=weight[b+r]-weight[b+l]-weight[t+r]+weight[t+l]
  return Math.min(1.36,Math.max(1,250/(s/Math.max(z,.01)||250)))
 }
}
function background(p,w,h,mode,tolerance){
 const n=w*h,labels=new Uint8Array(n),queue=new Int32Array(n)
 let m=0
 const edge=[[],[],[]]
 for(let i=0;i<n;i++)if((i<w||i>=n-w||!(i%w)||i%w===w-1)&&p[i*4+3]>=128){
  for(let c=0;c<3;c++)edge[c].push(p[i*4+c])
 }
 const bg=edge.map(s=>s.sort((a,b)=>a-b)[s.length>>1]??0)
 for(let i=0;i<n;i++){
  if(p[4*i+3]<128){labels[i]=255;continue}
  if(mode==='keep')continue
  const r=p[4*i],g=p[4*i+1],b=p[4*i+2],max=Math.max(r,g,b),min=Math.min(r,g,b)
  const match=mode==='dark'?max<tolerance+75:mode==='light'?min>200-tolerance:edge[0].length&&dist(r,g,b,bg)<3*tolerance**2
  if(match){
   labels[i]=254
   if(i<w||i>=n-w||!(i%w)||i%w===w-1){labels[i]=255;queue[m++]=i}
  }
 }
 function test(k){if(labels[k]===254){labels[k]=255;queue[m++]=k}}
 for(let j=0;j<m;j++){
  const i=queue[j]
  test(i-w);test(i+w)
  if(i%w)test(i-1)
  if(i%w<w-1)test(i+1)
 }
 return labels
}
function smooth(labels,w,h,count,passes,repair){
 const votes=new Uint8Array(count+1)
 for(let pass=0;pass<passes;pass++){
  const prev=labels.slice()
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
   const i=y*w+x,v=prev[i]
   let same=0
   votes.fill(0)
   for(let j=i-w;j<=i+w;j+=w)for(let k=j-1;k<=j+1;k++){
    if(v===prev[k])same++
    votes[prev[k]===255?count:prev[k]]++
   }
   if(same>=5)continue
   let best=0
   for(let k=1;k<=count;k++)if(votes[k]>votes[best])best=k
   const color=best===count?255:best
   if(votes[best]>=6||same===1||repair&&votes[best]>=5)labels[i]=color
  }
 }
 if(repair){
  // Bridge isolated one-pixel gaps without expanding all strokes.
  const prev=labels.slice()
  for(let i=w+1;i<prev.length-w-1;i++)if(i%w&&i%w<w-1){
   if(prev[i-1]===prev[i+1]&&prev[i-w]===prev[i+w]&&prev[i-1]===prev[i-w])labels[i]=prev[i-1]
  }
 }
}
function palette(samples,count){
 const centers=[samples[0]]
 while(centers.length<count){
  let far=1,next
  for(const [a,b,c] of samples){
   const d=dist(a,b,c,centers[closest(a,b,c,centers)])
   if(d>far){far=d;next=[a,b,c]}
  }
  if(!next)break
  centers.push(next)
 }
 for(let pass=0;pass<10;pass++){
  const sums=centers.map(()=>[0,0,0,0])
  for(const [a,b,c] of samples){
   const p=sums[closest(a,b,c,centers)]
   p[0]+=a;p[1]+=b;p[2]+=c;p[3]++
  }
  sums.forEach(([r,g,b,n],i)=>{if(n)centers[i]=[r/n,g/n,b/n]})
 }
 return centers
}
// Local extrema over short windows follow highlights and folds in the fabric.
function extremes(p,w,h){
 const span=Math.max(3,Math.round(Math.min(w,h)*.041)),n=w*h
 const l=new Uint8Array(n),u=new Uint8Array(n),lo=new Uint8Array(n),hi=new Uint8Array(n)
 for(let i=0;i<n;i++){
  const v=.27*p[i*4]+.63*p[i*4+1]+.1*p[i*4+2]
  l[i]=p[i*4+3]<128?255:v
  u[i]=p[i*4+3]<128?0:v
 }
 function scan(a,b,len,lines,step,stride,sign){
  const queue=new Int32Array(len)
  for(let j=0;j<lines;j++){
   let head=0,end=0
   const start=j*stride
   for(let i=0;i<len+span;i++){
    if(i<len){
     const pos=start+i*step
     while(end>head&&sign*(a[queue[end-1]]-a[pos])<=0)end--
     queue[end++]=pos
    }
    if(i>=span){
     if(queue[head]<start+(i-2*span)*step)head++
     b[start+(i-span)*step]=a[queue[head]]
    }
   }
  }
 }
 scan(l,lo,w,h,1,w,-1);scan(lo,l,h,w,w,1,-1)
 scan(u,hi,w,h,1,w,1);scan(hi,u,h,w,w,1,1)
 return {l,u}
}

function separate({src,settings:s}){
 const {data:p,width:w,height:h}=src,n=w*h
 const labels=background(p,w,h,s.bg,s.tolerance)
 const light=s.shadow&&!s.vivid?lighting(p,w,h):null,range=s.vivid&&s.shadow?extremes(p,w,h):null
 const samples=[],step=Math.max(1,Math.floor(n/14000))
 let active=0
 for(let i=0;i<n;i++){
  if(labels[i]===255)continue
  const j=i*4,f=light?light(i%w,Math.floor(i/w)):1
  const r=p[j],g=p[j+1],b=p[j+2]
  const lum=.27*r+.63*g+.10*b
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),chroma=hi-lo
  const v=clip((lum*f-s.cutoff)*(1+s.contrast/15)+128)
  if(s.vivid){
   // Posterize faded inks by hue, preserving a neutral outline and white border.
   const hue=chroma===0?0:(hi===r?(g-b)/chroma+6:hi===g?(b-r)/chroma+2:(r-g)/chroma+4)%6
   const sat=Math.min(1,Math.max(0,(chroma-8)/15))
   const local=range&&range.u[i]-range.l[i]>35?(.52*range.l[i]+.48*range.u[i]):154
   const strength=clip((lum+chroma*.12-(range?local-155+s.cutoff:s.cutoff))*12+128)/255
   for(let c=0;c<3;c++){
    const k=(hue+5-c*2)%6
    p[j+c]=strength*255*(1-sat*Math.max(0,Math.min(k,4-k,1)))
   }
  }else{
   for(let c=0;c<3;c++)p[j+c]=v+(p[j+c]-lum)*s.saturation/100
  }
  if(active++%step===0)samples.push([p[j],p[j+1],p[j+2]])
 }
 if(!active)throw Error('Seluruh logo terhapus. Turunkan toleransi atau pilih Pertahankan.')
 const centers=s.mono?[[0,0,0],[255,255,255]]:palette(samples,s.colors)
 for(let i=0;i<n;i++)if(labels[i]!==255)labels[i]=closest(p[i*4],p[i*4+1],p[i*4+2],centers)
 if(s.smooth||s.repair)smooth(labels,w,h,centers.length,s.smooth||1,s.repair)
 const colors=centers.map(c=>hex(c.map(v=>s.vivid?(v<16?0:v>240?255:v):v)))
 return {labels,colors,w,h}
}
self.onmessage=({data})=>{
 try{const out=separate(data);postMessage(out,[out.labels.buffer])}
 catch(e){postMessage({error:e.message})}
}
