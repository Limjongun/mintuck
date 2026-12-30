// Keep all extracted values as strings. The user verifies them before export.
export function fields(text,mode){
  const lines=text.split(/\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean)
  const first=lines[0]||''
  const email=text.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/)?.[0]||''
  if(mode==='contact'){
    const phone=text.match(/(?:\+62|0|\+\d{1,3})[\d(). -]{7,20}\d/)?.[0]||''
    const web=text.match(/(?:https?:\/\/|www\.)[^\s]+/i)?.[0]||''
    return {Nama:first,Organisasi:'',Telepon:phone,Email:email,Situs:web}
  }
  const datePattern=/\b(?:\d{1,4}[./-]\d{1,2}[./-]\d{1,4}|\d{1,2} [A-Za-z]+ \d{4})\b/
  const due=/jatuh tempo|due date/i
  const date=lines.filter(l=>!due.test(l)).join(' ').match(datePattern)?.[0]||''
  const amount=l=>(l?.match(/(?:Rp\.?\s*|IDR\s*)?\d[\d.,]*(?: \d{3})*/gi)||[]).at(-1)||''
  const total=amount(lines.filter(l=>/\b(?:grand total|total|jumlah bayar|jumlah tagihan|tagihan akhir|amount due)\b/i.test(l)&&!/\bsub[ -]?total|total (item|barang|diskon|pajak|ppn|qty)/i.test(l)).at(-1))
  const number=lines.map(l=>l.match(/^(?:(?:no(?:mor)?\.?|kode)\s*)?(?:invoice|nota|faktur|struk|transaksi|tagihan)(?:\s+(?:no(?:mor)?\.?|number))?\s*[:#-]?\s*([A-Z0-9./_-]*\d[A-Z0-9./_-]*)\b/i)?.[1]).find(Boolean)||
    text.match(/\bINV[-/][\w./-]+/i)?.[0]||''
  if(mode==='invoice')return {'Nomor invoice':number,Tanggal:date,'Jatuh tempo':lines.find(l=>due.test(l))?.match(datePattern)?.[0]||'',Total:total}
  return {Toko:first,'Nomor nota':number,Tanggal:date,Total:total}
}
export function csv(rows){
  const quote=v=>{
    const s=String(v)
    const safe=/^\s*[=+\-@]/.test(s)||/^[\r\n\t]/.test(s)?"'"+s:s
    return '"'+safe.replaceAll('"','""')+'"'
  }
  return '\uFEFF'+rows.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n'
}
export function vcard(f){
  const clean=s=>s.replace(/[\x00-\x1f]/g,' ').trim().replace(/[\\;,]/g,'\\$&')
  const rows=['BEGIN:VCARD','VERSION:3.0','FN:'+clean(f.Nama),'N:'+clean(f.Nama)+';;;;']
  for(const [k,v] of Object.entries({ORG:f.Organisasi,TEL:f.Telepon,EMAIL:f.Email,URL:f.Situs})){
    if(v?.trim())rows.push(k+':'+clean(v))
  }
  return [...rows,'END:VCARD',''].join('\r\n')
}
// Group nearby baselines before splitting cells at large horizontal gaps.
export function table(words){
  const lines=[]
  for(const w of [...words].sort((a,b)=>a.y+a.h/2-b.y-b.h/2)){
    const y=w.y+w.h/2,prev=lines.at(-1)
    if(!prev||y-prev.y>Math.max(w.h,prev.h)*.6)lines.push({y,h:w.h,words:[w]})
    else prev.words.push(w)
  }
  return lines.map(row=>{
    const cells=[]
    let prev
    for(const w of row.words.sort((a,b)=>a.x-b.x)){
      if(!prev||w.x-prev.x-prev.w>Math.max(prev.h,w.h)*.82)cells.push(w.t)
      else cells[cells.length-1]+=' '+w.t
      prev=w
    }
    return cells
  })
}
export async function searchable(pages){
  const {PDFDocument,StandardFonts}=await lib('pdf')
  const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica)
  const charset=new Set(font.getCharacterSet())
  for(const {jpg,words,width,height} of pages){
    const scale=842/Math.max(width,height)
    const page=pdf.addPage([width*scale,height*scale])
    page.drawImage(await pdf.embedJpg(jpg),{x:0,y:0,width:width*scale,height:height*scale})
    for(const w of words){
      const t=Array.from(w.t).filter(c=>charset.has(c.codePointAt(0))).join('')
      if(!t)continue
      const size=Math.min(w.h*1.22,w.w/font.widthOfTextAtSize(t,1))*scale
      page.drawText(t,{font,size,x:w.x*scale,y:(height-w.y-w.h)*scale,opacity:0})
    }
  }
  return pdf.save()
}
