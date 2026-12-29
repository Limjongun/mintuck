const lib=name=>globalThis[name]&&typeof globalThis[name]!=='object'&&name==='zip'?Promise.resolve(globalThis[name]):name==='pdf'&&globalThis.pdf?.PDFDocument?Promise.resolve(globalThis.pdf):new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=name+'.js';s.onload=()=>resolve(globalThis[name]);s.onerror=()=>reject(new Error('Gagal memuat modul. Periksa koneksi.'));document.head.append(s)})
const xml=t=>esc(t).replace(/[\x00-\x08\x0b-\x0c\x0e-\x1f]/g,'')
function parse(text){
 const src=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n'),sep=src.split('\n')[0].includes(';')?';':src.split('\n')[0].includes('\t')?'\t':','
 let rows=[],row=[],s='',quoted=false
 if(src.length>4000000)throw Error('Gunakan CSV di bawah 4 juta karakter.')
 for(let i=0;i<=src.length;i++){
 const c=src[i]??'\n'
 if(c==='"'){if(quoted&&src[i+1]==='"'){s+='"';i++}else quoted=!quoted}
 else if(!quoted&&(c===sep||c==='\n')){row.push(s);s='';if(c==='\n'){if(row.some(v=>v.trim()))rows.push(row);row=[]}}
 else s+=c
 }
 if(quoted)throw Error('Periksa tanda petik di dalam CSV.')
 if(rows.length>20000||rows.some(r=>r.length>200))throw Error('Batas 20.000 baris dan 200 kolom.')
 return rows
}
function excelColumn(n){let a='';while(n>0){n--;a=String.fromCharCode(65+n%26)+a;n=Math.floor(n/26)}return a}
async function xlsx(rows){
 if(!rows.length)throw Error('Isi data terlebih dahulu.')
 const Zip=await lib('zip'),z=new Zip(),ns='http://schemas.openxmlformats.org/'
 const sheet=ns+'spreadsheetml/2006/main',rel=ns+'officeDocument/2006/relationships',office='application/vnd.openxmlformats-officedocument.spreadsheetml.'
 const relation=(type,target)=>'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>'
 z.file('[Content_Types].xml','<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+office+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+office+'worksheet+xml"/></Types>')
 z.file('_rels/.rels',relation('officeDocument','xl/workbook.xml'))
 z.file('xl/workbook.xml','<workbook xmlns="'+sheet+'" xmlns:r="'+rel+'"><sheets><sheet name="MintTuck" sheetId="1" r:id="rId1"/></sheets></workbook>')
 z.file('xl/_rels/workbook.xml.rels',relation('worksheet','worksheets/sheet1.xml'))
 z.file('xl/worksheets/sheet1.xml','<worksheet xmlns="'+sheet+'"><cols><col min="1" max="200" width="20" customWidth="1"/></cols><sheetData>'+rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((t,j)=>'<c r="'+excelColumn(j+1)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(t)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>')
 return z.generateAsync({type:'blob',mimeType:office+'sheet'})
}
function jersey(name,num,color){
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 300" width="960" height="900"><path fill="'+color+'" stroke="#151528" stroke-width="2" d="M110 20 Q160 46 210 20 L266 40 309 108 253 142 239 119 239 278 Q160 298 81 278 L81 119 67 142 11 108 54 40Z"/><path fill="none" stroke="white" stroke-width="8" d="M110 24 Q160 85 210 24 M18 99 L70 131 M302 99 L250 131 M83 261 Q160 279 237 261"/><g fill="white" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold"><text x="160" y="103" font-size="'+Math.min(22,142/name.length)+'">'+xml(name.toUpperCase())+'</text><text x="160" y="225" font-size="'+(num.length===3?77:110)+'">'+num+'</text></g></svg>'
}
function team(text){
 const rows=parse(text).map(r=>r.map(t=>t.trim()))
 if(/^(nama|name)$/i.test(rows[0]?.[0])&&/^(no\.?|nomor|number)$/i.test(rows[0]?.[1]))rows.shift()
 if(!rows.length||rows.length>40)throw Error('Masukkan 1 sampai 40 pemain.')
 const nums=new Set()
 rows.forEach(([n,v,...rest],i)=>{
 if(!n||n.length>18||!/^\d{1,3}$/.test(v||'')||rest.length)throw Error('Periksa pemain '+(i+1)+'. Nama maksimal 18 karakter dan nomor 1–3 digit.')
 if(nums.has(+v))throw Error('Nomor '+v+' dipakai dua kali. Ubah salah satunya.')
 nums.add(+v)
 })
 return rows
}
function diff(a,b){
 const map=t=>{let r=parse(t),m=new Map();if(/^(sku|kode)$/i.test(r[0]?.[0]))r.shift();for(let [key,num] of r){if(!key||!/^\d+$/.test(num?.trim()||'')||m.has(key))throw Error('Gunakan SKU unik dan harga angka tanpa titik.');m.set(key,+num)}if(!m.size)throw Error('Kedua daftar harus diisi.');return m}
 const l=map(a),r=map(b)
 return [...new Set([...l.keys(),...r.keys()])].map(k=>[k,l.get(k)??'',r.get(k)??'',!l.has(k)?'Baru':!r.has(k)?'Dihapus':r.get(k)-l.get(k)])
}
function pages(s,n){
 const result=[]
 for(const part of s.split(',')){const m=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
 if(!m||+m[1]<1||+(m[2]||m[1])>n||+(m[2]||m[1])<+m[1])throw Error('Gunakan nomor 1 hingga '+n+'. Contoh 1, 3-5.')
 for(let a=+m[1];a<=+(m[2]||m[1]);a++){if(result.length>10000)throw Error('Terlalu banyak halaman.');result.push(a-1)}}
 return result
}
function download(blob,name){const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000)}
const fileInput=(label,accept='',many=false)=>'<label>'+label+'<input id="file" type="file" accept="'+accept+'" '+(many?'multiple':'')+'></label>'
function run(p,restoreImage=null){
 let urls=[],disposed=false
 const url=blob=>{let u=URL.createObjectURL(blob);urls.push(u);return u}
 function screen(body,end=()=>{}){
 show(p.name,body+'<div class="error" role="alert" id="error"></div><div id="result"></div>','open:'+p.id)
 cleanup=()=>{disposed=true;end();urls.forEach(u=>URL.revokeObjectURL(u))}
 }
 function fail(e){if(!disposed)$('#error').textContent=e.message||String(e)}
 const work=async(fn,b)=>{if(b)b.disabled=true;$('#error').textContent='';try{await fn()}catch(e){fail(e)}finally{if(b)b.disabled=false}}
 function action(label,fn){$('#result').innerHTML='<button id="do" class="action green">'+label+'</button>';$('#do').onclick=e=>work(fn,e.currentTarget)}
 function output(blob,name){
 if(disposed)return
 $('#result').innerHTML='<div class="box"><b>'+esc(name)+'</b><span class="note">'+Math.max(1,Math.round(blob.size/1024))+' KB · Siap diunduh</span></div><a class="action green" download="'+esc(name)+'" href="'+url(blob)+'">'+icon('Download')+' Unduh '+name.split('.').pop().toUpperCase()+'</a>'
 $('#result').scrollIntoView({block:'nearest'})
 }
 function paid(label,create,name,restore){
 const owned=entitled(p),using=!owned&&usePack(p)
 action(owned?label:using?'Pakai 1 dari '+state.left+' ekspor':'Tinjau pesanan · '+money(p.price),async()=>{
 const data=await create();if(disposed)return
 if(owned||using){if(using){state.left--;save()}output(data,name);return}
 checkout([p.id],ok=>{if(!ok){restore();return}
 runResult(p,data,name)})
 }
 )}
 function runResult(p,blob,name){
 show('Simulasi berhasil','<p>Hasil sudah siap. Unduh sekarang sebelum menutup jendela ini.</p><div id="result"></div>')
 const u=URL.createObjectURL(blob);cleanup=()=>URL.revokeObjectURL(u)
 $('#result').innerHTML='<a class="action green" download="'+name+'" href="'+u+'">'+icon('Download')+' Unduh '+name+'</a>'+button('Buka koleksi','saved','alt')
 }
 const reset=()=>{if(disposed)return;$('#error').textContent='';$('#result').replaceChildren()}
 if(['pdf','split','zipper'].includes(p.id)){
 const split=p.id==='split',isZip=p.id==='zipper'
 let files=[]
 screen('<p>'+p.desc+'</p>'+fileInput(isZip?'Pilih berkas':'Pilih PDF',isZip?'':'.pdf',!split)+'<div id="files"></div>'+(split?'<label>Halaman<input id="pages" value="1" placeholder="1, 3-5"></label>':'')+'<span class="note">Total maksimal 60 MB. File diproses di perangkat ini.</span>')
 async function build(){
 const batch=files.slice(),range=$('#pages')?.value
 if(isZip){const Zip=await lib('zip'),z=new Zip()
 batch.forEach((f,i)=>z.file((i+1)+'-'+f.name.replace(/[\\\/]/g,'_'),f))
 return output(await z.generateAsync({type:'blob'}),'MintTuck.zip')}
 const {PDFDocument}=await lib('pdf'),dest=await PDFDocument.create()
 for(const f of batch){let source;try{source=await PDFDocument.load(await f.arrayBuffer())}catch{throw Error('PDF tidak bisa dibuka. Periksa format dan kata sandi.')}
 const indices=split?pages(range,source.getPageCount()):source.getPageIndices()
 for(const page of await dest.copyPages(source,indices))dest.addPage(page)}
 output(new Blob([await dest.save()],{type:'application/pdf'}),split?'Halaman.pdf':'Gabungan.pdf')
 }
 function update(){
 reset();$('#files').innerHTML=files.map((f,i)=>'<div class="item"><span class="file">'+esc(f.name)+'</span>'+(i?'<button aria-label="Naik" data-up="'+i+'">'+icon('ChevronUp')+'</button>':'')+'<button aria-label="Keluarkan" data-del="'+i+'">'+icon('X')+'</button></div>').join('')
 if(files.reduce((a,f)=>a+f.size,0)>60000000)return fail('Keluarkan beberapa file hingga total di bawah 60 MB.')
 if(files.length>=(p.id==='pdf'?2:1))action(isZip?'Buat ZIP':split?'Ambil halaman':'Gabungkan '+files.length+' PDF',build)
 else if(files.length)fail('Tambahkan satu PDF lagi.')
 }
 $('#files').onclick=e=>{const b=e.target.closest('button');if(!b)return
 if(b.dataset.up){let i=+b.dataset.up;files.splice(i-1,0,files.splice(i,1)[0])}else files.splice(+b.dataset.del,1);update()}
 $('#file').onchange=e=>{files=[...split?[]:files,...e.target.files];e.target.value='';update()}
 if(split)$('#pages').oninput=update
 }else if(p.id==='photo'||p.id==='pattern'){
 const pattern=p.id==='pattern';let photo=null,version=0,original=null
 screen(fileInput('Pilih foto','image/jpeg,image/png,image/webp')+(pattern?'':'<label>Kualitas JPG · <span id="quality">75%</span><input type="range" id="q" min="5" max="100" value="75"></label><label>Lebar maksimum (px)<input type="number" id="width" min="1" max="5000" value="1600"></label>')+'<div id="canvas"></div><span class="note" id="details">JPG, PNG, WebP · Maksimal 20 MB</span>',()=>photo?.close())
 function draw(){
 reset();$('#canvas').replaceChildren()
 if(!pattern)$('#quality').textContent=$('#q').value+'%'
 if(!photo)return
 const size=pattern?1000:+$('#width').value;if(size<1||size>5000)return fail('Lebar harus 1–5000 piksel.')
 const scale=Math.min(1,size/photo.width,(pattern?1000:6000)/photo.height),w=Math.max(1,Math.round(photo.width*scale)),h=Math.max(1,Math.round(photo.height*scale)),n=pattern?3:1
 const c=document.createElement('canvas');c.width=w*n;c.height=h*n;c.className='preview';const ctx=c.getContext('2d')
 if(!pattern){ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)}
 for(let x=0;x<n;x++)for(let y=0;y<n;y++)ctx.drawImage(photo,x*w,y*h,w,h)
 $('#canvas').append(c)
 const create=()=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(Error('Gambar terlalu besar.')),pattern?'image/png':'image/jpeg',pattern?1:+$('#q').value/100))
 if(pattern)paid('Ekspor PNG',create,'Motif.png',()=>run(p,original))
 else action('Kompres foto',async()=>{let data=await create();if(disposed)return;output(data,'Foto.jpg');let preview=document.createElement('img');preview.src=url(data);preview.className='preview';preview.alt='Pratinjau setelah kompresi';$('#result').prepend(preview);$('#details').textContent='Awal '+Math.ceil(original.size/1024)+' KB → hasil '+Math.ceil(data.size/1024)+' KB'})
 }
 $('#file').onchange=e=>work(async()=>{const f=e.target.files[0]||restoreImage,v=++version;restoreImage=null;original=f;reset();photo?.close();photo=null;$('#canvas').replaceChildren();if(!f)return
 if(f.size>20000000)throw Error('File terlalu besar. Maksimal 20 MB.')
 let img;try{img=await createImageBitmap(f)}catch{throw Error('Foto gagal dibuka. Gunakan JPG, PNG, atau WebP.')}
 if(disposed||v!==version){img.close();return}photo=img;$('#details').textContent=photo.width+' × '+photo.height+' px · '+Math.round(f.size/1024)+' KB';draw()})
 if(restoreImage)$('#file').onchange({target:$('#file')})
 if(!pattern)$('#width').oninput=$('#q').oninput=draw
 }else if(p.id==='csv'){
 screen(fileInput('Buka CSV','.csv,.txt')+'<label>Atau tempel tabel CSV<textarea id="csv" placeholder="Nama,Nomor"></textarea></label><button class="textlink" id="sample">Coba data contoh</button><p class="note">'+p.desc+'</p>')
 const area=$('#csv')
 area.oninput=()=>{reset();if(area.value)action('Buat Excel',async()=>output(await xlsx(parse(area.value)),'Tabel.xlsx'))}
 $('#sample').onclick=()=>{area.value='Nama,Nomor\nAlim,07\nDimas,10';area.oninput()}
 $('#file').onchange=e=>work(async()=>{const f=e.target.files[0];if(f){if(f.size>5000000)throw Error('CSV maksimal 5 MB.');area.value=await f.text();if(!disposed)area.oninput()}})
 }else if(p.id==='jersey'){
 function editor(text='Nama,Nomor\nAlim,07\nRaka,23\nDimas,10',color='#6445bc',i=0){
 disposed=false
 screen('<div class="art"><div id="shirt"></div><div class="row">'+round('ChevronLeft','','Sebelumnya')+'<b id="position"></b>'+round('ChevronRight','','Selanjutnya')+'</div></div><label>Nama dan nomor · Maksimal 40 pemain<textarea id="players" rows="4"></textarea></label>'+fileInput('Impor CSV','.csv,.txt')+'<label>Warna<select id="color"><option value="#6445bc">Ungu</option><option value="#154639">Hijau</option><option value="#171727">Hitam</option></select></label><span id="info" class="note"></span>')
 const field=$('#players'),choice=$('#color');field.value=text;choice.value=color
 function draw(){
 reset();$('#info').textContent='';$('#position').textContent='–';$('#shirt').innerHTML=''
 try{const t=field.value,c=choice.value,rows=team(t);i=(i+rows.length)%rows.length;$('#shirt').innerHTML=jersey(...rows[i],c);$('#shirt svg').classList.add('jersey');$('#position').textContent=(i+1)+' / '+rows.length;$('#info').textContent=rows.length+' nomor unik · '+rows.length+' SVG dalam ZIP'
 paid('Buat ZIP',async()=>{const Zip=await lib('zip'),z=new Zip();rows.forEach(([n,v])=>z.file(v+'.svg',jersey(n,v,c)));return z.generateAsync({type:'blob'})},'Jersey.zip',()=>editor(t,c,i))
 }catch(e){fail(e)}
 }
 field.oninput=choice.onchange=draw
 $('#file').onchange=e=>work(async()=>{const f=e.target.files[0];if(!f)return;if(f.size>100000)throw Error('File terlalu besar. Maksimal 100 KB.');field.value=await f.text();i=0;if(!disposed)draw()})
 $('.art button:first-child').onclick=()=>{i--;draw()};$('.art button:last-child').onclick=()=>{i++;draw()};draw()}
 editor()
 }else if(p.id==='price'){
 function editor(a='SKU,Harga\nA,9000\nB,15000',b='SKU,Harga\nA,12000\nB,13500'){
 disposed=false
 screen('<p>'+p.desc+'</p><label>Harga lama<textarea id="old"></textarea></label><label>Harga baru<textarea id="new"></textarea></label><div id="report" class="box"></div>')
 const l=$('#old'),r=$('#new');l.value=a;r.value=b
 function draw(){reset();$('#report').textContent=''
 try{let rows=diff(l.value,r.value);$('#report').textContent=rows.length+' produk · '+rows.filter(d=>d[3]>0).length+' naik · '+rows.filter(d=>d[3]<0).length+' turun'
 const safe=(v,i)=>'"'+(i===0&&/^\s*[=+\-@]/.test(v)?"'":"")+String(v).replaceAll('"','""')+'"'
 paid('Ekspor CSV',()=>new Blob(['\uFEFFSKU,Lama,Baru,Selisih\n'+rows.map(row=>row.map(safe).join(',')).join('\n')],{type:'text/csv'}),'Harga.csv',()=>editor(l.value,r.value))}catch(e){fail(e)}}
 l.oninput=r.oninput=draw;draw()}
 editor()
 }else basic(p,screen,action,output)
}
function basic(p,screen,action,output){
 if(p.id==='timer'){
 let interval,deadline,remaining=1500,rest=false
 screen('<div class="art"><div class="clock" id="clock">25:00</div><b id="phase">Siap fokus</b></div><label>Durasi (menit)<input id="mins" type="number" value="25" min="1" max="180"></label><label>Istirahat (menit)<input id="rest" type="number" value="5" min="0" max="60"></label><div class="row"><button class="action alt" id="reset">Ulangi</button><button id="toggle" class="action">Mulai</button></div><p class="note">Biarkan jendela ini terbuka selama sesi.</p>',()=>clearInterval(interval))
 const toggle=$('#toggle'),mins=$('#mins')
 function display(){$('#clock').textContent=[Math.floor(remaining/60),remaining%60].map(t=>String(t).padStart(2,'0')).join(':')}
 function stop(text){clearInterval(interval);interval=null;toggle.textContent=remaining?'Lanjutkan':'Mulai lagi';$('#phase').textContent=text}
 function reset(){rest=false;remaining=(Math.min(180,Math.max(1,Math.floor(+mins.value)||1)))*60;stop('Siap fokus');toggle.textContent='Mulai';display()}
 mins.oninput=$('#reset').onclick=reset
 toggle.onclick=()=>{if(interval)return stop('Dijeda')
 if(!remaining)reset();mins.value=Math.min(180,Math.max(1,Math.floor(+mins.value)||1))
 deadline=Date.now()+remaining*1000;toggle.textContent='Jeda';$('#phase').textContent=rest?'Istirahat':'Sedang fokus'
 interval=setInterval(()=>{remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));display();if(!remaining){const pause=Math.min(60,Math.max(0,Math.floor(+$('#rest').value)||0));if(!rest&&pause){rest=true;remaining=pause*60;deadline=Date.now()+remaining*1000;$('#phase').textContent='Istirahat';display()}else stop('Sesi selesai.')}},250)}
 }else if(p.id==='count'){
 screen('<label>Teks<textarea rows="8" id="text" placeholder="Tempel tulisan di sini"></textarea></label><div class="box" aria-live="polite" id="stats"></div><button class="action alt" id="clearText">Kosongkan teks</button>')
 let field=$('#text')
 field.oninput=()=>{const words=field.value.match(/\S+/g)?.length||0;$('#stats').textContent=words+' kata · '+Array.from(field.value).length+' karakter · '+Math.ceil(words/200)+' menit baca'}
 $('#clearText').onclick=()=>{field.value='';field.oninput()};field.oninput()
 }else if(p.id==='budget'){
 screen('<label>Total tagihan (Rp)<input id="bill" type="number" min="0" value="75000"></label><label>Biaya layanan (Rp)<input id="fee" type="number" min="0" value="0"></label><label>Jumlah orang<input id="people" type="number" value="3" min="1"></label><div class="box" id="share"></div>')
 const inputs=[...modal.querySelectorAll('input')]
 function update(){const [bill,fee,n]=inputs.map(i=>Number(i.value)),base=Math.floor((bill+fee)/n),rem=(bill+fee)%n
 $('#share').textContent=inputs.some(i=>!i.value||!Number.isSafeInteger(+i.value)||!i.validity.valid)?'Isi jumlah dan nominal dalam bilangan bulat.':(n-rem)+' orang × Rp'+base.toLocaleString('id-ID')+(rem?' dan '+rem+' orang × '+money(base+1):'')}
 inputs.forEach(i=>i.oninput=update);update()
 }else if(p.id==='palette'){
 const collections=[['#161622','#6945EB','#BFB1FC','#EAEDFE','#D4FF3F'],['#281D34','#A24273','#E76775','#FFCA85','#F7EDDD'],['#04292E','#0F6460','#31C292','#BEF091','#EDFEDE']]
 screen('<label>Tema<select id="theme"><option value="0">MintTuck</option><option value="1">Senja</option><option value="2">Embun</option></select></label><div class="row" id="colors"></div><p class="note">Pilih warna untuk menyalin kode HEX. Bebas dipakai untuk proyek pribadi dan komersial.</p>')
 const select=$('#theme')
 select.onchange=()=>{const colors=collections[select.value];$('#colors').innerHTML=colors.map(c=>'<button class="swatch" style="background:'+c+'"><span>'+c+'</span></button>').join('')
 document.querySelectorAll('.swatch').forEach((b,i)=>b.onclick=async()=>{try{await navigator.clipboard.writeText(colors[i]);notify('Warna disalin')}catch{notify('Kode warna '+colors[i])}})
 action('Buat SVG',()=>output(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="500">'+colors.map((c,i)=>'<rect width="200" height="500" x="'+i*200+'" fill="'+c+'"/>').join('')+'</svg>'],{type:'image/svg+xml'}),'Palet.svg'))}
 select.onchange()
 }else if(p.id==='match'){
 let lock=false,first=null,steps=0,pairs=0,timeout
 screen('<p>'+p.desc+'</p><div id="status"></div><div class="score" id="board"></div>'+button('Acak ulang','run:match','alt'),()=>clearTimeout(timeout))
 const deck=Array(2).fill(['House','Zap','Shirt','Music','Image','Timer','Box','UserRound']).flat()
 for(let i=15;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
 function update(){$('#status').textContent=(pairs===8?'Selesai! ':'')+steps+' langkah · '+pairs+'/8 pasangan'}
 function hide(b){b.className='';b.textContent='?';b.setAttribute('aria-label','Kartu '+(+b.dataset.num+1))}
 const board=$('#board');update()
 deck.forEach((v,i)=>{const b=document.createElement('button');b.dataset.num=i;hide(b);board.append(b)
 b.onclick=()=>{if(lock||b===first||b.disabled)return;b.className='face';b.innerHTML=icon(v);b.setAttribute('aria-label',v)
 if(!first){first=b;return}
 steps++;if(deck[first.dataset.num]===v){pairs++;first.className=b.className='done';first.disabled=b.disabled=true;first=null}
 else{lock=true;timeout=setTimeout(()=>{hide(first);hide(b);lock=false;first=null},760)}update()}})
 }
}

