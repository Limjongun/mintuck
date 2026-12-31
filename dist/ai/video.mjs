function surface(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c.getContext('2d',{alpha:false})
}
// The sampled frame stays private until detection and masking have both finished.
function cover(ctx,boxes,scale,solid,pixel){
 const {width:w,height:h}=ctx.canvas
 for(const [left,top,width,height] of boxes){
  if(![left,top,width,height].every(Number.isFinite)||width<=0||height<=0)throw Error()
  const x=Math.max(0,Math.floor((left-width*(scale-1)/2)*w))
  const y=Math.max(0,Math.floor((top-height*(scale-1)/2)*h))
  const a=Math.min(w,Math.ceil((left+width*(1+scale)/2)*w))-x
  const b=Math.min(h,Math.ceil((top+height*(1+scale)/2)*h))-y
  if(a<=0||b<=0)throw Error()
  if(solid){ctx.fillStyle='#171427';ctx.fillRect(x,y,a,b)}
  else{
   pixel.drawImage(ctx.canvas,x,y,a,b,0,0,8,8)
   ctx.imageSmoothingEnabled=false
   ctx.drawImage(pixel.canvas,x,y,a,b)
  }
 }
}

export function videoEditor(p,root){
 const $=s=>root.querySelector(s)
 root.innerHTML=`<div class="ai-preview">
  <div class="ai-stage">
   <button id="dropArea">${icon('Upload')}<b>Pilih video</b><span>atau tarik ke sini</span><small>MP4, WebM, MOV · hingga 250 MB</small></button>
   <video hidden controls playsinline preload="auto" id="videoPlayer"></video>
   <canvas hidden id="videoMasked" aria-label="Hasil sensor langsung"></canvas>
  </div>
  <div class="ai-row"><button id="videoReplace" hidden>Ganti video</button><small id="videoInfo"></small></div>
  <input hidden type="file" id="videoFile" accept="video/mp4,video/webm,video/quicktime,.mov">
 </div>
 <div class="ai-panel">
  <div class="ai-tag">${icon('Lock')} Video diproses di perangkat ini</div>
  <fieldset class="videoOptions">
   <label>Jenis sensor<select id="videoStyle"><option value="solid">Blok solid</option><option value="pixel">Mosaik</option></select></label>
   <label class="ai-range">Cakupan<input id="videoCoverage" type="range" min="120" max="220" value="160" step="5"><output>160%</output></label>
   <label>Tutup seluruh frame jika deteksi kosong<input id="videoStrict" type="checkbox" checked></label>
   <label>Sertakan audio asli<input id="videoSound" type="checkbox"></label>
  </fieldset>
  <small>Durasi maksimal 5 menit. Sisi terpanjang hingga 1.280 px. Biarkan tab aktif selama pemrosesan. Waktu proses mengikuti durasi video.</small>
  <small>Wajah kecil, bergerak cepat, atau di antara banyak orang bisa terlewat. Tinjau seluruh video sebelum membagikan. Suara juga bisa mengungkap identitas.</small>
  <progress hidden max="1"></progress><div id="videoStatus" role="status"></div>
  <button class="action green" id="videoRun" disabled>Sensor video</button>
  <button class="action alt" id="videoCancel" hidden>Batalkan</button>
  <a class="action green" id="videoSave" hidden></a>
 </div>`
 const input=$('#videoFile'),player=$('#videoPlayer'),drop=$('#dropArea'),replace=$('#videoReplace')
 const run=$('#videoRun'),save=$('#videoSave'),cancel=$('#videoCancel'),options=$('fieldset')
 const status=$('#videoStatus'),bar=$('progress'),canvas=$('#videoMasked'),sound=$('#videoSound')
 const supported=window.MediaRecorder&&canvas.captureStream&&window.Worker&&window.OffscreenCanvas
 const format=supported&&['video/webm;codecs=vp8','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t))
 const info=$('#videoInfo'),level=$('#videoCoverage')
 level.oninput=()=>$('output').textContent=level.value+'%'
 $('#videoStyle').value=p.mode==='hide'?'solid':'pixel'
 let source='',result='',active,ready=false,duration=0
 function say(message,bad=false){status.classList.toggle('bad',bad);status.textContent=message}
 function discard(){
  if(result)URL.revokeObjectURL(result)
  result='';save.hidden=true;save.removeAttribute('href')
 }
 function reset(){
  active?.()
  player.pause();player.removeAttribute('src');player.load()
  if(source)URL.revokeObjectURL(source)
  source='';discard()
  drop.hidden=ready=false
  run.disabled=player.hidden=replace.hidden=true
  info.textContent=''
 }
 function select(file){
  if(!file||active||!format)return
  reset()
  if(!file.size||file.size>250*1024*1024)return say('Pilih video hingga 250 MB.',true)
  player.src=source=URL.createObjectURL(file)
  say('Membaca video…')
 }
 player.onloadeddata=()=>{
  if(!source||player.currentSrc!==source)return
  const d=player.duration
  if(!player.videoWidth||!player.videoHeight||Number.isNaN(d)||d<=0||Number.isFinite(d)&&d>300){
   reset();say('Gunakan video yang dapat diputar di browser ini, hingga 5 menit.',true);return
  }
  duration=Number.isFinite(d)?d:0
  ready=drop.hidden=true;run.disabled=player.hidden=replace.hidden=false
  info.textContent='Asli · '+player.videoWidth+' × '+player.videoHeight+(duration?' · '+Math.ceil(d)+' detik':'')
  say('Model wajah · '+MintModels.mb(MintModels.size(MintModels.keys('face'))))
 }
 player.onerror=()=>{if(source&&player.hasAttribute('src')){reset();say('Video tidak dapat diputar. Coba MP4 atau WebM dengan codec lain.',true)}}
 input.onchange=()=>{select(input.files[0]);input.value=''}
 drop.onclick=replace.onclick=()=>input.click()
 root.ondragover=e=>e.preventDefault()
 root.ondrop=e=>{e.preventDefault();select(e.dataTransfer.files[0])}
 if(!format){say('Browser belum mendukung rekaman lokal. Gunakan Chrome atau Edge terbaru.',true);drop.disabled=true}
 options.oninput=()=>{if(result){discard();player.src=source;run.disabled=true;ready=false}}
 cancel.onclick=()=>active?.('Dibatalkan.')
 run.onclick=()=>{
  if(!ready||active||!format)return
  player.pause()
  const video=document.createElement('video'),chunks=[]
  const solid=$('#videoStyle').value==='solid',strict=$('#videoStrict').checked,scale=Number(level.value)/100
  const audio=sound.checked
  let worker,stream,recorder,context,handle,timer,frame,output,small,pixel
  let total=0,misses=0,last=-1,held=[],ending=false,pending=false
  function cleanup(message,bad=false){
   if(active!==cleanup)return
   active=null;clearTimeout(timer)
   document.removeEventListener('visibilitychange',visibility)
   worker?.terminate()
   if(handle!=null&&video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(handle)
   else cancelAnimationFrame(handle)
   if(recorder&&recorder.state!=='inactive')recorder.stop()
   stream?.getTracks().forEach(t=>t.stop())
   context?.close().catch(()=>{})
   video.onerror=video.onloadeddata=video.onended=null
   video.pause();video.removeAttribute('src');video.load()
   run.hidden=options.disabled=replace.disabled=false
   bar.hidden=canvas.hidden=cancel.hidden=true
   player.hidden=false
   if(message)say(message,bad)
  }
  const fail=()=>cleanup('Proses video terhenti. Coba klip lebih pendek atau matikan audio.',true)
  function visibility(){if(document.hidden)cleanup('Tab tidak aktif. Jalankan lagi dengan tab tetap terbuka.',true)}
  function watchdog(ms=15000){clearTimeout(timer);timer=setTimeout(fail,ms)}
  function schedule(){
   if(video.requestVideoFrameCallback)handle=video.requestVideoFrameCallback(capture)
   else handle=requestAnimationFrame(capture)
  }
  function capture(){
   if(active!==cleanup||ending||pending)return
   if(video.ended)return finish()
   if(video.currentTime>300)return cleanup('Durasi melebihi 5 menit.',true)
   if(video.readyState<2||video.currentTime===last)return schedule()
   try{
    last=video.currentTime;pending=true
    frame.drawImage(video,0,0,canvas.width,canvas.height)
    small.drawImage(frame.canvas,0,0,small.canvas.width,small.canvas.height)
    const bitmap=small.canvas.transferToImageBitmap()
    worker.postMessage(bitmap,[bitmap])
   }catch{fail()}
  }
  function finish(){
   if(active!==cleanup)return
   ending=true
   if(!pending&&recorder?.state==='recording')recorder.stop()
  }
  function render(boxes){
   pending=false;watchdog();total++
   if(!boxes.length)misses++
   held=held.filter(item=>last-item.time<.22)
   if(!boxes.length&&strict){
    frame.fillStyle='#171427';frame.fillRect(0,0,canvas.width,canvas.height)
   }else{
    const recent=held.flatMap(item=>item.boxes).filter(old=>!boxes.some(b=>Math.abs(b[0]-old[0])<old[2]*.2&&Math.abs(b[1]-old[1])<old[3]*.2))
    cover(frame,[...recent,...boxes],scale,solid,pixel)
   }
   if(boxes.length)held.push({time:last,boxes})
   output.drawImage(frame.canvas,0,0)
   if(duration)bar.value=Math.min(1,last/duration)
   else bar.removeAttribute('value')
   say('Menyensor · '+Math.floor(last)+' detik · '+boxes.length+' wajah terdeteksi')
   if(ending||video.ended)finish()
   else schedule()
  }
  async function start(){
   if(active!==cleanup)return
   const k=Math.min(1,1280/Math.max(video.videoWidth,video.videoHeight))
   const even=n=>Math.max(2,2*Math.round(n*k/2))
   const w=canvas.width=even(video.videoWidth),h=canvas.height=even(video.videoHeight)
   frame=surface(w,h);pixel=surface(8,8)
   const f=Math.min(1,512/Math.max(w,h))
   small=new OffscreenCanvas(Math.round(w*f),Math.round(h*f)).getContext('2d')
   output=canvas.getContext('2d',{alpha:false})
   output.fillRect(0,0,w,h)
   stream=canvas.captureStream(30)
   if(audio){
    const destination=context.createMediaStreamDestination()
    context.createMediaElementSource(video).connect(destination)
    stream.addTrack(destination.stream.getAudioTracks()[0])
   }
   const mimeType=audio&&format.includes('vp8')?'video/webm;codecs=vp8,opus':format
   recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:4000000})
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   recorder.onerror=fail
   recorder.onstop=()=>{
    if(active!==cleanup)return
    if(!ending||!total||!chunks.length)return fail()
    const ext=format.includes('mp4')?'mp4':'webm'
    const blob=new Blob(chunks,{type:'video/'+ext})
    discard()
    save.href=result=URL.createObjectURL(blob)
    player.src=result;save.download='minttuck-sensor.'+ext
    save.textContent='Unduh '+ext.toUpperCase()
    save.hidden=false
    info.textContent='Hasil · '+w+' × '+h+' · '+(blob.size/1e6).toFixed(2)+' MB'
    cleanup('Periksa hasil. Wajah tidak terdeteksi pada '+misses+' dari '+total+' frame.'+(strict&&misses?' Frame tersebut ditutup penuh.':'' ))
   }
   player.hidden=true;canvas.hidden=false
   video.onended=finish
   watchdog()
   recorder.start(1000)
   await video.play()
   if(active===cleanup)capture()
  }
  active=cleanup
  run.hidden=options.disabled=replace.disabled=true
  cancel.hidden=bar.hidden=false;bar.value=0
  try{
   video.muted=!audio;video.playsInline=true;video.preload='auto';video.src=source
   video.onerror=fail
   if(audio){context=new AudioContext();context.resume().catch(fail)}
   document.addEventListener('visibilitychange',visibility)
   say('Menyiapkan model wajah…');watchdog(130000)
   worker=new Worker('/ai/video-worker.js')
   worker.onerror=fail
   worker.onmessage=({data})=>{
    if(active!==cleanup)return
    if(data.error)return cleanup(data.error,true)
    if(data.ready){
     watchdog()
     if(video.readyState>=2)start().catch(fail)
     else video.onloadeddata=()=>start().catch(fail)
    }else if(data.boxes){
     try{render(data.boxes)}catch{fail()}
    }else bar.value=data.progress
   }
   worker.postMessage(null)
  }catch{fail()}
 }
 return ()=>{reset();player.onerror=player.onloadeddata=null}
}
