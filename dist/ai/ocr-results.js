import {fields,table,csv,vcard,searchable} from './ocr-format.mjs'

export function present(p,pages,root){
  const q=s=>root.querySelector(s)
  const {mode,ext}=p
  const raw=pages.map(r=>r.text).join('\n\n')
  const info=['receipt','invoice','contact'].includes(mode)?fields(raw,mode):null
  const cells=mode==='table'?table(pages[0].words):null
  const score=Math.round(pages.reduce((v,r)=>v+r.confidence,0)/pages.length)
  const weak=pages.flatMap(r=>r.words.filter(w=>w.score<65))
  const blanks=pages.filter(r=>!r.text).map(r=>r.number)
  const formats=ext==='TXT'?['TXT']:ext==='PDF'?['PDF','TXT']:ext==='VCF'?['VCF','CSV','TXT']:['CSV','TXT']
  root.innerHTML=`
    <div class="ocr-stats"><div><strong>${pages.length}</strong>Halaman</div><div><strong>${pages.reduce((n,r)=>n+r.words.length,0)}</strong>Kata</div><div><strong>${score}/100</strong>Keyakinan OCR</div></div>
    ${blanks.length?'<small>Tanpa teks di halaman '+blanks.join(', ')+'.</small>':''}
    ${weak.length?'<div class="ocr-warn">Cek ulang '+weak.length+' kata, termasuk <b id="ocrWeak"></b></div>':''}
    ${info?'<small>Periksa isian dengan dokumen asli. Koreksi sebelum menyimpan '+ext+'.</small><div id="ocrFields"></div>':''}
    ${cells?'<b>Tabel hasil pindai</b><small>Periksa batas kolom. Pisahkan sel dengan tombol Tab atau tanda |. Tabel kompleks perlu dikoreksi.</small><textarea id="ocrCells" aria-label="Baris tabel" rows="6" wrap="off"></textarea><div id="ocrGrid"></div>':''}
    ${ext==='PDF'?'<small>PDF berisi gambar dan lapisan teks hasil OCR asli. Koreksi di bawah tersimpan di TXT.</small>':''}
    <label>${info||cells?'Teks sumber untuk TXT':'Teks hasil pindai'}<textarea id="ocrText" rows="${info||cells?4:9}" spellcheck="false"></textarea></label>
    <div class="ocr-export">
      ${formats.length>1?'<select id="ocrFormat" aria-label="Format ekspor">'+formats.map(f=>'<option>'+f+'</option>').join('')+'</select>':''}
      <button class="round" id="ocrCopy" aria-label="Salin teks" title="Salin teks">${icon('Copy')}</button>
      <button class="action green" id="ocrSave">${icon('Download')}Unduh ${ext}</button>
    </div><div role="status" id="ocrFeedback"></div>`
  q('#ocrText').value=raw
  if(weak.length)q('#ocrWeak').textContent=weak.slice(0,6).map(w=>w.t).join(', ')
  if(info)for(const [key,value] of Object.entries(info)){
    const label=document.createElement('label'),input=document.createElement('input')
    label.textContent=key;input.value=value;input.name=key;input.autocomplete='off'
    input.oninput=()=>{info[key]=input.value}
    label.append(input);q('#ocrFields').append(label)
  }
  const rows=()=>q('#ocrCells').value.split('\n').filter(row=>row.trim()).map(row=>row.split(/\t|\|/).map(t=>t.trim()))
  if(cells){
    const area=q('#ocrCells')
    area.value=cells.map(row=>row.join('\t')).join('\n')
    area.oninput=()=>{
      const grid=rows()
      q('#ocrGrid').innerHTML='<table>'+grid.slice(0,100).map(row=>'<tr>'+row.map(t=>'<td>'+esc(t)+'</td>').join('')+'</tr>').join('')+'</table>'+(grid.length>100?'<small>Pratinjau 100 baris pertama.</small>':'')
    }
    area.onkeydown=e=>{
      if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();area.setRangeText('\t',area.selectionStart,area.selectionEnd,'end');area.oninput()}
    }
    area.oninput()
  }
  const msg=t=>q('#ocrFeedback').textContent=t
  q('#ocrCopy').onclick=async()=>{
    try{await navigator.clipboard.writeText(q('#ocrText').value);msg('Teks disalin.')}catch{msg('Pilih teks untuk menyalin secara manual.')}
  }
  if(q('#ocrFormat'))q('#ocrFormat').onchange=e=>q('#ocrSave').innerHTML=icon('Download')+'Unduh '+e.target.value
  q('#ocrSave').onclick=async e=>{
    const button=e.currentTarget,format=q('#ocrFormat')?.value||ext
    const text=q('#ocrText').value
    if(format==='TXT'&&!text.trim())return msg('Isi teks sebelum mengunduh.')
    if(format==='CSV'&&cells&&!rows().length)return msg('Isi setidaknya satu baris.')
    if(format==='VCF'&&!info.Nama.trim())return msg('Isi nama kontak terlebih dahulu.')
    button.disabled=true;msg('Menyiapkan file…')
    try{
      const data=format==='PDF'?await searchable(pages):format==='VCF'?vcard(info):format==='CSV'?csv(cells?rows():[Object.keys(info),Object.values(info)]):text
      if(!button.isConnected)return
      const type={VCF:'text/vcard',PDF:'application/pdf',TXT:'text/plain;charset=utf-8',CSV:'text/csv;charset=utf-8'}[format]
      const a=document.createElement('a')
      a.download='MintTuck-'+mode+'.'+format.toLowerCase()
      a.href=URL.createObjectURL(new Blob([data],{type}));a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),30000)
      msg('File siap diunduh.')
    }catch{if(button.isConnected)msg('Ekspor gagal. Kurangi jumlah halaman atau pilih TXT.')}
    finally{button.disabled=false}
  }
  root.hidden=false
  root.scrollIntoView({block:'nearest'})
}
