import {Ream} from 'reamkit'
// Only fixed, same-origin font assets may be fetched by this disposable worker.
const read=fetch.bind(self),cache=new Map()
self.fetch=async()=>{throw Error('external')}
const fonts={id:'local-minttuck',async resolve({family,bold,italic,script}){
 if(script)return {kind:'none'}
 const name=/times|cambria|georgia|garamond|baskerville|^serif$/i.test(family||'')?'Tinos':'Arimo'
 const file=name+(bold?'700Bold':'400Regular')+(italic?'_Italic':'')+'.ttf'
 if(!cache.has(file))cache.set(file,read(new URL(file,import.meta.url),{mode:'same-origin',redirect:'error'}).then(async r=>{
   if(!r.ok)throw Error('font')
   return new Uint8Array(await r.arrayBuffer())
 }))
 return {kind:'bytes',bytes:await cache.get(file),faceName:name,providerId:fonts.id}
}}
// Bound OOXML expansion before a ZIP reader allocates its entries.
function checkZip(bytes){
 const view=new DataView(bytes.buffer),u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true)
 let i=bytes.length-22
 while(i>=Math.max(0,bytes.length-65557)&&u32(i)!==0x06054b50)i--
 if(i<0||u32(i)!==0x06054b50)throw Error('format')
 const n=u16(i+10)
 let at=u32(i+16),size=0
 if(n>3000)throw Error('limit')
 for(let k=0;k<n;k++){
   if(u32(at)!==0x02014b50)throw Error('format')
   size+=u32(at+24)
   if(size>90e6)throw Error('limit')
   at+=46+u16(at+28)+u16(at+30)+u16(at+32)
 }
}
self.onmessage=async({data:{input,to}})=>{
 try{
  const bytes=new Uint8Array(input)
  if(bytes[0]===80&&bytes[1]===75)checkZip(bytes)
  const doc=Ream.parse(bytes)
  if(!(to==='pdf'?['docx','doc'].includes(doc.format):doc.format==='pdf'))throw Error('format')
  self.postMessage({progress:true})
  const out=await doc.convertWithReport(to,{fontProviders:[fonts]})
  const warnings=[...new Set(out.losses.filter(x=>x.severity!=='substituted').map(x=>x.feature))]
  self.postMessage({out:out.bytes,warnings},[out.bytes.buffer])
 }catch(e){
  self.postMessage({error:e.message==='limit'?'Ukuran isi DOCX terlalu besar.':e.message==='font'?'Font lokal gagal dimuat. Periksa koneksi.':'Konversi gagal. Periksa format, kata sandi dan kondisi dokumen.'})
 }
}
