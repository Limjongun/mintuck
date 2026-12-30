import model from './ink-weights.mjs'

// Summed-area tables keep each neighborhood measurement constant-time.
function average(sum,stride,x,y,w,h,r){
  const a=Math.max(0,x-r),b=Math.min(w,x+r+1)
  const c=Math.max(0,y-r),d=Math.min(h,y+r+1)
  return (sum[d*stride+b]-sum[d*stride+a]-sum[c*stride+b]+sum[c*stride+a])/((b-a)*(d-c))
}
export function classify(rgba,w,h){
  const stride=w+1,light=new Float64Array(stride*(h+1)),blue=new Float64Array(light.length)
  const values=new Float32Array(w*h),tint=new Float32Array(w*h)
  for(let y=0;y<h;y++){
    let l=0,b=0
    for(let x=0;x<w;x++){
      const i=y*w+x,j=i*4,k=(y+1)*stride+x+1
      l+=values[i]=(.35*rgba[j]+.55*rgba[j+1]+.10*rgba[j+2])/255
      b+=tint[i]=(rgba[j+2]-rgba[j])/255
      light[k]=light[k-stride]+l;blue[k]=blue[k-stride]+b
    }
  }
  const out=new Int16Array(w*h),active=model.units.filter(u=>u[7]!==0)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,l=values[i],b=tint[i]
    const near=average(light,stride,x,y,w,h,3)-l
    const mid=average(light,stride,x,y,w,h,12)-l
    const far=average(light,stride,x,y,w,h,42)-l
    const color=average(blue,stride,x,y,w,h,12)-b
    let score=model.bias
    for(const u of active){
      score+=u[7]*Math.max(0,u[0]+u[1]*(1-l)+u[2]*b+u[3]*near+u[4]*mid+u[5]*far+u[6]*color)
    }
    out[i]=Math.max(-32000,Math.min(32000,Math.round(score*512)))
  }
  return out
}
// Reject isolated flecks while preserving separate strokes, dots and sharp corners.
export function mask(scores,w,h,sensitivity,minArea){
  const alpha=new Uint8ClampedArray(scores.length),shift=(sensitivity-50)*62
  for(let i=0;i<alpha.length;i++)alpha[i]=128+(scores[i]+shift)*.23
  if(!minArea)return alpha
  const seen=new Uint8Array(alpha.length),queue=new Int32Array(alpha.length)
  for(let i=0;i<alpha.length;i++){
    if(!alpha[i]||seen[i])continue
    queue[0]=i;seen[i]=1
    let n=1
    for(let j=0;j<n;j++){
      const v=queue[j],x=v%w
      for(let dy=-w;dy<=w;dy+=w)for(let dx=x===0?0:-1;dx<=(x===w-1?0:1);dx++){
        const q=v+dy+dx
        if(alpha[q]&&!seen[q]){queue[n++]=q;seen[q]=1}
      }
    }
    if(n<minArea)for(let j=0;j<n;j++)alpha[queue[j]]=0
  }
  return alpha
}
