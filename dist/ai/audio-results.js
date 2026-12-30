import {clock,label,chapters,intervals,validate,timeline,words,duration,wav} from './audio-format.mjs'

const escText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function present(p,result,box,api){
  const {regions,lines}=result,{mode,ext}=p,{total,play,draw,message,source}=api
  const q=s=>box.querySelector(s)
  const timed=['subtitle','lrc'].includes(mode),cut=ext==='WAV',chapter=mode==='chapters'
  const adjustable=cut||chapter
  const split=timed||mode==='interview'||mode==='lecture'
  const stamp=t=>clock(t,',').slice(3,-2)
  const voiced=duration(regions)
  const formats=timed?[ext,...['SRT','VTT','LRC'].filter(x=>x!==ext)]:
    [ext,...(ext!=='TXT'&&!cut?['TXT']:[])]
  const title=mode==='meeting'?'Rapat':mode==='note'?'Catatan suara':mode==='lecture'?'Materi kuliah':''
  box.hidden=false
  box.innerHTML=`
   <div class="sound-summary"></div>
   ${title?'<label>Judul<input id="soundTitle" maxlength="140" value="'+title+'"></label>':''}
   ${adjustable?'<label class="sound-adjust">Jeda minimum<select id="gap">'+[.2,.4,.8,1,1.5,2,3,5,10].map(v=>'<option '+(v===({record:.2,silence:.4,podcast:1.5,chapters:2})[mode]?'selected':'')+' value="'+v+'">'+String(v).replace('.',',')+' detik</option>').join('')+'</select></label>':''}
   ${chapter?'<small>Mengubah jeda akan menyusun ulang judul bab.</small>':''}
   ${cut?'<label>Pratinjau hasil<audio id="trimPlayer" controls preload="metadata"></audio></label>':''}
   ${lines.length?'<small>Periksa kembali ejaan, nama, angka, dan waktu sebelum ekspor.</small>':''}
   ${timed?'<small>Waktu mulai dan akhir dalam detik. Gunakan tombol bagi untuk memecah baris.</small>':''}
   <div class="sound-lines"></div>
   ${mode==='meeting'?'<label>Keputusan<textarea id="decision" rows="2" placeholder="Isi keputusan rapat"></textarea></label><label>Tindak lanjut<textarea id="nextStep" rows="2" placeholder="Tugas, penanggung jawab, tenggat"></textarea></label>':''}
   <div class="sound-exports">
    ${formats.length>1?'<select id="format" aria-label="Format ekspor">'+formats.map(f=>'<option>'+f+'</option>').join('')+'</select>':''}
    ${cut?'':'<button class="round" id="soundCopy" title="Salin teks" aria-label="Salin teks">'+icon('Copy')+'</button>'}
    <button id="soundSave" class="action green">${icon('Download')}Unduh ${ext}</button>
   </div>`
  const list=q('.sound-lines')
  let rows=[],audioURL,output
  function summary(){
    const count=words(lines.map(x=>x.text).join(' '))
    const stats=mode==='pace'?[[count,'Kata'],[Math.round(count*60/total),'Kata/menit'],[Math.round(count*60/voiced),'Saat bicara']]:
       cut?[[label(total),'Awal'],[duration(rows).toFixed(1)+' dtk','Hasil'],[Math.round(100*(total-duration(rows))/total)+'%','Dipangkas']]:
       lines.length?[[count,'Kata'],[rows.length,'Bagian'],[label(total),'Durasi']]:
       [[voiced.toFixed(1)+' dtk','Bicara'],[(total-voiced).toFixed(1)+' dtk','Tanpa ucapan'],[Math.round(voiced/total*100)+'%','Porsi bicara']]
    q('.sound-summary').innerHTML=stats.map(([n,s])=>'<div><b>'+n+'</b><small>'+s+'</small></div>').join('')
  }
  function render(){
    summary()
    list.innerHTML=rows.map(({start,end,text,speaker,heading},i)=>`
      <div class="sound-line" data-row="${i}">
        <div class="sound-time">
         <button data-jump="${i}" aria-label="Putar bagian ${i+1}">${icon('Play')}${stamp(start)} – ${stamp(end)}</button>
         ${split?'<button data-split="'+i+'">Bagi</button><button data-delete="'+i+'" aria-label="Hapus bagian '+(i+1)+'" '+(rows.length===1?'disabled':'')+'>'+icon('Trash2')+'</button>':''}
         ${mode==='pace'?'<small>'+words(text)+' kata</small>':''}
         ${cut||mode==='detect'?'<small>'+(end-start).toFixed(2)+' detik</small>':''}
        </div>
        ${timed?'<div class="cue-times">'+['start','end'].map(k=>'<label>'+(k==='start'?'Mulai':'Akhir')+'<input type="number" min="0" step=".001" data-key="'+k+'" value="'+rows[i][k].toFixed(3)+'"></label>').join('')+'</div>':''}
        ${mode==='interview'?'<input data-key="speaker" aria-label="Nama pembicara" placeholder="Nama pembicara" value="'+escText(speaker||'')+'">':''}
        ${mode==='lecture'?'<input data-key="heading" aria-label="Judul topik" placeholder="Judul topik" value="'+escText(heading||'')+'">':''}
        ${text!==undefined?'<textarea data-key="text" aria-label="Teks bagian '+(i+1)+'" rows="'+(chapter?1:3)+'">'+escText(text)+'</textarea>':''}
      </div>`).join('')
    draw(rows)
  }
  function update(){
    const gap=Number(q('#gap')?.value)
    if(cut){
      rows=intervals(regions,total,gap,mode==='podcast' ? .25 : .08)
      if(audioURL)URL.revokeObjectURL(audioURL)
      output=wav(source,rows)
      audioURL=URL.createObjectURL(output)
      q('#trimPlayer').src=audioURL
      q('#trimPlayer').onplay=api.pause
    }else if(chapter)rows=chapters(regions,total,gap)
    else rows=lines.length?lines:regions
    render()
  }
  list.oninput=e=>{
    const k=e.target.dataset.key
    if(!k)return
    const i=Number(e.target.closest('[data-row]').dataset.row)
    rows[i][k]=e.target.type==='number'?e.target.valueAsNumber:e.target.value
    if(mode==='pace')e.target.closest('[data-row]').querySelector('small').textContent=words(rows[i].text)+' kata'
    summary()
    if(timed&&!validate(rows,total)){
      draw(rows)
      e.target.closest('[data-row]').querySelector('[data-jump]').lastChild.textContent=stamp(rows[i].start)+' – '+stamp(rows[i].end)
    }
  }
  list.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    const i=Number(b.closest('[data-row]').dataset.row),r=rows[i]
    if(b.hasAttribute('data-jump')){
      if(!Number.isFinite(r.start)||!Number.isFinite(r.end)||r.end<=r.start||r.start<0||r.end>total+.001)return message('Periksa waktu bagian ini.',true)
      q('#trimPlayer')?.pause()
      play(r.start,r.end)
      return
    }
    if(b.hasAttribute('data-delete')&&rows.length>1)rows.splice(i,1)
    if(b.hasAttribute('data-split')){
      const chunks=r.text.trim().split(/\s+/)
      if(chunks.length<2||r.end-r.start<.1||validate(rows,total))return message('Periksa waktu dan pastikan ada dua kata untuk dibagi.',true)
      const mid=Math.floor(chunks.length/2),at=+(r.start+(r.end-r.start)*mid/chunks.length).toFixed(3)
      rows.splice(i,1,{...r,start:r.start,end:at,text:chunks.slice(0,mid).join(' ')},{start:at,end:r.end,text:chunks.slice(mid).join(' ')})
    }
    render()
  }
  function format(type){
    if(timed)return timeline(rows,type)
    const head=q('#soundTitle')?.value.trim()||title
    const plain=rows.map(r=>r.text).join(' ')
    const stamps=rows.map(r=>clock(r.start)+'  '+(r.speaker?r.speaker+': ':'')+r.text).join('\n')
    const metrics=['durasi_detik,bicara_detik,tanpa_ucapan_detik,persen_bicara',[total,voiced,total-voiced,100*voiced/total].map(n=>n.toFixed(2)).join(',')].join('\n')
    const segments=rows.map(r=>[r.start,r.end,r.end-r.start].map(n=>n.toFixed(3)).join(',')).join('\n')
    if(mode==='duration')return type==='CSV'?metrics:'Durasi '+total.toFixed(2)+' detik\nBicara '+voiced.toFixed(2)+' detik\nTanpa ucapan '+(total-voiced).toFixed(2)+' detik'
    if(mode==='detect')return type==='CSV'?'mulai_detik,akhir_detik,durasi_detik\n'+segments:rows.map(r=>clock(r.start)+' – '+clock(r.end)).join('\n')
    if(mode==='pace'){
      const n=words(plain)
      return type==='CSV'?'kata,kata_per_menit,kata_per_menit_aktif\n'+[n,(n*60/total).toFixed(1),(n*60/voiced).toFixed(1)].join(','):[n+' kata',Math.round(n*60/total)+' kata per menit',Math.round(n*60/voiced)+' kata per menit aktif',plain].join('\n')
    }
    if(mode==='note')return (type==='MD'?'# ':'')+head+'\n\n'+plain
    const h=type==='MD'?'# ':'',h2=type==='MD'?'## ':''
    if(mode==='meeting')return [h+head,stamps,h2+'Keputusan',q('#decision').value,h2+'Tindak lanjut',q('#nextStep').value].join('\n\n')
    if(mode==='lecture')return h+head+'\n\n'+rows.map((r,i)=>h2+(r.heading||'Topik '+(i+1))+' · '+label(r.start)+'\n\n'+r.text).join('\n\n')
    if(chapter)return rows.map(r=>label(r.start)+' '+r.text).join('\n')
    return mode==='transcript'?plain:stamps
  }
  if(q('#gap'))q('#gap').onchange=update
  if(q('#format'))q('#format').onchange=e=>q('#soundSave').innerHTML=icon('Download')+'Unduh '+e.target.value
  async function exportResult(copy){
    const err=validate(rows,total)
    if(err)return message(err,true)
    const type=q('#format')?.value||ext
    if(copy){
      try{await navigator.clipboard.writeText(format(type));message('Teks disalin.')}catch{message('Akses salin diblokir. Gunakan tombol unduh.',true)}
      return
    }
    const a=document.createElement('a')
    a.download='MintTuck-'+mode+'.'+type.toLowerCase()
    a.href=URL.createObjectURL(cut?output:new Blob([format(type)],{type:'text/plain;charset=utf-8'}))
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    message('File disiapkan.')
  }
  if(!cut)q('#soundCopy').onclick=()=>exportResult(true)
  q('#soundSave').onclick=()=>exportResult(false)
  update()
  return ()=>{q('#trimPlayer')?.pause();if(audioURL)URL.revokeObjectURL(audioURL);box.replaceChildren();box.hidden=true}
}
