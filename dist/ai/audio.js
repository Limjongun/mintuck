import {present} from './audio-results.js'
import {label} from './audio-format.mjs'

const M=MintModels
export function edit(p,root){
  const transcribe=p.model==='whisper',cut=p.ext==='WAV'
  const ids=transcribe?['vad','whisper']:['vad']
  const files=[...new Set(ids.flatMap(M.keys))]
  const maxSeconds=cut?300:600
  const video=p.mode==='video'
  const mic=['record','note'].includes(p.mode)
  modal.classList.add('sound-editor')
  root.innerHTML=`
   <section class="sound-input">
    <div class="sound-tag">${icon(p.ic)}${transcribe?'Whisper Tiny + Silero VAD':'Silero VAD'}</div>
    <p>${p.sub}</p>
    <input id="sndFile" hidden type="file" accept="audio/*,video/*,.m4a,.ogg,.webm,.mp4,.wav,.mp3">
    <button class="sound-drop" id="sndPick">${icon('Upload')}<b>${video?'Pilih video':'Pilih audio atau video'}</b><small>MP3, WAV, M4A, MP4, WebM<br>Maks. ${maxSeconds/60} menit · 50 MB</small></button>
    <button id="sndMic" class="action ${mic?'green':'alt'}">${icon('Circle')}Rekam suara</button>
    <div id="sndPreview" hidden>
      <b id="sndName"></b>
      <canvas id="sndWave" width="800" height="148" aria-label="Gelombang suara"></canvas>
      <audio id="sndPlayer" controls preload="metadata"></audio>
      <small id="sndMeta"></small>
    </div>
    <div class="sound-opts">
      ${transcribe?'<label>Bahasa<select id="sndLang"><option value="indonesian">Indonesia</option><option value="english">Inggris</option><option value="malay">Melayu</option><option value="japanese">Jepang</option><option value="chinese">Mandarin</option><option value="korean">Korea</option></select></label>':''}
      <label>Sensitivitas<select id="sndSense"><option value=".45">Normal</option><option value=".25">Tinggi</option><option value=".7">Rendah</option></select></label>
    </div>
    <small id="sndSize"></small>
    <progress hidden max="1"></progress>
    <div role="status" id="sndStatus"></div>
    <button class="action green" id="sndGo" disabled>${icon('Sparkles')}Proses ${transcribe?'transkrip':'audio'}</button>
    <button class="action alt" id="sndStop" hidden>Batalkan</button>
    <small class="ai-local">${icon('Lock')}File diproses di perangkat ini.</small>
   </section>
   <section id="sndResults" hidden></section>`
  const q=s=>root.querySelector(s)
  const player=q('#sndPlayer'),input=q('#sndFile'),wave=q('#sndWave'),status=q('#sndStatus')
  const go=q('#sndGo'),pick=q('#sndPick'),record=q('#sndMic'),stop=q('#sndStop')
  const panel=q('#sndResults'),bar=q('progress'),sense=q('#sndSense'),language=q('#sndLang')
  let file,srcURL,worker,recorder,stream,clock,timer,deadline
  let state='idle',version=0,dispose,limit,peaks,areas=[],dead=false
  const message=(s,bad=false)=>{status.classList.toggle('bad',bad);status.textContent=s;if(bad)status.scrollIntoView({block:'nearest'})}
  async function size(){
    const info=await M.info(),missing=info.missing(files)
    if(dead)return
    q('#sndSize').textContent=missing?'Unduhan pertama hingga '+M.mb(missing)+' untuk model dan mesin pemroses.':'Model dan mesin pemroses siap di browser ini.'
  }
  size()
  function phase(next){
    state=next
    const idle=next==='idle',active=next==='recording'
    pick.disabled=!idle;record.disabled=!idle&&!active
    record.innerHTML=active?icon('Pause')+'Selesai merekam':icon('Circle')+'Rekam suara'
    record.classList.toggle('recording',active)
    go.disabled=!file||!idle;go.hidden=!idle
    sense.disabled=!idle;if(language)language.disabled=!idle
    stop.hidden=idle
    bar.hidden=next!=='processing'
    bar.removeAttribute('value')
  }
  function reset(){
    version++
    clearInterval(clock);clearTimeout(timer);clearTimeout(deadline)
    if(recorder?.state==='recording')recorder.stop()
    stream?.getTracks().forEach(t=>t.stop())
    worker?.terminate()
    worker=recorder=stream=null
    phase('idle')
  }
  function empty(){
    dispose?.();dispose=null
    areas=[];peaks=null;limit=null
    modal.classList.remove('with-results')
    file=null;player.pause();player.removeAttribute('src');player.load()
    if(srcURL)URL.revokeObjectURL(srcURL)
    srcURL=null
    q('#sndPreview').hidden=true
    pick.innerHTML=icon('Upload')+'<b>'+(video?'Pilih video':'Pilih audio atau video')+'</b><small>MP3, WAV, M4A, MP4, WebM<br>Maks. '+maxSeconds/60+' menit · 50 MB</small>'
    pick.classList.remove('compact')
    message('')
  }
  function offer(){
    return !dispose||confirm('Ganti hasil yang sedang diedit? Unduh dulu jika ingin menyimpannya.')
  }
  function select(blob){
    if(dead||state!=='idle'||!blob||!offer())return
    reset();empty()
    phase('idle')
    if(!blob.size||blob.size>50e6||(!/^(audio|video)\//.test(blob.type)&&!/[.](wav|mp3|webm|m4a|mp4|ogg|flac)$/i.test(blob.name)))return message('Pilih file media yang berisi audio hingga 50 MB.',true)
    file=blob
    q('#sndName').textContent=blob.name||'Rekaman mikrofon'
    q('#sndMeta').textContent=M.mb(blob.size)
    pick.classList.add('compact')
    pick.innerHTML=icon('Upload')+'Ganti file'
    q('#sndPreview').hidden=false
    srcURL=URL.createObjectURL(blob)
    player.src=srcURL
    wave.hidden=true
    phase('idle')
  }
  player.onloadedmetadata=()=>{
    if(file&&Number.isFinite(player.duration)){
      q('#sndMeta').textContent=M.mb(file.size)+' · '+label(player.duration)
      if(player.duration>maxSeconds+.1){go.disabled=true;message('Durasi melebihi '+maxSeconds/60+' menit. Pilih klip lebih pendek.',true)}
    }
  }
  player.ontimeupdate=()=>{if(limit!=null&&player.currentTime>=limit){player.pause();limit=null}}
  player.onpause=()=>{limit=null}
  player.onplay=()=>q('#trimPlayer')?.pause()
  pick.onclick=()=>input.click()
  input.onchange=()=>{select(input.files[0]);input.value=''}
  root.ondragover=e=>e.preventDefault()
  root.ondrop=e=>{e.preventDefault();select(e.dataTransfer.files[0])}
  stop.onclick=()=>{reset();message('Proses dibatalkan.');size()}
  record.onclick=async()=>{
    if(state==='recording'){
      if(recorder?.state==='recording')recorder.stop()
      return
    }
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return message('Perekam tidak tersedia. Gunakan file audio.',true)
    if(!offer())return
    reset();empty();phase('permission')
    message('Izinkan mikrofon untuk mulai merekam.')
    const ticket=version
    try{
      const mic=await navigator.mediaDevices.getUserMedia({audio:true})
      if(ticket!==version){mic.getTracks().forEach(t=>t.stop());return}
      stream=mic
      recorder=new MediaRecorder(stream)
      const pieces=[],start=Date.now()
      recorder.ondataavailable=e=>{if(e.data.size)pieces.push(e.data)}
      recorder.onerror=()=>{if(ticket===version){reset();message('Rekaman terputus. Coba lagi.',true)}}
      recorder.onstop=()=>{
        if(ticket!==version)return
        const blob=new Blob(pieces,{type:recorder.mimeType||pieces[0]?.type})
        reset();select(blob)
      }
      recorder.start(1000)
      phase('recording')
      const tick=()=>message('Merekam '+label((Date.now()-start)/1000)+' · Jeda akan dianalisis setelah rekaman selesai.')
      tick();clock=setInterval(tick,500)
      timer=setTimeout(()=>record.click(),(maxSeconds-1)*1000)
    }catch{if(ticket===version){reset();message('Mikrofon tidak dapat digunakan. Periksa izin atau pilih file.',true)}}
  }
  function draw(rows){
    areas=rows
    if(!peaks)return
    const ctx=wave.getContext('2d'),w=wave.width,h=wave.height
    ctx.fillStyle='#1d1836';ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#533ca2'
    for(const r of areas)ctx.fillRect(w*r.start/peaks.total,0,w*(r.end-r.start)/peaks.total,h)
    ctx.fillStyle='#dbff63'
    peaks.bars.forEach((n,i)=>ctx.fillRect(i*5,(h-n)/2,3,n))
  }
  async function decode(ticket){
    // Decode directly into a lower sample rate for speech-only workflows.
    const rate=cut?44100:16000
    const decoder=new OfflineAudioContext(1,1,rate)
    const bytes=await file.arrayBuffer()
    if(ticket!==version)return
    const source=await decoder.decodeAudioData(bytes)
    if(ticket!==version)return
    if(source.duration>maxSeconds+.1||source.duration<.25||source.numberOfChannels>2)throw Error('limit')
    const offline=new OfflineAudioContext(1,Math.ceil(source.duration*16000),16000)
    const node=offline.createBufferSource()
    node.buffer=source;node.connect(offline.destination);node.start()
    const samples=(await offline.startRendering()).getChannelData(0)
    if(ticket!==version)return
    const bars=Array.from({length:160},(_,i)=>{
      let high=0
      for(let j=Math.floor(i*samples.length/160);j<(i+1)*samples.length/160;j+=3)high=Math.max(high,Math.abs(samples[j]))
      return 3+Math.sqrt(Math.min(1,high))*132
    })
    peaks={total:source.duration,bars};wave.hidden=false;draw([])
    q('#sndMeta').textContent=label(source.duration)+' · '+(cut?'WAV 44,1 kHz · '+(source.numberOfChannels===2?'Stereo':'Mono'):'Analisis 16 kHz')
    return {samples,total:source.duration,source:cut?source:null}
  }
  go.onclick=async()=>{
    if(!file||state!=='idle'||!offer())return
    if(!window.OfflineAudioContext||!window.Worker||!crypto.subtle)return message('Buka lewat HTTPS di browser terbaru.',true)
    if(player.duration>maxSeconds+.1&&Number.isFinite(player.duration))return message('Pilih klip yang lebih pendek.',true)
    reset();dispose?.();dispose=null;modal.classList.remove('with-results')
    phase('processing')
    player.pause();message('Membaca file…')
    const ticket=version
    function fail(s){if(ticket===version){reset();message(s,true);size()}}
    function watch(){clearTimeout(deadline);deadline=setTimeout(()=>fail('Proses terlalu lama. Coba potongan lebih pendek.'),180000)}
    watch()
    let data
    try{data=await decode(ticket)}catch(e){
      return fail(e.message==='limit'?'Pilih audio mono atau stereo antara 0,25 detik dan '+maxSeconds/60+' menit.':'Audio tidak terbaca. Coba WAV atau MP3. Dukungan video bergantung pada browser.')
    }
    if(!data||ticket!==version)return
    try{
      worker=new Worker('/ai/speech-worker.js')
      worker.onerror=()=>fail('Mesin audio tidak dapat dimuat. Coba lagi.')
      worker.onmessage=({data:d})=>{
        if(ticket!==version)return
        watch()
        if(d.error)return fail(d.error)
        if(d.preview)return message('Sebagian teks sudah terbaca. Menyusun bagian berikutnya…')
        if(!d.result){
          if(d.value)bar.value=d.value
          else bar.removeAttribute('value')
          message(d.label+'…')
          return
        }
        worker.terminate();worker=null;clearTimeout(deadline)
        phase('idle');message('Selesai. Periksa hasil di bawah.');size()
        modal.classList.add('with-results')
        try{
          dispose=present(p,d.result,panel,{...data,draw,message,pause:()=>player.pause(),
            play:(start,end)=>{player.currentTime=start;limit=end;player.play().catch(()=>message('Pratinjau tidak didukung browser ini.',true))}})
          panel.scrollIntoView({block:'nearest'})
        }catch{panel.hidden=true;modal.classList.remove('with-results');fail('Gagal menyusun hasil. Coba klip lebih pendek.')}
      }
      worker.postMessage({samples:data.samples,lang:language?.value,threshold:Number(sense.value),transcribe},[data.samples.buffer])
    }catch{fail('Browser gagal memulai pemrosesan lokal.')}
  }
  return ()=>{dead=true;reset();empty();modal.classList.remove('sound-editor','with-results')}
}
