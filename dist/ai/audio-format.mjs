const two=n=>String(n).padStart(2,'0')
export function clock(sec,sep='.'){
  const n=Math.max(0,Math.round(sec*1000))
  return two(Math.floor(n/3600000))+':'+two(Math.floor(n/60000)%60)+':'+two(Math.floor(n/1000)%60)+sep+String(n%1000).padStart(3,'0')
}
export function label(t){
  const n=Math.floor(t)
  return Math.floor(n/60)+':'+two(n%60)
}
export function duration(ranges){
  return ranges.reduce((n,r)=>n+r.end-r.start,0)
}
export function intervals(regions,limit,gap,pad){
  const parts=[]
  for(const {start,end} of regions){
    const last=parts.at(-1)
    if(last&&start-last.end<Math.max(gap,pad*2))last.end=end
    else parts.push({start,end})
  }
  return parts.map(r=>({start:Math.max(0,r.start-pad),end:Math.min(r.end+pad,limit)}))
}
export function chapters(regions,limit,gap){
  const starts=[0]
  for(let i=1;i<regions.length;i++){
    if(regions[i].start-regions[i-1].end>=gap)starts.push(Math.max(0,regions[i].start-.15))
  }
  return starts.map((start,i)=>({start,end:starts[i+1]??limit,text:'Bab '+(i+1)}))
}
export function words(t){return t.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)?.length||0}
export function validate(rows,total){
  if(!rows.length)return 'Belum ada bagian untuk diekspor.'
  for(const [i,r] of rows.entries()){
    if(!Number.isFinite(r.start)||!Number.isFinite(r.end)||r.start<0||r.end>total+.00051||
      Math.round(r.end*1000)<=Math.round(r.start*1000)||Math.round(r.start*1000)<Math.round((rows[i-1]?.end||0)*1000))
      return 'Periksa waktu bagian '+(i+1)+'. Urutkan tanpa tumpang tindih dan pastikan sesuai durasi.'
    if('text' in r&&!r.text.trim())return 'Isi teks bagian '+(i+1)+' atau hapus bagian tersebut.'
  }
  return ''
}
export function timeline(rows,ext){
  return (ext==='VTT'?'WEBVTT\n\n':'')+rows.map(({start,end,text},i)=>{
    const t=text.trim().replace(/\s+/g,' ')
    if(ext==='LRC'){
      const cs=Math.round(start*100)
      return '['+two(Math.floor(cs/6000))+':'+two(Math.floor(cs/100)%60)+'.'+two(cs%100)+']'+t
    }
    const sep=ext==='SRT'?',':'.'
    return (ext==='SRT'?i+1+'\n':'')+clock(start,sep)+' --> '+clock(end,sep)+'\n'+t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  }).join(ext==='LRC'?'\n':'\n\n')+'\n'
}
// Preserve decoded channels and sample rate. Short fades reduce clicks at edit boundaries.
export function wav(buffer,ranges){
  const rate=buffer.sampleRate,n=buffer.numberOfChannels
  const channels=Array.from({length:n},(_,i)=>buffer.getChannelData(i))
  const parts=ranges.map(r=>[Math.round(rate*r.start),Math.min(buffer.length,Math.round(rate*r.end))])
  const len=parts.reduce((sum,[a,b])=>sum+b-a,0)*2*n
  const file=new ArrayBuffer(44+len),view=new DataView(file)
  function ascii(pos,str){for(let i=0;i<str.length;i++)view.setUint8(pos+i,str.charCodeAt(i))}
  ascii(0,'RIFF');view.setUint32(4,len+36,true);ascii(8,'WAVEfmt ')
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,n,true)
  view.setUint32(24,rate,true);view.setUint32(28,rate*2*n,true)
  view.setUint16(32,n*2,true);view.setUint16(34,16,true)
  ascii(36,'data');view.setUint32(40,len,true)
  let pos=44
  for(const [a,b] of parts){
    const fade=Math.max(1,Math.round(rate*.004))
    for(let j=a;j<b;j++){
      const gain=Math.min(1,(j-a)/fade,(b-1-j)/fade)
      for(const c of channels){
        view.setInt16(pos,Math.round(32767*Math.max(-1,Math.min(1,c[j]*gain))),true)
        pos+=2
      }
    }
  }
  return new Blob([file],{type:'audio/wav'})
}
