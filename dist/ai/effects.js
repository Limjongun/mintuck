// All pixels remain in the editor. Recompose from the same inference on control changes.
export function canvas(w,h){
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  return el.getContext('2d',{willReadFrequently:true})
}
function fit(c,img,x,y,w,h,scale=1){
  const k=Math.max(w/img.width,h/img.height)*scale
  const dw=img.width*k,dh=img.height*k
  c.save()
  c.beginPath()
  c.rect(x,y,w,h)
  c.clip()
  c.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh)
  c.restore()
}
function bounds(img){
  const k=256/Math.max(img.width,img.height)
  const w=Math.max(1,Math.round(img.width*k)),h=Math.max(1,Math.round(img.height*k))
  const c=canvas(w,h)
  c.drawImage(img,0,0,w,h)
  const pix=c.getImageData(0,0,w,h).data
  let x=w,y=h,r=0,b=0
  for(let i=0;i<w*h;i++){
    if(pix[4*i+3]<48)continue
    x=Math.min(x,i%w);r=Math.max(r,i%w+1)
    y=Math.min(y,Math.floor(i/w));b=Math.max(b,Math.floor(i/w)+1)
  }
  if(x>=r||y>=b)return [0,0,img.width,img.height]
  return [x*img.width/w,y*img.height/h,(r-x)*img.width/w,(b-y)*img.height/h]
}
function faces(c,src,boxes,mode,value,color){
  const w=src.width,h=src.height
  if(mode==='crop'){
    const f=[...boxes].sort((a,b)=>b.width-a.width)[0]
    const s=Math.min(w,h,Math.round(Math.max(f.width,f.height)*value/100))
    c.canvas.width=c.canvas.height=s
    c.drawImage(src,Math.min(w-s,Math.max(0,f.originX+(f.width-s)/2)),Math.min(h-s,Math.max(0,f.originY+(f.height-s)/2)),s,s,0,0,s,s)
    return
  }
  c.drawImage(src,0,0)
  for(const f of boxes){
    const extra=(value/100-1)/2
    const x=Math.max(0,Math.floor(f.originX-extra*f.width)),y=Math.max(0,Math.floor(f.originY-extra*f.height))
    const dw=Math.min(w-x,Math.ceil(f.originX+(1+extra)*f.width)-x)
    const dh=Math.min(h-y,Math.ceil(f.originY+(1+extra)*f.height)-y)
    if(mode==='hide'){c.fillStyle=color;c.fillRect(x,y,dw,dh);continue}
    const tiny=canvas(7,7)
    tiny.drawImage(src,x,y,dw,dh,0,0,7,7)
    c.imageSmoothingEnabled=false
    c.drawImage(tiny.canvas,x,y,dw,dh)
  }
}
export function compose(out,src,result,mode,{value,color,choice}){
  const w=src.width,h=src.height
  const c=out.getContext('2d')
  function init(a=w,b=h,bg){
    out.width=Math.max(1,Math.round(a));out.height=Math.max(1,Math.round(b))
    if(bg){c.fillStyle=bg;c.fillRect(0,0,out.width,out.height)}
  }
  init()
  if(result.image){init(w*2,h*2);c.drawImage(result.image,0,0);return}
  if(result.faces)return faces(c,src,result.faces,mode,value,color)
  const cut=canvas(w,h)
  cut.drawImage(src,0,0)
  cut.globalCompositeOperation='destination-in'
  cut.drawImage(result.mask,0,0,w,h)
  const fg=cut.canvas,s=Math.max(w,h)
  if(['cut','portrait','solid'].includes(mode)){
    if(mode==='solid')init(w,h,color)
    c.drawImage(fg,0,0)
  }else if(mode==='pas'||mode==='sheet'){
    const sheet=mode==='sheet'
    const ratio=sheet ? .75 : Number(choice)
    const ph=sheet?480:Math.min(1600,Math.max(400,h)),pw=Math.round(ph*ratio)
    init(sheet?pw*3+80:pw,sheet?ph*2+60:ph,'white')
    for(let i=0;i<(sheet?6:1);i++){
      const x=sheet?20+i%3*(pw+20):0,y=sheet?20+Math.floor(i/3)*(ph+20):0
      c.fillStyle=color;c.fillRect(x,y,pw,ph)
      fit(c,fg,x,y,pw,ph,value/100)
    }
  }else if(mode==='profile'){
    init(s,s)
    c.beginPath();c.arc(s/2,s/2,s/2,0,Math.PI*2);c.clip()
    c.fillStyle=color;c.fillRect(0,0,s,s)
    fit(c,fg,0,0,s,s,value/100)
  }else if(mode==='silhouette'){
    c.drawImage(fg,0,0);c.globalCompositeOperation='source-in'
    c.fillStyle=color;c.fillRect(0,0,w,h)
  }else if(mode==='blur'||mode==='pop'){
    if(mode==='blur'){
      const mini=canvas(Math.max(1,w/value),Math.max(1,h/value))
      mini.drawImage(src,0,0,mini.canvas.width,mini.canvas.height)
      c.filter='blur('+Math.max(1,value*s/1050)+'px)'
      const pad=value*s/350
      c.drawImage(mini.canvas,-pad,-pad,w+pad*2,h+pad*2)
      c.filter='none'
    }else{
      c.drawImage(src,0,0)
      const frame=c.getImageData(0,0,w,h),d=frame.data
      for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=.299*d[i]+.587*d[i+1]+.114*d[i+2]
      c.putImageData(frame,0,0)
    }
    c.drawImage(fg,0,0)
  }else if(mode==='sticker'){
    const pad=Math.ceil(value*s/100)
    init(w+pad*2,h+pad*2)
    for(let i=0;i<32;i++){
      const angle=i*Math.PI/16
      c.drawImage(fg,pad+pad*Math.cos(angle),pad+pad*Math.sin(angle))
    }
    c.globalCompositeOperation='source-in';c.fillStyle=color;c.fillRect(0,0,out.width,out.height)
    c.globalCompositeOperation='source-over';c.drawImage(fg,pad,pad)
  }else if(mode==='duo'){
    c.drawImage(fg,0,0)
    const frame=c.getImageData(0,0,w,h),d=frame.data
    const rgb=color.slice(1).match(/../g).map(v=>parseInt(v,16))
    for(let i=0;i<d.length;i+=4){
      const light=(d[i]+d[i+1]+d[i+2])/3>=value
      for(let a=0;a<3;a++)d[i+a]=light?rgb[a]:22
    }
    c.putImageData(frame,0,0)
  }else{
    const [x,y,bw,bh]=bounds(fg)
    const padding=value/100
    if(mode==='trim'){
      const m=Math.max(bw,bh)*padding
      init(bw+2*m,bh+2*m);c.drawImage(fg,m-x,m-y)
      return
    }
    const banner=mode==='banner',side=banner?s*9/16:s
    init(s,side,mode==='market'?'white':mode==='center'?null:color)
    const k=side*(mode==='shadow' ? .74 : 1-padding*2)/Math.max(bw,bh)
    const cx=banner?(choice==='left' ? .3 : .7)*s:s/2
    if(mode==='shadow'){
      c.shadowColor='#120b3559';c.shadowBlur=.035*s;c.shadowOffsetY=s*padding
    }
    c.drawImage(fg,cx-(x+bw/2)*k,side/2-(y+bh/2)*k,w*k,h*k)
  }
}
