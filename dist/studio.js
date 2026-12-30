const Studio=(()=>{
'use strict'
const all=new Map(),D=(id,fields,fn,label='Proses')=>all.set(id,{fields,fn,label})
const T=(label,value='',type='text')=>({label,value,type}),N=(l,v=1,min=0,max=1e12)=>({...T(l,v,'number'),min,max}),A=(l,v='',csv=false)=>({...T(l,v,'textarea'),csv}),C=(l,v)=>A(l,v,true),S=(l,...options)=>({...T(l,options[0],'select'),options}),F=(label,accept='',many=false,optional=false)=>({label,accept,many,type:'file',optional}),I=(l='Foto',many=false)=>F(l,'image/jpeg,image/png,image/webp',many),P=(l='Pilih PDF')=>F(l,'.pdf'),Z=(l='Dokumen Word')=>F(l,'.docx'),day=(l,d='2026-12-01')=>T(l,d,'date')
const check=(v,s='Periksa isian dan format data.')=>{if(!v)throw Error(s)},uniq=v=>[...new Set(v)],sum=a=>a.reduce((s,v)=>s+Number(v),0),num=v=>{check(v!=null&&String(v).trim()!==''&&Number.isFinite(+v),'Masukkan angka tanpa pemisah ribuan.');return +v},round=n=>Math.round(n*100)/100,rp=n=>'Rp'+Math.round(n).toLocaleString('id-ID'),lines=s=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),listOf=s=>s.split(/[,;|\n]/).map(x=>x.trim()).filter(Boolean),pad=n=>String(n).padStart(2,'0'),range=n=>{check(Number.isInteger(n)&&n>=0&&n<=100000,'Jumlah di luar batas.');return Array.from({length:n},(_,i)=>i)},shuffle=a=>{let b=a.slice();for(let i=b.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
const rowData=(s,n=1,limit=10000)=>{let r=parse(s).map(a=>a.map(v=>v.trim()));check(r.length&&r.length<=limit&&r.every(a=>a.length>=n),'Diperlukan '+n+' kolom per baris, maksimal '+limit+' baris.');return r}
const tabular=s=>{let [h,...r]=rowData(s);check(r.length&&h.length===new Set(h).size&&r.every(a=>a.length===h.length),'Cek judul kolom dan jumlah sel tiap baris.');return [h,r]}
const col=(h,k)=>{let i=h.indexOf(k.trim());check(i>=0,'Kolom '+k+' tidak ditemukan.');return i}
const csvText=rows=>'\uFEFF'+rows.map(r=>r.map(v=>{let s=String(v??'');if(typeof v==='string'&&/^\s*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(',')).join('\r\n')
const b=(data,type='text/plain;charset=utf-8')=>new Blob([data],{type}),file=(name,obj)=>[name,obj instanceof Blob?obj:b(obj)],out=(text='',files=[],html='',bind=null)=>({text,files,html,bind})
const table=(h,rows)=>'<div class="sheet"><table><thead><tr>'+h.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x??'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
function report(h,rows,text='',name='Hasil'){return out(text||rows.length+' baris hasil',[file(name+'.csv',b(csvText([h,...rows]),'text/csv'))],table(h,rows.slice(0,200))+(rows.length>200?'<p>Pratinjau 200 baris. Unduh CSV untuk hasil lengkap.</p>':''))}
const safeName=s=>{s=String(s).trim().replace(/[\x00-\x1f\\/:*?"<>|]/g,'_').replace(/[. ]+$/g,'');check(s&&s!=='.'&&s!=='..','Nama file kosong atau tidak valid.');return s}
async function bundle(entries,name='MintTuck.zip'){const Zip=await lib('zip'),z=new Zip();check(entries.length>0,'Tidak ada file yang bisa dikemas.');for(let [key,data]of entries){let k=key.split('/').map(safeName).join('/');check(!Object.hasOwn(z.files,k),'Nama ganda dalam ZIP: '+k);z.file(k,data)}return file(name,await z.generateAsync({type:'blob'}))}
const printed=(title,html,css='')=>{const content='<article class="paper"><h2>'+esc(title)+'</h2>'+html+'</article>';return {...out('',[],content),print:true,css}}
const para=s=>'<p>'+esc(s).replaceAll('\n','<br>')+'</p>'
function plain(text,name='Hasil.txt'){return out(text,[file(name,text)])}
function drawField(f,i){
 const id='sf'+i,attrs='id="'+id+'" '+(f.type==='file'&&!f.optional?'required':'')
 let control=f.type==='file'?'<input type="file" '+attrs+' accept="'+f.accept+'" '+(f.many?'multiple':'')+(f.folder?' webkitdirectory':'')+'>':f.type==='textarea'?'<textarea '+attrs+' rows="4">'+esc(f.value)+'</textarea>':f.type==='select'?'<select '+attrs+'>'+f.options.map(x=>'<option>'+esc(x)+'</option>').join('')+'</select>':'<input '+attrs+' type="'+f.type+'" value="'+esc(f.value)+'" '+(f.type==='number'?'min="'+f.min+'" max="'+f.max+'" step="any" required':f.type==='date'?'required':'')+'>'
 return '<div class="sf"><label for="'+id+'">'+esc(f.label)+'</label>'+control+(f.csv?'<label class="uploader">Buka CSV / TXT<input type="file" accept=".csv,.txt,.srt,.vtt,.md,.json" data-file="'+i+'"></label>':'')+'</div>'
}
function open(p){
 let {fields,fn,label}=all.get(p.num),alive=true,stop=()=>{},urls=[]
 show(p.name,'<div class="studioLead"><span>'+esc(p.cat)+' · '+String(p.num).padStart(3,'0')+'</span><p>'+esc(p.desc)+'</p></div><form id="params">'+fields.map(drawField).join('')+'<button class="action green" id="submitTool">'+esc(label)+'</button></form><div id="problem" role="alert"></div><div id="workout" aria-live="polite"></div><span class="note">Diproses di perangkat ini · Unduh hasil sebelum menutup.</span>','open:'+p.id)
 modal.classList.add('studio')
 const form=$('#params'),area=$('#workout'),err=$('#problem'),actionBtn=$('#submitTool')
 let revision=0,unlocked=entitled(p)
 function reset(){revision++;stop();stop=()=>{};area.replaceChildren();err.textContent='';urls.forEach(u=>URL.revokeObjectURL(u));urls=[]}
 cleanup=()=>{alive=false;reset()}
 form.oninput=reset
 form.onchange=async e=>{const f=e.target.files?.[0],i=e.target.dataset.file;if(i!=null&&f){if(f.size>4000000){err.textContent='Batas teks 4 MB.';return}$('#sf'+i).value=await f.text();e.target.value='';reset()}}
 const link=o=>{const u=URL.createObjectURL(o);urls.push(u);return u}
 const problem=e=>{err.textContent='Periksa data · '+(e.message||String(e));err.scrollIntoView({block:'nearest'})}
 function renderResult(result){
 let r=typeof result==='string'?plain(result):result
 const info=document.createElement('div')
 info.innerHTML=(r.text?'<div class="resultText">'+esc(r.text)+'</div>':'')+(r.html||'')
 area.replaceChildren(info)
 const links=document.createElement('div');links.className='exports'
 const put=([name,blob])=>{const a=document.createElement('a');a.className='action';a.download=name;a.href=link(blob);a.textContent='Unduh '+name+' · '+Math.max(1,Math.round(blob.size/1024))+' KB';links.append(a)}
 for(let f of r.files||[])put(f)
 if(r.print){let btn=document.createElement('button');btn.className='action';btn.textContent='Cetak / Simpan PDF';btn.onclick=()=>{let fr=document.createElement('iframe');fr.className='printFrame';document.body.append(fr);fr.onload=()=>{fr.contentWindow.print();setTimeout(()=>fr.remove(),60000)};fr.srcdoc='<!doctype html><meta charset="utf-8"><style>@page{size:A4;margin:16mm}body{font:12pt/1.55 Arial;margin:0}table{width:100%;border-collapse:collapse}td,th{padding:6pt;border-bottom:1px solid #ccc;text-align:left}tr,img{break-inside:avoid}img{max-width:100%}'+r.css+'</style>'+info.innerHTML};links.append(btn)}
 area.append(links)
 if(p.price&&!unlocked){
 links.hidden=true
 const pay=document.createElement('button');pay.className='action';pay.textContent=usePack(p)?'Gunakan 1 jatah ekspor demo':'Simulasikan bayar '+money(p.price)+' untuk ekspor'
 pay.onclick=()=>{if(usePack(p))state.left--;else if(!entitled(p))state.orders.unshift({ids:[p.id],at:Date.now()});state.bag=state.bag.filter(id=>id!==p.id);save();render();unlocked=true;links.hidden=false;pay.remove()};area.append(pay)}
 if(r.bind)stop=r.bind(info,put,problem,link,links)||(()=>{})
 area.scrollIntoView({block:'nearest'})
 }
 form.onsubmit=async e=>{
 e.preventDefault();reset();let v=revision;actionBtn.disabled=true;actionBtn.textContent='Memproses…'
 try{
 let total=0
 const args=fields.map((f,i)=>{const el=$('#sf'+i)
 if(f.type==='file'){const fs=Array.from(el.files);total+=sum(fs.map(x=>x.size));return f.many?fs:fs[0]}
 return f.type==='number'?num(el.value):el.value})
 check(total<=120e6,'Maksimal 120 MB per proses.')
 const result=await fn(...args);if(alive&&revision===v)renderResult(result)
 }catch(e){if(alive&&revision===v)problem(e)}
 finally{actionBtn.disabled=false;actionBtn.textContent=label}}
}


// Data & Excel
const sample='ID,Nama,Nilai\n01,Alim,7000\n02,Ana,12000\n01,Alim,8000',data=()=>C('Tabel dengan judul kolom',sample)
D(38,[C('JSON','[{"nama":"Nara","info":{"kota":"Solo"},"hobi":["foto","lari"]}]'),S('Daftar','Gabung','Simpan sebagai JSON','Kolom bernomor')],(s,mode)=>{
 let obj=JSON.parse(s),rows=Array.isArray(obj)?obj:[obj];check(rows.length&&rows.length<=10000)
 let result=rows.map(v=>{const t=Object.create(null);function walk(x,k){if(Array.isArray(x)&&mode!=='Kolom bernomor')t[k||'nilai']=mode==='Gabung'?x.map(v=>typeof v==='object'?JSON.stringify(v):v).join(' | '):JSON.stringify(x)
 else if(x&&typeof x==='object')Object.entries(x).forEach(([a,b])=>walk(b,k?k+'.'+a:a));else t[k||'nilai']=x??''}walk(v,'');return t})
 const h=uniq(result.flatMap(Object.keys));check(h.length&&h.length<=300);return report(h,result.map(r=>h.map(k=>r[k]??'')))
})
D(39,[F('Dua CSV atau lebih','.csv',true)],async files=>{check(files.length>=2,'Pilih minimal dua CSV.');let head,rows=[]
 for(const f of files){let [h,r]=tabular(await f.text());head??=h;check(h.length===head.length,'Jumlah kolom tidak sama.');let ids=head.map(k=>col(h,k));rows.push(...r.map(row=>[f.name,...ids.map(i=>row[i])]))}return report(['Sumber',...head],rows)})
D(40,[data(),T('Kunci','ID'),S('Simpan','Pertama','Terakhir','Hanya yang unik')],(s,k,m)=>{
 let [h,r]=tabular(s),i=col(h,k),g=Map.groupBy(r,x=>x[i]),conf=r.filter(x=>g.get(x[i]).length>1),keep=[...g.values()].filter(a=>m!=='Hanya yang unik'||a.length===1).map(a=>a.at(m==='Terakhir'?-1:0))
 let res=report(h,keep,keep.length+' tersimpan · '+conf.length+' baris berkunci ganda');if(conf.length){res.html+='<h3>Periksa duplikat</h3>'+table(h,conf.slice(0,100));res.files.push(file('Duplikat.csv',csvText([h,...conf])))}return res})
D(41,[C('CSV','Nama,Kota\n  Eka   Putri  ,Solo'),T('Kolom, pisahkan koma','Nama'),S('Huruf','Pertahankan','KAPITAL','kecil','Judul')],(s,k,m)=>{
 let [h,...r]=parse(s),idx=listOf(k).map(x=>col(h,x));return report(h,r.map(a=>a.map((v,i)=>{if(!idx.includes(i))return v;let t=v.replace(/[\u200b-\u200f\ufeff]/g,'').trim().replace(/\s+/g,' ');return m==='Judul'?title(t):m==='KAPITAL'?t.toUpperCase():m==='kecil'?t.toLowerCase():t})))})
D(42,[C('Penjualan','Tanggal,Produk,Nilai\n2026-10-01,Kaos,75000\n2026-10-02,Kaos,40000\n2026-11-04,Tas,55000'),T('Tanggal, kategori, nominal','Tanggal,Produk,Nilai'),S('Periode','Bulan','Hari','Tahun')],(s,k,m)=>{
 let [h,r]=tabular(s),[d,c,v]=listOf(k).map(t=>col(h,t)),g=new Map
 for(let a of r){dateNo(a[d]);let t=a[d].slice(0,m==='Hari'?10:m==='Bulan'?7:4),id=JSON.stringify([t,a[c]]);g.set(id,(g.get(id)||0)+num(a[v]))}
 let rows=Array.from(g,([k,v])=>[...JSON.parse(k),v]).sort(),res=report(['Periode','Kategori','Subtotal'],rows,'Total '+rp(sum([...g.values()])))
 let hi=Math.max(1,...g.values());res.html+=rows.slice(0,50).map(([d,c,v])=>'<p>'+esc(d+' · '+c)+' <meter min="0" max="'+hi+'" value="'+v+'"></meter> '+rp(v)+'</p>').join('');return res})
D(43,[C('Lama · SKU,Harga,Isi','SKU,Harga,Isi\nA,9000,10\nB,14000,2'),C('Baru · SKU,Harga,Isi','SKU,Harga,Isi\nA,9000,8\nC,5000,1')],(s,t)=>{
 const read=x=>{let rows=rowData(x,2);if(/^sku|^kode/i.test(rows[0][0]))rows.shift();check(uniq(rows.map(r=>r[0])).length===rows.length,'SKU ganda.');return new Map(rows.map(([k,v,c])=>[k,[num(v),c||'']]))}
 let a=read(s),b=read(t);return report(['SKU','Lama','Baru','Selisih','Isi awal','Isi akhir','Status'],uniq([...a.keys(),...b.keys()]).map(k=>{let [u,x]=a.get(k)||[],[v,y]=b.get(k)||[];return [k,u,v,a.has(k)&&b.has(k)?v-u:'',x,y,!a.has(k)?'Baru':!b.has(k)?'Hilang':[u!==v?'Harga':'',x!==y?'Kemasan':''].filter(Boolean).join(' + ')||'Tetap']}))})
D(44,[C('Pisahkan sel berkoma dengan titik koma','ID;Harga\n001;1.250,50\n002;1,250.50\n003;1.250'),T('Kolom angka','Harga'),S('Pemisah desimal','Otomatis','Koma','Titik')],(s,k,m)=>{
 let [h,r]=tabular(s),indices=listOf(k).map(x=>col(h,x)),bad=[]
 r.forEach((row,j)=>indices.forEach(i=>{let t=row[i].replace(/^Rp\s*/i,'');let dec=m==='Koma'?',':m==='Titik'?'.':t.lastIndexOf(',')>t.lastIndexOf('.')?',':'.'
 let ok=dec===','?/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/:/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/
 if(!ok.test(t)||m==='Otomatis'&&/^\d{1,3}[.,]\d{3}$/.test(t))bad.push([j+2,h[i],row[i]]);else row[i]=dec===','?t.replaceAll('.','').replace(',','.'):t.replaceAll(',','')}))
 let res=report(h,r,bad.length+' nilai perlu dicek, dibiarkan seperti aslinya.');if(bad.length)res.html+=table(['Baris','Kolom','Nilai'],bad);return res})
D(45,[data(),A('Kolom wajib · nama,tipe,batas karakter','ID,teks,4\nNama,teks,40\nNilai,angka,12'),T('Kunci unik','ID')],(s,t,k)=>{
 let [h,r]=tabular(s),rules=rowData(t,3),u=col(h,k),seen=new Set,errors=[]
 for(const [name]of rules)if(!h.includes(name))errors.push([1,name,'Kolom hilang'])
 r.forEach((a,i)=>{if(seen.has(a[u]))errors.push([i+2,k,'Kunci ganda']);seen.add(a[u]);for(let [n,kind,max]of rules){let x=a[h.indexOf(n)];if(x===undefined)continue;let e=!x?'Kosong':x.length>num(max)?'Terlalu panjang':kind==='angka'&&!Number.isFinite(+x)?'Bukan angka':kind==='tanggal'&&isNaN(Date.parse(x))?'Tanggal salah':'';if(e)errors.push([i+2,n,e])}})
 return report(['Baris','Kolom','Masalah'],errors,errors.length+' masalah terdeteksi')})
D(46,[C('Produk lalu bulan','Produk,Jan,Feb,Mar\nA,10,20,30\nB,7,8,9'),N('Tahun',2026,1900,9999)],(s,y)=>{
 let [h,r]=tabular(s),months='jan feb mar apr mei jun jul agu sep okt nov des'.split(' '),rows=r.flatMap(a=>a.slice(1).map((v,i)=>{let m=months.indexOf(h[i+1].toLowerCase().slice(0,3));check(m>=0,'Gunakan nama bulan Indonesia.');return [y+'-'+pad(m+1)+'-01',a[0],num(v)]}))
 return report(['Tanggal','Produk','Nilai'],rows,'Total awal '+sum(r.map(a=>sum(a.slice(1))))+' · Total akhir '+sum(rows.map(x=>x[2])))})
function distance(a,b){let d=range(b.length+1);for(let x of a){let p=d;d=[p[0]+1];for(let j=0;j<b.length;j++)d.push(Math.min(d[j]+1,p[j+1]+1,p[j]+Number(x!==b[j])))}return d.at(-1)}
D(47,[C('Nama,telepon · tanpa judul','Dina,08122\nDinna,08122\nDino,0888'),N('Toleransi beda karakter',1,0,5)],(s,t)=>{
 let r=rowData(s,2,500),hits=[]
 const norm=v=>v.replace(/\D/g,'').replace(/^62/,'0')
 r.forEach(([n,p],i)=>{check(n.length<=80);r.slice(i+1).forEach(([m,q],j)=>{if(distance(n.toLowerCase(),m.toLowerCase())<=t)hits.push([i+1,i+j+2,n,m,norm(p)&&norm(p)===norm(q)?'Telepon sama':'Periksa manual'])})})
 let z=report(['A','B','Nama','Mirip','Penguat'],hits,'Centang pasangan untuk menggabungkan data dalam file baru. Baris pertama menjadi acuan.')
 check(hits.length<=1000,'Terlalu banyak pasangan. Kurangi toleransi atau jumlah baris.')
 if(hits.length){z.html+='<div>'+hits.map(([i,j,x,y],n)=>'<label><input type="checkbox" value="'+n+'">'+esc(i+' '+x+' + '+j+' '+y)+'</label>').join('')+'</div><button class="ctl">Gabungkan pilihan</button>'
 z.bind=(el,put,fail,u,links)=>{el.lastChild.onclick=()=>{const group=range(r.length);for(let idx of el.querySelectorAll('input:checked')){let [i,j]=hits[idx.value],a=group[i-1],b=group[j-1];group.forEach((v,k)=>{if(v===b)group[k]=a})}links.replaceChildren();put(file('Pelanggan.csv',csvText([['Nama','Telepon','Alias'],...uniq(group).map(i=>[...r[i].slice(0,2),r.filter((v,k)=>group[k]===i&&k!==i).map(v=>v.join(' ')).join(' | ')])])))} } }
 return z})
async function archive(f){
 const Zip=await lib('zip');check(f.size<=50000000,'ZIP maksimal 50 MB.');let z=await Zip.loadAsync(f),items=Object.values(z.files).filter(o=>!o.dir)
 check(items.length<=3000&&sum(items.map(o=>o._data.uncompressedSize))<=90000000,'Isi arsip melebihi batas 90 MB atau 3.000 file.')
 items.forEach(o=>{check(!/(^\/|^[a-z]:|\\|(?:^|\/)\.\.(?:$|\/))/i.test(o.unsafeOriginalName||o.name),'Jalur arsip ditolak.')});return [z,items]
}
const tags=(el,n)=>Array.from(el.getElementsByTagNameNS('*',n))
async function xmlFile(z,key){let f=z.file(key);if(!f)return null;let s=await f.async('string');check(!/<!DOCTYPE/i.test(s),'XML tidak didukung.');return new DOMParser().parseFromString(s,'application/xml')}
D(48,[F('Workbook Excel','.xlsx')],async f=>{
 let [z,items]=await archive(f),res=[]
 for(let o of items.filter(x=>/^xl\/worksheets\/sheet\d+\.xml$/.test(x.name))){
 let doc=await xmlFile(z,o.name),m=new Map
 let line=0
 for(let row of tags(doc,'row')){
 line=Number(row.getAttribute('r'))||line+1;let pos=0
 for(let c of tags(row,'c')){
 let key=c.getAttribute('r')||excelColumn(pos+1)+line
 pos=Array.from(key.replace(/[0-9]/g,'')).reduce((v,k)=>v*26+k.charCodeAt(0)-64,0)
 m.set(key,tags(c,'f')[0]?.textContent||'')
 }}
 const norm=(v,i)=>v.replace(/(\$?[A-Z]+)(\d+)/g,(_,c,n)=>c+(+n-i))
 for(let [k,v]of m){let [,ch,j]=k.match(/^([A-Z]+)(\d+)$/)||[];let a=m.get(ch+(j-1)),b=m.get(ch+(+j+1))
 if(a&&b&&norm(a,j-1)===norm(b,+j+1)&&(!v||norm(v,+j)!==norm(a,j-1)))res.push([o.name,k,v||'Nilai tetap',a,b])}}
 return report(['Lembar','Sel','Isi','Atas','Bawah'],res,'Pemeriksaan pola vertikal. Rumus bersama dan sel kosong tanpa entri XML dapat terlewat.')})


// Surat, jualan, biaya
const client=()=>T('Pelanggan','Toko Lestari'),seller=()=>T('Nama usaha','Studio Mint'),qty=()=>N('Unit jadi',50,1),sign=s=>'<br><br><p>Hormat kami,</p><br><br>'+para(s)
D(1,[seller(),T('Judul','Surat keterangan'),day('Tanggal'),T('Kepada','Panitia'),A('Isi','Dengan ini kami menerangkan bahwa ...'),T('Penanda tangan','Rani')],(org,t,d,k,x,n)=>printed(org,'<hr>'+para(d)+'<h3>'+esc(t)+'</h3>'+para('Yth. '+k)+para(x)+sign(n)))
D(49,[seller(),client(),T('Nomor','INV-001'),day('Jatuh tempo'),C('Barang,jumlah,harga','Kaos,4,70000\nSablon,4,12000'),N('Diskon Rp',12000),N('Uang muka',100000)],(s,c,n,d,t,disc,dp)=>{
 let total=0,r=rowData(t,3).map(([k,q,v])=>{let a=num(q)*num(v);total+=a;return[k,q,rp(v),rp(a)]})
 return printed('Invoice '+n,para(s+' · '+c)+para('Jatuh tempo '+d)+table(['Barang','Qty','Satuan','Jumlah'],r)+para('Subtotal '+rp(total)+' · Diskon '+rp(disc)+' · DP '+rp(dp))+'<h3>Sisa '+rp(total-disc-dp)+'</h3>')})
D(50,[seller(),client(),T('Layanan','Desain identitas'),A('Lingkup','Logo, warna dan panduan merek'),N('Nilai',500000),day('Berlaku hingga'),T('Pembayaran','50% di awal, 50% saat selesai')],(s,c,l,x,v,d,p)=>printed('Penawaran '+l,para('Yth. '+c)+para(x)+para('Nilai '+rp(v)+'\nBerlaku hingga '+d+'\nPembayaran '+p)+sign(s)))
function spell(x){if(x<12)return ['','satu','dua','tiga','empat','lima','enam','tujuh','delapan','sembilan','sepuluh','sebelas'][x]
 if(x<20)return spell(x-10)+' belas'
 for(let [u,l]of [[1e12,'triliun'],[1e9,'miliar'],[1e6,'juta'],[1000,'ribu'],[100,'ratus'],[10,'puluh']])if(x>=u){let k=Math.floor(x/u);return ((k===1&&[100,1000].includes(u)?'se'+l:spell(k)+' '+l)+' '+spell(x%u)).trim()}}
D(51,[seller(),client(),N('Diterima Rp',125000,1),T('Untuk','Pembelian bahan'),day('Tanggal'),S('Status','Belum dikonfirmasi','Sudah diterima')],(s,c,v,t,d,m)=>{check(m==='Sudah diterima'&&Number.isInteger(v),'Pastikan pembayaran diterima dan nominal bulat.');return printed('Kuitansi',para(d+'\nDiterima dari '+c+'\n'+rp(v)+'\n'+spell(v)+' rupiah\nUntuk '+t)+sign(s))})
D(52,[N('Bahan',600000),N('Tenaga',150000),N('Overhead',50000),qty()],(a,b,c,q)=>'Total '+rp(a+b+c)+' · HPP per unit '+rp((a+b+c)/q))
D(53,[N('Modal',50000),N('Biaya tetap per unit',2000),N('Potongan %',4,0,99),N('Target %',20,0,99)],(c,f,p,m)=>{
 check(c+f>0&&m+p<100,'Periksa biaya dan persentase.');return report(['Basis','Harga','Laba','Margin %','Markup %'],[(c+f)*(1+m/100)/(1-p/100),(c+f)/(1-(m+p)/100)].map((v,i)=>{let l=v*(1-p/100)-c-f;return [i?'Margin':'Markup',Math.ceil(v),round(l),round(100*l/v),round(100*l/(c+f))]}))})
D(54,[seller(),C('Produk,harga,nama file','Kaos,75000,kaos.png\nTas,45000,tas.png'),F('Foto produk','image/*',true,true)],async(s,t,fs)=>{
 let cards=[]
 for(let [n,v,k]of rowData(t,2,100)){let f=fs.find(x=>x.name===k),src=f?(await photoCanvas(f,480)).toDataURL('image/jpeg',.8):''
 cards.push('<div>'+(src?'<img src="'+src+'">':'')+para(n+' · '+rp(num(v)))+'</div>')}
 return printed(s,'<section>'+cards.join('')+'</section>','section{display:grid;grid-template-columns:1fr 1fr;gap:6mm}section div{break-inside:avoid}section img{object-fit:contain;height:49mm;width:80mm}')})
const ts=s=>{let d=Date.parse(s);check(Number.isFinite(d),'Periksa waktu. Gunakan YYYY-MM-DD HH:mm.');return d}
D(55,[C('Pesanan · ref,nominal,waktu','AB,50000,2026-03-01 09:00'),C('Mutasi · ref,nominal,waktu','AB,45000,2026-03-01 09:15'),N('Toleransi menit',60)],(a,b,t)=>{
 let orders=rowData(a,3,2000),bank=rowData(b,3,2000),used=new Set
 let r=orders.map(([k,v,d])=>{let m=bank.filter(([ref,x,time])=>k===ref&&Math.abs(ts(time)-ts(d))<=60000*t)
 m.forEach(e=>used.add(e));let val=sum(m.map(e=>num(e[1])))
 return [k,v,val,m.length===0?'Tidak cocok':m.length>1||orders.filter(e=>e[0]===k).length>1?'Ganda · cek manual':val===num(v)?'Cocok':val<v?'Sebagian':'Lebih']})
 return report(['Ref','Order','Mutasi','Status'],r.concat(bank.filter(a=>!used.has(a)).map(a=>[a[0],'',a[1],'Tanpa pesanan'])))})
D(56,[A('Tempel chat','2 × hitam L\n1x merah XL\nAlamat menyusul')],s=>{
 let m=new Map,bad=[];for(let l of lines(s)){let a=l.match(/(\d+)\s*[x×*]\s*(.+?)\s+(XXXL|XXL|XL|XS|S|M|L|\d+)$/i);if(!a){bad.push(l);continue}let k=a[2].toLowerCase()+' '+a[3].toUpperCase();m.set(k,(m.get(k)||0)+ +a[1])}
 return report(['Produk','Jumlah','Tinjau manual'],[...Array.from(m,([k,v])=>[k,v,'']),...bad.map(x=>['','',x])],bad.length+' baris perlu ditinjau')})
D(57,[C('ID,bruto,biaya,retur,potongan','A,75000,5000,0,2000'),C('ID,pencairan','A,67500')],(a,b)=>{
 let pay=rowData(b,2),orders=rowData(a,5),keys=uniq([...orders,...pay].map(a=>a[0]))
 return report(['ID','Bruto','Biaya','Retur','Potongan','Seharusnya','Cair','Selisih'],keys.map(k=>{let data=orders.filter(a=>a[0]===k),[v,f,r,d]=range(4).map(i=>sum(data.map(a=>num(a[i+1])))),net=v-f-r-d,p=sum(pay.filter(a=>a[0]===k).map(a=>num(a[1])));return [k,v,f,r,d,net,p,p-net]}))})
D(58,[N('Harga awal',100000,1),N('Modal',60000),N('Biaya tetap',3000),N('Subsidi',5000),N('Target laba',10000),A('Mulai harga,komisi % dari harga jual','0,4\n85000,6')],(v,c,f,s,g,t)=>{
 let a=rowData(t,2).map(r=>r.map(num)).sort((x,y)=>x[0]-y[0]);let ok=a.map(([lo,p],i)=>{check(p>=0&&p<100);let x=Math.max(lo,Math.ceil((c+f+s+g)/(1-p/100)));return x<(a[i+1]?.[0]??Infinity)&&x<=v?x:Infinity})
 let min=Math.min(...ok);return Number.isFinite(min)?'Diskon maksimal '+rp(v-min)+' · Harga minimal '+rp(min):'Target laba tidak tercapai.'})
D(59,[client(),N('Jatah putaran',2),N('Tarif per putaran tambahan',50000),A('Putaran,revisi,status (dalam / luar)','1,Warna,dalam\n3,Ganti tema,luar')],(c,k,p,s)=>{
 let rows=rowData(s,3),charged=new Set;let r=rows.map(([i,t,a])=>{let extra=(num(i)>k||a==='luar')&&!charged.has(i);if(extra)charged.add(i);return[i,t,a,rp(extra?p:0)]})
 return printed('Usulan revisi untuk '+c,table(['Putaran','Revisi','Cakupan','Biaya'],r)+para('Tambahan untuk disetujui '+rp(charged.size*p)))})
D(60,[seller(),C('Klien,layanan,nominal,jatuh tempo','Nara,Desain,75000,2026-12-30\nTara,Hosting,35000,2026-12-31')],async(s,t)=>{
 let entries=[],idx=[['Klien','Tempo','Total']],groups=Map.groupBy(rowData(t,4,500),a=>a[0]+'|'+a[3])
 for(let rows of groups.values()){let [c,,,d]=rows[0],path=idx.length+'-'+safeName(c),v=sum(rows.map(a=>num(a[2])));idx.push([c,d,v])
 entries.push([path+'/invoice.html','<!doctype html><meta charset="utf-8"><h1>Invoice '+esc(s)+'</h1>'+para(c)+table(['Layanan','Biaya'],rows.map(a=>[a[1],rp(a[2])]))+para('Total '+rp(v)+' · Jatuh tempo '+d)],[path+'/pesan.txt','Halo '+c+', terlampir tagihan dari '+s+' sebesar '+rp(v)+' untuk pembayaran sebelum '+d+'. Terima kasih.'])}
 return out(groups.size+' tagihan HTML siap cetak',[await bundle([...entries,['index.csv',csvText(idx)]])])})


// Teks & belajar
const title=(s,keep=[])=>s.replace(/[\p{L}\d]+/gu,w=>keep.find(k=>k.toLowerCase()===w.toLowerCase())||w[0].toUpperCase()+w.slice(1).toLowerCase())
const essay=()=>A('Naskah','Hari ini kami belajar SQL.\n\nLatihan dimulai pukul 08.00.')
D(61,[essay(),N('Kata per menit',200,1)],(s,n)=>{let w=s.trim()?s.trim().split(/\s+/).length:0;return w+' kata · '+[...s].length+' karakter · '+s.split(/\n\s*\n/).filter(v=>v.trim()).length+' paragraf · '+Math.ceil(60*w/n)+' detik baca'})
D(62,[A('Salinan teks','Pembe-\nlajaran mesin\nsangat menarik.\n\nBab dua.'),S('Tanda hubung akhir baris','Gabungkan kata','Pertahankan')],(s,m)=>s.replace(/-\s*?\n(?=\p{L})/gu,m==='Gabungkan kata'?'':'-').replace(/([^\n])\n(?!\n)/g,'$1 '))
D(63,[essay(),S('Gaya','Judul','Kapital','Kecil','Kalimat'),T('Pengecualian','SQL,AI,MintTuck')],(s,m,k)=>{
 let a=listOf(k),v=m==='Judul'?title(s):m==='Kapital'?s.toUpperCase():m==='Kecil'?s.toLowerCase():s.toLowerCase().replace(/(^|[.!?]\s+)(\p{L})/gu,x=>x.toUpperCase())
 return v.replace(/[\p{L}\d]+/gu,w=>a.find(k=>k.toLowerCase()===w.toLowerCase())||w)})
D(64,[A('Markdown · judul, daftar, tebal, miring','# Catatan\n- **Latihan** satu\n- *Rangkuman*'),S('Gaya','Sans','Serif')],(s,m)=>{
 let html=s.split('\n').map(v=>{let h=esc(v).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*([^*]+)\*/g,'<i>$1</i>');return /^#/.test(h)?'<h3>'+h.replace(/^#+ /,'')+'</h3>':'<p>'+h.replace(/^[-*] /,'• ')+'</p>'}).join('')
 return printed('Catatan','<section style="font-family:'+(m==='Serif'?'serif':'sans-serif')+'">'+html+'</section>')})
const quiz=()=>C('Pertanyaan,jawaban','Ibu kota Jepang,Tokyo\nHasil 8 × 6,48')
for(let id of [65,66])D(id,id===65?[quiz()]:[quiz(),N('Durasi seluruh kuis (detik)',90,5,3600)],(s,t)=>{
 let items=shuffle(rowData(s,2)),i=0,miss=[],end=Date.now()+1000*t
 return out('',[],'<div class="box"></div>',(el,put)=>{
 let timer,box=el.firstChild
 function finish(){clearInterval(timer);let wrong=[...miss,...items.slice(i)];box.innerHTML='<h3>Benar '+(items.length-wrong.length)+' / '+items.length+'</h3>'+table(['Pelajari lagi','Jawaban'],wrong);put(file('Latihan.csv',csvText(wrong)))}
 function step(){
 if(i>=items.length)return finish()
 let [q,a]=items[i];box.innerHTML='<small>'+ (i+1)+' / '+items.length+' <b></b></small>'+para(q)+(t?'<input aria-label="Jawaban"><button class="ctl">Jawab</button>':'<button class="ctl">Balik kartu</button>')
 const answer=ok=>{if(!ok)miss.push(items[i]);i++;step()}
 box.querySelector('button').onclick=()=>{if(t){if(Date.now()>=end)return finish();answer(box.querySelector('input').value.trim().toLowerCase()===a.toLowerCase())}else{box.innerHTML=para(a)+'<button class="ctl">Ingat</button><button class="ctl">Ulangi</button>';box.firstElementChild.nextElementSibling.onclick=()=>answer(true);box.lastChild.onclick=()=>answer(false)}}
 }
 step();if(t)timer=setInterval(()=>{let left=Math.ceil((end-Date.now())/1000);if(left<=0)return finish();box.querySelector('b').textContent=' · '+left+' detik'},300)
 return ()=>clearInterval(timer)})
},'Mulai latihan')
D(67,[A('Teks','Hasil [1] dan [3]–[5].'),C('Daftar pustaka','[1] A\n[2] B\n[3] C')],(s,t)=>{
 let ids=[],refs=lines(t).map(x=>+x.match(/^\[?(\d+)/)?.[1]).filter(Boolean)
 for(let m of s.replace(/\]\s*[-–—]\s*\[/g,'-').matchAll(/\[([\d,\s–—-]+)\]/g))for(let p of m[1].split(',')){let [x,y]=p.split(/[-–—]/).map(Number);check((y||x)-x<2000);for(let i=x;i<=(y||x);i++)ids.push(i)}
 return report(['Nomor','Jumlah kutipan','Status'],uniq([...ids,...refs]).sort((a,b)=>a-b).map(i=>[i,ids.filter(v=>v===i).length,!refs.includes(i)?'Rujukan hilang':!ids.includes(i)?'Tidak dikutip':'Ada']), 'Pemeriksaan nomor saja, bukan keabsahan sumber.')})
D(68,[essay(),A('Caption satu per baris','Gambar 1. Contoh\nTabel II. Hasil')],(s,t)=>{
 const roman=k=>{if(+k)return +k;let v={I:1,V:5,X:10,L:50,C:100};return sum([...k].map((c,i)=>v[c]<v[k[i+1]]?-v[c]:v[c]))}
 const find=x=>[...x.toUpperCase().matchAll(/\b(GAMBAR|TABEL)\s+(\d+|[IVXLC]+)\b/g)].map(m=>m[1]+' '+roman(m[2]))
 let refs=find(s),cap=find(t),rows=[]
 for(let k of ['GAMBAR','TABEL']){let n=Math.max(0,...[...refs,...cap].filter(a=>a.startsWith(k)).map(a=>+a.split(' ')[1]));check(n<2000);for(let i=1;i<=n;i++){let id=k+' '+i,c=cap.filter(v=>v===id).length;rows.push([id,c,c>1?'Ganda':!c?'Nomor terlewat':!refs.includes(id)?'Tidak dirujuk':'Ada'])}}
 return report(['Jenis','Caption','Status'],rows)})
const attr=(el,k)=>el?.getAttribute('w:'+k)
D(69,[Z()],async f=>{let [z]=await archive(f),doc=await xmlFile(z,'word/document.xml'),meta=await xmlFile(z,'docProps/core.xml'),cm=await xmlFile(z,'word/comments.xml');check(doc,'DOCX tidak valid.')
 return report(['Pemeriksaan','Hasil'],[['Komentar',cm?tags(cm,'comment').length:0],['Revisi',sum(['ins','del','moveFrom','moveTo'].map(k=>tags(doc,k).length))],['Sorotan',tags(doc,'highlight').length],['Penulis',meta?tags(meta,'creator')[0]?.textContent||'—':'—']])})
D(70,[Z(),T('Lebar,tinggi mm','210,297'),T('Margin atas,kanan,bawah,kiri mm','25,25,25,25'),T('ID gaya yang diizinkan','Normal,Heading1,Heading2')],async(f,k,m,s)=>{
 let [z]=await archive(f),doc=await xmlFile(z,'word/document.xml');check(doc)
 let rows=[]
 for(let [j,sec]of tags(doc,'sectPr').entries())for(let [i,key]of ['w','h','top','right','bottom','left'].entries()){
 let val=attr(tags(sec,i<2?'pgSz':'pgMar')[0],key),mm=round(+val*25.4/1440),goal=listOf(k+','+m)[i]
 rows.push(['Bagian '+(j+1)+' '+key,val?mm:'?',goal,!val?'Warisan':Math.abs(mm-num(goal))<.6?'OK':'Cek'])}
 for(let [id,p] of Map.groupBy(tags(doc,'p'),x=>attr(tags(x,'pStyle')[0],'val')||'?'))rows.push(['Gaya '+id,p.length+' paragraf',s,id==='?'?'Warisan':listOf(s).includes(id)?'OK':'Cek'])
 return report(['Unsur','Nilai','Target','Status'],rows)})
D(71,[essay(),A('Revisi','Latihan dimulai pukul 09.00.\n\nHari ini kami belajar SQL.')],(a,b)=>{
 let x=lines(a),y=lines(b),key=t=>t.replace(/[\d.,]+/g,'#')
 return report(['Posisi lama','Baru','Status','Teks'],[...y.map((t,i)=>{let j=x.indexOf(t),k=x.findIndex(s=>key(t)===key(s));return [(j<0?k:j)+1||'',i+1,j===i?'Tetap':j>=0?'Pindah':k>=0?'Angka berubah':'Baru / revisi',t]}),...x.flatMap((v,i)=>y.some(t=>key(t)===key(v))?[]:[[i+1,'','Dihapus',v]])])})
D(72,[C('Topik,level,soal,kunci','MTK,1,1+2,3\nMTK,1,4+3,7\nIPS,2,Kota A,A\nIPS,2,Kota B,B')],async s=>{
 let versions=[[],[]]
 for(let g of Map.groupBy(rowData(s,4),a=>JSON.stringify(a.slice(0,2))).values()){let start=+(versions[0].length>versions[1].length);shuffle(g).forEach((r,i)=>versions[(start+i)%2].push(r))}
 check(versions[1].length,'Minimal dua soal.')
 return out('Pembagian A/B · '+versions.map(a=>a.length).join(' / ')+' soal',[await bundle(versions.flatMap((a,i)=>{const name=i?'B':'A',r=shuffle(a);return [[name+'.txt',r.map((x,j)=>j+1+'. '+x[2]).join('\n')],[name+'-kunci.csv',csvText(r.map((x,j)=>[j+1,x[3],x[0],x[1]]))]]}))])})


// Uang dan rumah tangga
const DAY=86400000,iso=i=>new Date(i*DAY).toISOString().slice(0,10),dateNo=d=>{let n=ts(d+'T00:00:00Z')/DAY;check(iso(n)===d,'Tanggal tidak valid.');return n},weekday=d=>new Date(d*DAY).getUTCDay(),days=(a,b)=>{let x=dateNo(a),n=dateNo(b)-x+1;check(n>0&&n<=3660,'Pilih rentang 1–3660 hari.');return range(n).map(i=>x+i)}
const allocation=(keys,weights,total)=>{let w=sum(weights);check(w>0&&total>=0&&Number.isInteger(total)&&weights.every(v=>v>=0),'Periksa jumlah rupiah dan bobot.')
 let running=0;return keys.map((k,i)=>{let before=Math.round(total*running/w);running+=weights[i];return [k,Math.round(total*running/w)-before]})}
D(73,[C('Menu,total,pemesan dipisahkan |','Nasi,35000,Ana|Raka\nKopi,13000,Raka'),N('Pajak Rp',5000),N('Biaya bersama',2000),N('Diskon',0)],(s,p,f,d)=>{
 let m=new Map;for(let [,v,t]of rowData(s,3)){let names=uniq(listOf(t));check(names.length);for(let k of names)m.set(k,(m.get(k)||0)+num(v)/names.length)}
 let total=Math.round(sum([...m.values()]))+p+f-d
 return report(['Nama','Bayar Rp'],allocation([...m.keys()],[...m.values()],total),'Total '+rp(total)+' · Biaya tambahan proporsional')})
D(74,[T('Bulan YYYY-MM','2026-12'),A('Tanggal,kategori,keterangan,nominal negatif untuk pengeluaran · boleh kosong',''),S('Tindakan','Lihat','Tambahkan ke perangkat','Ganti bulan dengan input')],(m,s,op)=>{
 check(/^\d{4}-\d{2}$/.test(m));let key=typeof localKey==='function'?localKey('mt-cash-'+m):'mt-cash-'+m,r=JSON.parse(localStorage.getItem(key)||'[]')
 if(op!=='Lihat'){let a=s.trim()?rowData(s,4):[];for(let [d,,,v]of a){dateNo(d);check(d.startsWith(m),'Tanggal di luar bulan.');num(v)}
 if(!a.length&&r.length)throw Error('Isi transaksi dahulu agar catatan lama tidak kosong.')
 r=op==='Tambahkan ke perangkat'?[...r,...a]:a;localStorage.setItem(key,JSON.stringify(r))}
 return report(['Tanggal','Kategori','Keterangan','Nominal'],r,'Saldo bulan '+rp(sum(r.map(x=>+x[3])))+' · Data tersimpan di browser ini','Kas-'+m)},'Jalankan pilihan')
D(75,[N('Dana',2500000),A('Pos,alokasi','Kos,800000\nMakan,900000\nInternet,125000')],(v,s)=>{let r=rowData(s,2);return report(['Pos','Nilai'],r,'Sisa '+rp(v-sum(r.map(x=>num(x[1])))))})
D(76,[N('Target',12000000),N('Saldo',3000000),day('Mulai'),day('Tenggat','2027-12-01'),S('Periode','Bulanan','Mingguan','Harian')],(t,v,a,b,m)=>{
 let n=days(a,b).length,per=m==='Bulanan'?Math.max(1,(+b.slice(0,4)-a.slice(0,4))*12+ +b.slice(5,7)-a.slice(5,7)):Math.ceil(n/(m==='Mingguan'?7:1));return per+' setoran · '+rp(Math.ceil(Math.max(0,t-v)/per))+' per periode'})
D(77,[A('Produk,isi,unit (g/kg/ml/l/pcs),harga','A,500,g,9000\nB,1,kg,17000')],s=>{
 let rows=rowData(s,4).map(([k,v,u,p])=>{let [f,unit]=({kg:[1000,'g'],g:[1,'g'],ml:[1,'ml'],l:[1000,'ml'],pcs:[1,'pcs']})[u]||[];check(unit&&num(v)>0,'Periksa satuan.');return [k,f*v,unit,round(num(p)/(v*f))]})
 return report(['Produk','Isi','Unit','Rp/unit'],rows.sort((a,b)=>a[2].localeCompare(b[2])||a[3]-b[3]))})
const ics=events=>{const clean=s=>String(s).replace(/[\\;,]/g,'\\$&').replace(/\r?\n/g,'\\n').replaceAll('\r','')
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MintTuck//ID',...events.flatMap(([name,date,start,end],i)=>{
 let d=dateNo(date),today=date.replaceAll('-','');if(start)check(minute(end)>minute(start),'Jam akhir harus setelah mulai.')
 return ['BEGIN:VEVENT','UID:'+Date.now()+'-'+i+'@minttuck','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z',...(start?['DTSTART:'+today+'T'+start.replace(':','')+'00','DTEND:'+today+'T'+end.replace(':','')+'00']:['DTSTART;VALUE=DATE:'+today,'DTEND;VALUE=DATE:'+iso(d+1).replaceAll('-','')]),'SUMMARY:'+clean(name),'END:VEVENT']}),'END:VCALENDAR',''].join('\r\n')}
D(78,[C('Tagihan,tanggal,nominal','Internet,2026-12-09,150000\nKos,2026-12-01,500000')],s=>out('Acara sepanjang hari',[file('Tagihan.ics',ics(rowData(s,3).map(([n,d,v])=>[n+' '+rp(num(v)),d]))) ]))
D(79,[N('Total tagihan',1200000),A('Nama,masuk,keluar (inklusif)','Ana,2026-12-01,2026-12-31\nRia,2026-12-12,2026-12-31'),S('Dasar','Per hari dihuni','Orang-hari')],(v,s,m)=>{
 let r=rowData(s,3,100),units=r.map(([,a,b])=>days(a,b)),count=new Map
 units.flat().forEach(d=>count.set(d,(count.get(d)||0)+1));let w=units.map(a=>sum(a.map(d=>m==='Orang-hari'?1:1/count.get(d))))
 return report(['Nama','Bayar Rp'],allocation(r.map(a=>a[0]),w,v))})
D(80,[C('Pengutang,penerima,jumlah','Ana,Bima,10000\nBima,Dita,8000')],s=>{
 let m=new Map;for(let [a,b,v] of rowData(s,3)){m.set(a,(m.get(a)||0)-num(v));m.set(b,(m.get(b)||0)+num(v))}
 let debt=[...m].filter(a=>a[1]<0),r=[]
 for(let [k,v]of m)for(let d of debt){if(v<=0)break;let x=Math.min(v,-d[1]);if(x){r.push([d[0],k,x]);v-=x;d[1]+=x}}
 return report(['Dari','Ke','Rp'],r,'Usulan penyelesaian saja.')})
D(81,[C('Tanggal,pedagang,jumlah','2026-10-02,Aplikasi X,25000\n2026-11-03,Aplikasi X,25000'),N('Toleransi %',5)],(s,t)=>{
 let hits=[];for(let g of Map.groupBy(rowData(s,3),x=>x[1].toLowerCase()).values()){g.sort();g.forEach(([d,k,v],i)=>{if(!i)return;let [last,,n]=g[i-1],gap=dateNo(d)-dateNo(last);if(gap>=25&&gap<=35&&Math.abs(num(v)-num(n))<=Math.abs(n)*t/100)hits.push([k,last,d,v])})}
 return report(['Pedagang','Awal','Berikut','Rp'],hits,'Konfirmasi transaksi berulang sebelum bertindak.')})
D(82,[C('Bank · tanggal,nominal','2026-12-10,-50000'),C('Isi ulang · tanggal,nominal','2026-12-10,50000'),N('Jeda hari',1)],(a,b,d)=>{
 let r=rowData(b,2,2000),s=rowData(a,2,2000)
 return report(['Bank','Rp','Isi ulang','Status'],s.map(([t,v])=>{let hits=r.filter(([u,m])=>Math.abs(num(v))===num(m)&&Math.abs(dateNo(u)-dateNo(t))<=d);return [t,v,hits.map(x=>x[0]).join(' / '),!hits.length?'Tidak ada':hits.length>1||s.filter(x=>Math.abs(x[1])===Math.abs(v)).length>1?'Ambigu':'Cek transfer internal']}))})
D(83,[day('Mulai'),day('Sehari sebelum gajian','2026-12-31'),N('Saldo',1500000),N('Belanja per hari',35000),N('Batas saldo',200000),A('Tanggal,arus kas (+/-)','2026-12-07,-500000')],(a,b,v,p,m,s)=>{
 let t=s?rowData(s,2):[],rows=days(a,b).map(d=>{let x=sum(t.filter(r=>r[0]===iso(d)).map(r=>num(r[1])));v+=x-p;return[iso(d),x,v]});return report(['Tanggal','Arus','Saldo'],rows,'Pertama di bawah batas · '+(rows.find(r=>r[2]<m)?.[0]||'Tidak ada'))})
D(84,[N('Target isi bulat',1250,1,100000),A('Paket,isi,harga','Mini,250,5500\nBesar,1000,18000')],(n,s)=>{
 let r=rowData(s,3,30);r.forEach(a=>check(Number.isInteger(num(a[1]))&&a[1]>0&&num(a[2])>0))
 let cost=[0],pick=[],c=r.map(()=>0)
 for(let i=1;i<=n;i++){cost[i]=Infinity;r.forEach(([,v,p],j)=>{let x=+p+cost[Math.max(0,i-v)];if(x<cost[i]){cost[i]=x;pick[i]=j}})}
 check(Number.isInteger(n));for(let i=n;i>0;i-=r[pick[i]][1])c[pick[i]]++
 return report(['Paket','Jumlah','Isi'],r.map(([k,v],i)=>[k,c[i],c[i]*v]),'Total minimum '+rp(cost[n]))})


// Jadwal & tim
const people=()=>A('Nama, satu per baris','Nara\nAlim\nBima\nDini'),from=()=>day('Mulai'),to=()=>day('Sampai','2026-12-31'),off=()=>A('Hari libur YYYY-MM-DD','2026-12-25')
const minute=t=>{check(/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t),'Gunakan HH:mm.');return +t.slice(0,2)*60+ +t.slice(3)},clock=n=>pad(Math.floor(n/60))+':'+pad(n%60)
D(85,[people(),from(),to(),N('Orang per hari',1,1,100)],(s,a,b,n)=>{let v=lines(s);check(n<=v.length);let rows=days(a,b).map((d,i)=>[iso(d),range(n).map(j=>v[(i*n+j)%v.length]).join(', ')]);return {...report(['Tanggal','Piket'],rows),print:true}})
D(86,[people(),N('Kelompok',2,1)],(s,n)=>{let v=shuffle(lines(s));check(n<=v.length);return report(['Kelompok','Anggota'],range(n).map(i=>[i+1,v.filter((_,j)=>j%n===i).join(', ')]))},'Acak kelompok')
D(87,[C('Nama,masuk,pulang,jeda menit','Nara,22:00,06:00,30')],s=>{let r=rowData(s,4).map(([k,a,b,t])=>{let v=(minute(b)-minute(a)+1440)%1440-num(t);check(v>=0,'Jeda melebihi durasi.');return[k,a,b,v,clock(v)]});return report(['Nama','Mulai','Akhir','Menit','Jam'],r,'Total '+clock(sum(r.map(a=>a[3]))))})
D(88,[from(),to(),off(),S('Akhir pekan','Sabtu dan Minggu','Minggu','Tidak ada')],(a,b,s,m)=>{
 let work=days(a,b).filter(d=>!(m==='Minggu'?weekday(d)===0:m==='Tidak ada'?false:[0,6].includes(weekday(d)))&&!lines(s).includes(iso(d)));return report(['Hari kerja'],work.map(d=>[iso(d)]),work.length+' hari aktif')})
D(89,[C('Acara,tanggal,mulai,akhir','Rapat,2026-12-01,08:00,09:00\nLatihan,2026-12-03,16:00,17:00'),S('Ekspor','Gabung','Pisah')],async(s,m)=>{let t=rowData(s,4,500);return out('Gunakan waktu lokal kalender',[m==='Gabung'?file('Agenda.ics',ics(t)):await bundle(t.map((r,i)=>[i+1+'.ics',ics([r])]))])})
D(91,[C('Nama,peran,mulai,selesai,waktu sif yang diinginkan (YYYY-MM-DD HH:mm)','Ana,Kasir,2026-12-01 09:00,2026-12-01 12:00,2026-12-02 09:00\nBima,Kasir,2026-12-02 09:00,2026-12-02 12:00,2026-12-03 09:00\nRia,Kasir,2026-12-03 09:00,2026-12-03 12:00,2026-12-01 09:00'),N('Istirahat jam',8)],(s,h)=>{
 let r=rowData(s,5,150),ok=(a,b)=>a[0]!==b[0]&&a[1]===b[1]&&ts(a[4])===ts(b[2])&&!r.some(x=>x!==a&&x[0]===a[0]&&ts(x[2])<ts(b[3])+h*36e5&&ts(b[2])<ts(x[3])+h*36e5),res=[]
 let next=r.map(a=>r.map((b,j)=>ok(a,b)?j:-1).filter(j=>j>=0))
 for(let i in r)for(let j of next[i])if(j>+i)for(let k of next[j])if(k>+i&&next[k].includes(+i))res.push([i,j,k].map(a=>r[a][0]+' → '+r[a][4]))
 return report(['Rotasi A','Rotasi B','Rotasi C'],res)})
D(92,[A('Nama,dari,sampai','Ana,08:00,12:00\nRia,09:00,11:30\nAlim,09:30,10:30'),N('Durasi menit',60,1,1440),N('Langkah menit',30,1,120)],(s,d,step)=>{
 let r=rowData(s,3,500),names=uniq(r.map(a=>a[0])),v=[]
 for(let i=0;i+d<1440;i+=step){let free=uniq(r.filter(([,a,b])=>minute(a)<=i&&minute(b)>=i+d).map(x=>x[0]));if(free.length)v.push([clock(i),clock(i+d),free.length,names.filter(n=>!free.includes(n)).join(', ')])}
 return report(['Mulai','Akhir','Hadir','Bentrok'],v.sort((a,b)=>b[2]-a[2]))})
D(93,[A('Nama,total sebelumnya,akhir pekan sebelumnya','Ana,5,2\nBima,4,1\nNara,3,1'),from(),to()],(s,a,b)=>{
 let r=rowData(s,3).map(([k,x,y])=>({k,x:num(x),y:num(y)})),prev
 return report(['Tanggal','Piket','Jumlah kumulatif','Akhir pekan'],days(a,b).map(d=>{let w=[0,6].includes(weekday(d)),score=t=>t.x+(w?2*t.y:0)+(prev===t?2:0);r.sort((a,b)=>score(a)-score(b));prev=r[0];prev.x++;if(w)prev.y++;return[iso(d),prev.k,prev.x,prev.y]}))})
D(94,[C('Kegiatan,ruang,mulai,akhir · satu hari','Rapat,A,08:00,10:00\nKelas,A,09:50,11:00'),T('Ruangan','A,B,C'),N('Persiapan menit',15)],(s,k,t)=>{
 let r=rowData(s,4,500),res=[]
 r.forEach((a,i)=>{let clash=b=>a!==b&&minute(a[2])<minute(b[3])+t&&minute(b[2])<minute(a[3])+t
 for(let b of r.slice(0,i))if(b[1]===a[1]&&clash(b))res.push([a[0],b[0],a[1],listOf(k).filter(n=>!r.some(y=>y[1]===n&&clash(y))).join(', ')||'Penuh'])})
 return report(['Acara','Bentrok','Ruang','Alternatif'],res)})
D(95,[C('Nama,lintang,bujur · pertama titik asal','Awal,-7.31,112.72\nB,-7.5,112.6\nC,-7.32,112.71')],s=>{
 let r=rowData(s,3,500),v=r.shift(),rows=[[v[0],0]],total=0
 while(r.length){let dist=a=>Math.hypot(num(v[1])-num(a[1]),(num(v[2])-num(a[2]))*Math.cos((+v[1]+ +a[1])*Math.PI/360))*111.2;let ix=0,d=dist(r[0]);r.forEach((a,i)=>{let x=dist(a);if(x<d){d=x;ix=i}});v=r.splice(ix,1)[0];total+=d;rows.push([v[0],round(d)])}
 return report(['Titik','Km dari sebelumnya'],rows,'Perkiraan lokal '+round(total)+' km · tanpa kondisi jalan')})
D(96,[day('Tenggat','2026-12-31'),A('Tugas,durasi hari,prasyarat (pisah |)','Survei,2,\nDesain,4,Survei\nCetak,2,Desain'),off(),day('Paling awal tersedia')],(d,s,o,a)=>{
 let r=rowData(s,2,300).map(([name,v,k])=>({name,v:num(v),deps:listOf(k||'')})),libur=lines(o)
 const prev=x=>{while([0,6].includes(weekday(x))||libur.includes(iso(x)))x--;return x}
 const calc=(t,path=[])=>{check(!path.includes(t),'Ketergantungan berputar.');if(t.start)return t.start;check(t.v>0&&t.v<3650&&Number.isInteger(t.v)&&t.deps.every(k=>r.some(v=>v.name===k)),'Cek durasi dan prasyarat.')
 t.end=prev(Math.min(dateNo(d),...r.filter(x=>x.deps.includes(t.name)).map(x=>calc(x,[...path,t])-1)));let k=t.end;for(let j=1;j<t.v;j++)k=prev(k-1);return t.start=k}
 return report(['Tugas','Mulai','Selesai','Status'],r.map(t=>[t.name,iso(calc(t)),iso(t.end),t.start<dateNo(a)?'Bentrok':'OK']))})


// Gambar, sensor, pratinjau
function canvas(w,h){let c=document.createElement('canvas');check(w>0&&h>0&&w*h<=16000000&&Math.max(w,h)<=16000,'Batasi kanvas hingga 16 megapiksel.');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c}
const ctx=c=>c.getContext('2d',{willReadFrequently:true}),blobOf=(c,type='image/png',q=.92)=>new Promise((resolve,reject)=>c.toBlob(o=>o&&o.type===type?resolve(o):reject(Error('Format atau ukuran tidak didukung browser.')),type,q))
async function photoCanvas(f,max=16000){
 check(f&&f.size<=25000000,'Gunakan gambar di bawah 25 MB.');let pic=await createImageBitmap(f)
 try{let sc=Math.min(1,max/Math.max(pic.width,pic.height)),c=canvas(sc*pic.width,sc*pic.height);ctx(c).drawImage(pic,0,0,c.width,c.height);return c}finally{pic.close()}}
const pixels=c=>ctx(c).getImageData(0,0,c.width,c.height),color=(l,v='#ffffff')=>T(l,v,'color'),rgb=k=>k.match(/[a-f\d]{2}/gi).map(t=>parseInt(t,16)),hex=a=>'#'+Array.from(a).slice(0,3).map(x=>Math.round(x).toString(16).padStart(2,'0')).join(''),delta=(a,i,k)=>Math.max(...k.map((v,j)=>Math.abs(v-a[i+j]))),paint=(c,col)=>{let g=ctx(c);g.fillStyle=col;g.fillRect(0,0,c.width,c.height)}
async function picResult(c,name='Hasil.png',text='',type='image/png'){
 let data=await blobOf(c,type)
 return out([text,c.width+' × '+c.height+' px'].filter(Boolean).join(' · '),[file(name,data)],'',el=>{el.append(c)})}
const tolerance=()=>N('Toleransi warna',35,0,255),pct=(l,n)=>N(l+' %',n,0,100)
function montage(cards,text='',files=[]){return out(text,files,'<div class="previews"></div>',el=>{for(let [name,c]of cards){let d=document.createElement('div');d.textContent=name;d.append(c);el.lastChild.append(d)}})}
D(13,[I(),S('Mode','Sisi terpanjang px','Persen'),N('Ukuran',1080,1,12000)],async(f,m,n)=>{
 let a=await photoCanvas(f),s=m==='Persen'?n/100:n/Math.max(a.width,a.height),c=canvas(a.width*s,a.height*s);ctx(c).drawImage(a,0,0,c.width,c.height);return picResult(c)})
D(14,[I(),S('Rasio','1:1','4:5','9:16','Bebas'),pct('Lebar area',90),pct('Tinggi bebas',70),pct('Posisi horizontal',50),pct('Posisi vertikal',50)],async(f,r,w,h,x,y)=>{
 let a=await photoCanvas(f),[m,n]=r.split(':').map(Number),ww=a.width*w/100,hh=m?ww*n/m:a.height*h/100
 if(hh>a.height){ww*=a.height/hh;hh=a.height}
 let c=canvas(ww,hh);return out('Seret pratinjau untuk menggeser area pemotongan.',[],'<button class="ctl">Simpan potongan</button>',(el,put,fail,url,links)=>{
 let start=null;const draw=()=>{links.replaceChildren();ctx(c).clearRect(0,0,c.width,c.height);ctx(c).drawImage(a,(a.width-ww)*x/100,(a.height-hh)*y/100,ww,hh,0,0,c.width,c.height)}
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY,x,y]}
 c.onpointermove=e=>{if(!start)return;let rect=c.getBoundingClientRect();x=Math.min(100,Math.max(0,start[2]+(start[0]-e.clientX)*100/rect.width));y=Math.min(100,Math.max(0,start[3]+(start[1]-e.clientY)*100/rect.height));draw()}
 c.onpointerup=c.onpointercancel=()=>start=null;el.insertBefore(c,el.lastChild);draw()
 el.lastChild.onclick=async()=>{try{links.replaceChildren();put(file('Potongan.png',await blobOf(c)))}catch(e){fail(e)}}
 })})
D(15,[I(),S('Format','PNG','JPG','WebP'),color('Latar JPG')],async(f,m,k)=>{
 let c=await photoCanvas(f);if(m==='JPG'){ctx(c).globalCompositeOperation='destination-over';paint(c,k)}return picResult(c,'Gambar.'+m.toLowerCase(),'','image/'+(m==='JPG'?'jpeg':m.toLowerCase()))})
D(17,[I(),N('Jumlah warna',5,1,15)],async(f,n)=>{
 let c=await photoCanvas(f,1000),a=pixels(c).data,groups=new Map
 for(let i=0;i<a.length;i+=4){if(a[i+3]<64)continue;let k=(a[i]>>5)*64+(a[i+1]>>5)*8+(a[i+2]>>5),g=groups.get(k)||[0,0,0,0];for(let j=0;j<3;j++)g[j]+=a[i+j];g[3]++;groups.set(k,g)}
 let palette=[...groups.values()].sort((a,b)=>b[3]-a[3]).slice(0,n).map(g=>hex(g.map(v=>v/g[3])))
 check(palette.length,'Tidak ada piksel terlihat.')
 return out('Ketuk foto untuk mengambil sampel. Pilih kode untuk menyalin.',[file('Palet.svg','<svg xmlns="http://www.w3.org/2000/svg" width="'+palette.length*100+'" height="100">'+palette.map((k,i)=>'<rect x="'+i*100+'" width="100" height="100" fill="'+k+'"/>').join('')+'</svg>')],'<div class="colorRow"></div>',el=>{
 let row=el.querySelector('.colorRow')
 function add(k){let btn=document.createElement('button');btn.style.borderColor=k;btn.textContent=k;btn.onclick=async()=>{try{await navigator.clipboard.writeText(k);notify('Disalin')}catch{notify(k)}};row.append(btn)}
 palette.forEach(add);el.append(c);c.onclick=e=>{let r=c.getBoundingClientRect();add(hex(ctx(c).getImageData((e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height,1,1).data))}})
})
D(18,[I('Pilih beberapa foto',true),N('Kolom',2,1,8),N('Ukuran tiap sel px',480,50,1800),N('Jarak px',12,0,100),S('Rasio','1:1','4:5','16:9'),color('Latar')],async(fs,n,w,g,m,k)=>{
 let [x,y]=m.split(':'),h=w*y/x,r=Math.ceil(fs.length/n),c=canvas(n*(w+g)+g,r*(h+g)+g);paint(c,k)
 for(let [i,f]of fs.entries()){let a=await photoCanvas(f,2000),s=Math.max(w/a.width,h/a.height);ctx(c).drawImage(a,(a.width-w/s)/2,(a.height-h/s)/2,w/s,h/s,g+i%n*(w+g),g+Math.floor(i/n)*(h+g),w,h)}
 return picResult(c)})
function knock(c,k,t){
 const im=pixels(c),a=im.data,w=c.width,h=c.height,stack=new Int32Array(w*h),seen=new Uint8Array(w*h);let size=0
 const push=i=>{if(!seen[i]&&(a[4*i+3]===0||delta(a,4*i,k)<=t)){seen[i]=1;stack[size++]=i}}
 for(let i=0;i<w;i++){push(i);push(w*(h-1)+i)}for(let i=0;i<h;i++){push(i*w);push(i*w+w-1)}
 while(size){let i=stack[--size];a[4*i+3]=0;if(i%w)push(i-1);if(i%w<w-1)push(i+1);if(i>=w)push(i-w);if(i<w*(h-1))push(i+w)}
 ctx(c).putImageData(im,0,0);return a}
D(19,[I(),color('Warna tepi'),tolerance()],async(f,k,t)=>{let c=await photoCanvas(f);knock(c,rgb(k),t);return picResult(c,'Transparan.png')})
D(20,[I(),color('Latar asal'),pct('Kekuatan koreksi',80)],async(f,k,t)=>{
 let c=await photoCanvas(f),im=pixels(c),a=im.data,base=rgb(k)
 for(let i=0;i<a.length;i+=4){let alpha=a[i+3]/255;if(alpha>0&&alpha<1)for(let j=0;j<3;j++)a[i+j]+=(a[i+j]-base[j])*(1-alpha)/alpha*t/100}
 ctx(c).putImageData(im,0,0);let z=await picResult(c,'Tepi.png');z.bind=el=>{let btn=document.createElement('button');btn.className='ctl';btn.textContent='Ganti latar pratinjau';c.style.background='black';btn.onclick=()=>c.style.background=c.style.background==='black'?'white':'black';el.append(btn,c)};return z})
D(21,[I(),tolerance()],async(f,t)=>{
 let a=await photoCanvas(f,1000),w=a.width,h=a.height,c=canvas(w*3,h*3),g=ctx(c),d=pixels(a).data
 for(let x=0;x<3;x++)for(let y=0;y<3;y++)g.drawImage(a,x*w,y*h)
 let clean=await blobOf(c),num=0;g.fillStyle='#ff2060'
 function edge(i,j){return delta(d,i*4,[...d.slice(j*4,j*4+4)])>t}
 for(let i=0;i<h;i++)if(edge(i*w,i*w+w-1)){num++;for(let j=0;j<3;j++){g.fillRect(w-1,j*h+i,3,1);g.fillRect(w*2-1,j*h+i,3,1)}}
 for(let i=0;i<w;i++)if(edge(i,w*(h-1)+i)){num++;for(let j=0;j<3;j++){g.fillRect(j*w+i,h-1,1,3);g.fillRect(j*w+i,h*2-1,1,3)}}
 let z=await picResult(c,'Pemeriksaan.png',num+' titik berbeda ditandai merah');z.files.push(file('Motif.png',clean));return z})
D(22,[I(),T('2–6 tinta HEX, pisah koma','#101010,#ffffff,#ff3030'),N('Batas jarak RGB',442,0,442)],async(f,s,t)=>{
 let colors=listOf(s);check(colors.length>=2&&colors.length<=6&&colors.every(k=>/^#[a-f\d]{6}$/i.test(k)),'Gunakan 2–6 kode #RRGGBB.')
 let c=await photoCanvas(f,2400),im=pixels(c),a=im.data,p=colors.map(rgb),index=new Uint8Array(a.length/4)
 for(let i=0;i<a.length;i+=4){let best=t*t,ix=-1;if(a[i+3]>=128)for(let j=0;j<p.length;j++){let v=p[j],d=(v[0]-a[i])**2+(v[1]-a[i+1])**2+(v[2]-a[i+2])**2;if(d<=best){best=d;ix=j}}
 if(ix<0)a[i+3]=0;else{index[i/4]=ix+1;a.set([...p[ix],255],i)}}
 ctx(c).putImageData(im,0,0);let entries=[]
 for(let j=0;j<p.length;j++){let mask=canvas(c.width,c.height),mi=pixels(mask);for(let i=0;i<index.length;i++)if(index[i]===j+1)mi.data[4*i+3]=255;ctx(mask).putImageData(mi,0,0);entries.push([j+1+'-'+colors[j].slice(1)+'.png',await blobOf(mask)])}
 let z=await picResult(c);z.files.push(await bundle(entries,'Tinta.zip'));return z})
D(23,[I('Awal'),I('Revisi'),tolerance()],async(f,g,t)=>{
 let c=await photoCanvas(f),d=await photoCanvas(g);check(c.width===d.width&&c.height===d.height,'Ukuran kedua gambar harus sama.')
 let a=pixels(c).data,im=pixels(d),v=im.data,n=0
 for(let i=0;i<v.length;i+=4)if(Math.max(...[0,1,2,3].map(j=>Math.abs(v[i+j]-a[i+j])))>t){v.set([255,20,80,255],i);n++}else v[i+3]*=.36
 ctx(d).putImageData(im,0,0);return picResult(d,'Perbedaan.png',round(400*n/v.length)+'% piksel berbeda')})
D(24,[I('Foto produk',true),color('Warna latar'),tolerance(),N('Sisi kanvas px',1000,100,2400)],async(fs,k,t,n)=>{
 check(fs.length<=40,'Maksimal 40 foto.');let cards=[],entries=[],bad=[]
 for(let [i,f] of fs.entries()){let a=await photoCanvas(f,2400),data=knock(a,rgb(k),t),w=a.width,l=w,r=0,u=a.height,d=0
 for(let j=0;j<w*a.height;j++)if(data[4*j+3]>20){l=Math.min(l,j%w);r=Math.max(r,j%w);u=Math.min(u,Math.floor(j/w));d=Math.max(d,Math.floor(j/w))}
 if(r<l||d<u){bad.push(f.name);continue}
 let c=canvas(n,n);paint(c,k);let sw=r-l+1,sh=d-u+1,ratio=n*.84/Math.max(sw,sh);ctx(c).drawImage(a,l,u,sw,sh,(n-sw*ratio)/2,(n-sh*ratio)/2,sw*ratio,sh*ratio);entries.push([i+1+'.png',await blobOf(c)]);if(i<4)cards.push([f.name,c])}
 return montage(cards,'Objek dipusatkan · dilewati '+(bad.join(', ')||'0'),[await bundle(entries)])})


// PDF
async function pdfDoc(f){const pdf=await lib('pdf');return f?pdf.PDFDocument.load(await f.arrayBuffer()):pdf.PDFDocument.create()}
async function pdfFile(doc,name='Dokumen.pdf'){return file(name,b(await doc.save(),'application/pdf'))}
async function readPdf(f){
 await import('./ai/ocr-compat.mjs');const pdfjs=await import('./pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc=new URL('ai/ocr-pdf-worker.mjs',document.baseURI).href
 const doc=await pdfjs.getDocument({data:await f.arrayBuffer(),isEvalSupported:false,useSystemFonts:true,disableFontFace:false}).promise
 check(doc.numPages<=120,'Gunakan PDF maksimal 120 halaman.');return doc
}
async function renderPage(page,max){
 let v=page.getViewport({scale:1}),view=page.getViewport({scale:max/Math.max(v.width,v.height)}),c=canvas(view.width,view.height)
 await page.render({canvasContext:ctx(c),viewport:view}).promise;page.cleanup();return c
}
async function pageText(f){
 let doc=await readPdf(f),arr=[]
 try{for(let i=1;i<=doc.numPages;i++){let pg=await doc.getPage(i);arr.push((await pg.getTextContent()).items.map(x=>x.str).join(' ').replace(/\s+/g,' ').trim());pg.cleanup()}}finally{await doc.destroy()}return arr
}
const mm=v=>v*72/25.4
async function pdfImages(fs,fmt,margin,orient){
 let doc=await pdfDoc(),warnings=[];check(fs.length<=40)
 for(let [i,f]of fs.entries()){
 let c=await photoCanvas(f,3200),pic=await doc.embedPng(await (await blobOf(c)).arrayBuffer()),w=mm(fmt==='A4'?210:148),h=mm(fmt==='A4'?297:210)
 if(orient==='Lanskap'||orient==='Otomatis tiap foto'&&c.width>c.height)[w,h]=[h,w]
 let scale=Math.min((w-2*mm(margin))/pic.width,(h-2*mm(margin))/pic.height)
 if(72/scale<150)warnings.push(i+1)
 doc.addPage([w,h]).drawImage(pic,{width:pic.width*scale,height:pic.height*scale,x:(w-pic.width*scale)/2,y:(h-pic.height*scale)/2})}
 return out(warnings.length?'Di bawah 150 PPI pada halaman '+warnings.join(', '):'Semua halaman minimal 150 PPI.',[await pdfFile(doc)])}
D(3,[P(),S('Mode','Ambil rentang','ZIP per halaman'),T('Halaman · contoh 1,3-5','1')],async(f,m,s)=>{
 let src=await pdfDoc(f),n=src.getPageCount();check(n<=400,'Maksimal 400 halaman.');let entries=[]
 for(let ids of m==='Ambil rentang'?[pages(s,n)]:range(n).map(i=>[i])){let d=await pdfDoc();(await d.copyPages(src,ids)).forEach(p=>d.addPage(p));entries.push(await pdfFile(d,'Halaman-'+(ids[0]+1)+'.pdf'))}
 return out(entries.length+' PDF',[m==='Ambil rentang'?entries[0]:await bundle(entries)])})
D(4,[P()],async f=>{
 let doc=await readPdf(f),src=await pdfDoc(f),views=[]
 for(let j=1;j<=doc.numPages;j++)views.push(await renderPage(await doc.getPage(j),190))
 await doc.destroy()
 let arr=views.map((_,i)=>({i,r:0}))
 return out('Atur urutan lalu buat PDF.',[],'<div class="previews"></div><button class="action" type="button">Buat PDF</button>',(el,put,fail,u,links)=>{
 const area=el.querySelector('.previews')
 function redraw(){area.innerHTML='';links.innerHTML=''
 arr.forEach(({i,r},j)=>{let div=document.createElement('div'),v=views[i],c=canvas(r%180?v.height:v.width,r%180?v.width:v.height),g=ctx(c);g.translate(c.width/2,c.height/2);g.rotate(r*Math.PI/180);g.drawImage(v,-v.width/2,-v.height/2);div.textContent='Asal '+(i+1);div.append(c)
 for(let text of ['Kiri','Kanan','Putar','Salin','Hapus']){let btn=document.createElement('button');btn.textContent=text;btn.onclick=()=>{if(text==='Kiri'&&j)arr.splice(j-1,0,arr.splice(j,1)[0]);if(text==='Kanan'&&j<arr.length-1)arr.splice(j+1,0,arr.splice(j,1)[0]);if(text==='Putar')arr[j].r=(r+90)%360;if(text==='Salin')arr.splice(j,0,{i,r});if(text==='Hapus'&&arr.length>1)arr.splice(j,1);redraw()};div.append(btn)}
 area.append(div)})}redraw()
 el.lastChild.onclick=async()=>{try{const d=await pdfDoc();for(let {i,r}of arr){let [p]=await d.copyPages(src,[i]);p.setRotation(pdf.degrees((p.getRotation().angle+r)%360));d.addPage(p)}links.replaceChildren();put(await pdfFile(d))}catch(e){fail(e)}}
 })},'Tampilkan halaman')
D(5,[I('Pilih foto',true),S('Kertas','A4','A5'),N('Margin mm',12,0,50),S('Orientasi','Otomatis tiap foto','Potret','Lanskap')],pdfImages)
D(6,[P(),T('Pemilik','MintTuck'),T('Untuk','Salinan internal'),N('Nomor awal',1)],async(f,n,t,v)=>{
 let d=await pdfDoc(f);for(let [i,p]of d.getPages().entries())p.drawText(n+' | '+t+' | '+(i+v),{x:16,y:16,size:10,maxWidth:p.getWidth()-30,opacity:.75})
 return out('Periksa posisi cap di bagian bawah.',[await pdfFile(d)])})
D(7,[F('Berkas lamaran','',true),A('Urutan nama file,format,batas KB','CV.pdf,pdf,500\nFoto.jpg,jpg,200')],async(fs,s)=>{
 let entries=[],r=rowData(s,3).map(([name,ext,n],i)=>{let f=fs.find(x=>x.name===name),e=!f?'Belum ada':!name.toLowerCase().endsWith('.'+ext.toLowerCase())?'Format berbeda':f.size>1024*num(n)?'Terlalu besar':'OK';if(e==='OK')entries.push([name,f]);return[i+1,name,e]})
 let z=report(['Urutan','Nama','Status'],r);if(entries.length===r.length)z.files.push(await bundle([...entries,['Urutan.csv',csvText(r)]],'Lamaran.zip'));return z})
D(8,[P(),C('ID,nama tanpa judul','K001,Ana\nK002,Budi')],async(f,s)=>{
 let texts=await pageText(f),src=await pdfDoc(f),ids=rowData(s,2,2000),groups=new Map,rows=[]
 for(let [j,t]of texts.entries()){let words=new Set(t.split(/[^\p{L}\d_-]/u)),hits=ids.filter(([k])=>k&&words.has(k));if(hits.length!==1){rows.push([j+1,'','Ditahan · '+hits.length+' ID']);continue}
 let [id,name]=hits[0],key=safeName(id+'-'+name);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(j);rows.push([j+1,id,'Periksa sebelum kirim'])}
 let files=[];for(let [k,indexes]of groups){let d=await pdfDoc();(await d.copyPages(src,indexes)).forEach(p=>d.addPage(p));files.push(await pdfFile(d,k+'.pdf'))}
 let z=report(['Halaman','ID','Status'],rows);if(files.length)z.files.push(await bundle(files,'Slip.zip'));return z})
D(9,[P(),N('Target KB',500,10,100000),S('Jika masih terlalu besar','Izinkan rasterisasi','Pertahankan teks')],async(f,t,m)=>{
 let target=t*1024;if(f.size<=target)return out('Sudah memenuhi target.',[file(f.name,f)])
 let src=await pdfDoc(f),best=await pdfFile(src),label='Struktur PDF asli'
 if(best[1].size>f.size)best=file(f.name,f)
 if(best[1].size>target&&m==='Izinkan rasterisasi'){
 let doc=await readPdf(f);check(doc.numPages<=35,'Rasterisasi maksimal 35 halaman.')
 try{for(let side of [1800,1250,850,550]){
 let d=await pdfDoc()
 for(let i=1;i<=doc.numPages;i++){let p=await doc.getPage(i),v=p.getViewport({scale:1}),c=await renderPage(p,side),img=await d.embedJpg(await (await blobOf(c,'image/jpeg',.76)).arrayBuffer());d.addPage([v.width,v.height]).drawImage(img,{x:0,y:0,width:v.width,height:v.height})}
 let outFile=await pdfFile(d,'Ringkas.pdf');if(outFile[1].size<best[1].size){label='Raster '+side+' px · teks tidak bisa dicari, periksa ketajaman dan tanda tangan.';best=outFile}if(best[1].size<=target)break}}finally{await doc.destroy()}}
 return out((best[1].size<=target?'Target tercapai. ':'Belum mencapai target. ')+label,[best])})
D(10,[C('Biaya,nominal,nama foto','Parkir,5000,bukti.jpg'),I('Bukti foto',true)],async(s,fs)=>{
 let r=rowData(s,3,30),d=await pdfDoc(),page=d.addPage(),rows=[]
 page.drawText('Lampiran pengeluaran',{x:32,y:800,size:18})
 for(let [i,[k,v,n]]of r.entries()){
 let f=fs.find(f=>f.name===n),label=f?'Hal. '+(d.getPageCount()+1):'Belum ada bukti';page.drawText((i+1)+'. '+k.slice(0,30)+'  '+rp(num(v))+'  '+label,{x:32,y:760-i*23,size:11});rows.push([k,v,n,label])
 if(f){let c=await photoCanvas(f,1600),img=await d.embedPng(await (await blobOf(c)).arrayBuffer()),a=d.addPage(),z=Math.min(520/img.width,715/img.height);a.drawText(label+' | '+k,{x:32,y:790,size:14});a.drawImage(img,{x:32,y:50,width:img.width*z,height:img.height*z})}}
 let res=report(['Biaya','Nilai','Bukti','Status'],rows);res.files.push(await pdfFile(d));return res})
D(11,[P()],async f=>{
 let doc=await readPdf(f),rows=[],first
 for(let j=1;j<=doc.numPages;j++){let page=await doc.getPage(j),v=page.getViewport({scale:1}),c=await renderPage(page,160),a=pixels(c).data,n=0
 for(let i=0;i<a.length;i+=4)if(a[i]+a[i+1]+a[i+2]<720)n++
 first??=v;let flags=[n<.004*c.width*c.height?'Nyaris kosong':'',(v.width>v.height)!==(first.width>first.height)?'Orientasi':'',Math.abs(v.width*v.height/first.width/first.height-1)>.03?'Ukuran':''].filter(Boolean)
 rows.push([j,round(v.width/mm(1)),round(v.height/mm(1)),flags.join(', ')||'OK'])}
 await doc.destroy();return report(['Halaman','Lebar mm','Tinggi mm','Tinjau'],rows,'Acuan halaman pertama. Gunakan Atur halaman untuk perubahan.')})
D(12,[P('Awal'),P('Revisi')],async(f,g)=>{
 let a=await pageText(f),b=await pageText(g),used=new Set,rows=[];check(a.some(Boolean)&&b.some(Boolean),'Diperlukan PDF dengan teks.')
 const parts=s=>s.split(/(?<=[.!?])\s+/)
 b.forEach((v,i)=>{let j=a.findIndex((x,k)=>!used.has(k)&&x.slice(0,45)===v.slice(0,45));if(j<0&&!used.has(i)&&a[i]!==undefined)j=i
 if(j>=0)used.add(j)
 let x=parts(a[j]||''),y=parts(v);for(let k of x)if(k&&!y.includes(k))rows.push([j+1,i+1,'Dihapus',k]);for(let k of y)if(k&&!x.includes(k))rows.push([j+1||'',i+1,'Ditambah',k])})
 a.forEach((x,i)=>{if(!used.has(i))rows.push([i+1,'','Halaman dihapus',x])})
 return report(['Awal','Baru','Perubahan','Kalimat'],rows)})

const bars128=[1740,1644,1638,1176,1164,1100,1224,1220,1124,1608,1604,1572,1436,1244,1230,1484,1260,1254,1650,1628,1614,1764,1652,1902,1868,1836,1830,1892,1844,1842,1752,1734,1590,1304,1112,1094,1416,1128,1122,1672,1576,1570,1464,1422,1134,1496,1478,1142,1910,1678,1582,1768,1762,1774,1880,1862,1814,1896,1890,1818,1914,1602,1930,1328,1292,1200,1158,1068,1062,1424,1412,1232,1218,1076,1074,1554,1616,1978,1556,1146,1340,1212,1182,1508,1268,1266,1956,1940,1938,1758,1782,1974,1400,1310,1118,1512,1506,1960,1954,1502,1518,1886,1966,1668,1680,1692,1594]

// Produksi
D(25,[N('Lebar piksel',2480,1),N('Tinggi piksel',3508,1),N('Lebar cetak cm',21,0.1),N('Tinggi cm',29.7,0.1),N('Target PPI',300,1)],(w,h,x,y,d)=>'PPI efektif '+round(Math.min(w/x,h/y)*2.54)+' · Maksimum '+round(w*2.54/d)+' × '+round(h*2.54/d)+' cm pada '+d+' PPI')
const sizePaper=()=>S('Kertas mm','210×297','148×210','100×150')
D(26,[I(),S('Ukuran cm','3×4','2×3','4×6'),sizePaper(),N('Jumlah',6,1,100)],async(f,k,s,n)=>{
 const [w,h]=k.split('×').map(x=>mm(+x*10)),[pw,ph]=s.split('×').map(x=>mm(x)),cols=Math.floor((pw-mm(8))/(w+mm(2))),rows=Math.floor((ph-mm(20))/(h+mm(2))),per=cols*rows
 check(per>0);let c=await photoCanvas(f,2000),scale=Math.max(w/c.width,h/c.height),a=canvas(w/scale,h/scale)
 ctx(a).drawImage(c,(a.width-c.width)/2,(a.height-c.height)/2)
 let doc=await pdfDoc(),im=await doc.embedPng(await (await blobOf(a)).arrayBuffer()),pg
 for(let i of range(n)){if(i%per===0){pg=doc.addPage([pw,ph]);pg.drawLine({start:{x:18,y:20},end:{x:18+mm(50),y:20},thickness:1});pg.drawText('50 mm',{x:18,y:24,size:9})}
 pg.drawImage(im,{x:mm(5)+i%cols*(w+mm(2)),y:ph-mm(5)-Math.floor((i%per)/cols)*(h+mm(2))-h,width:w,height:h})}
 return out('Potong tengah · cetak 100%, ukur garis 50 mm.',[await pdfFile(doc)])})
const labelSize=()=>[N('Lebar mm',90,10,190),N('Tinggi mm',32,12,270),N('Jarak mm',3,0,20)]
async function labels(items,w,h,g,y1=0,y2=0){
 let doc=await pdfDoc(),cols=Math.floor((190+g)/(w+g)),rows=Math.floor((277+g)/(h+g)),per=cols*rows,pg;check(items.length&&items.length<1500&&per>0)
 for(let [i,t] of items.entries()){if(i%per===0)pg=doc.addPage()
 let j=Math.floor(i%per/cols),x=mm(10+i%cols*(w+g)),y=mm(287-h-j*(h+g)+y1+(y2-y1)*j/Math.max(1,rows-1))
 pg.drawRectangle({x,y,width:mm(w),height:mm(h),borderWidth:.4,borderColor:pdf.rgb(.6,.6,.6)})
 let str=t.replaceAll('|','\n');let fontSize=Math.min(11,mm(h-4)/(str.split('\n').length*1.35),mm(w-5)/Math.max(...str.split('\n').map(v=>v.length))/.63)
 pg.drawText(str,{x:x+mm(2),y:y+mm(h-2)-fontSize,size:fontSize,lineHeight:fontSize*1.2,maxWidth:mm(w-3)})}
 return out(cols+' kolom × '+rows+' baris · A4, cetak 100%.',[await pdfFile(doc)])}
D(27,[A('Satu alamat per baris · | untuk pindah baris','Ana | Jl. Merdeka 8 | Surabaya\nRia | Jl. Melati 23 | Sidoarjo'),...labelSize(),N('Salinan per alamat',1,1,50)],(s,w,h,g,n)=>labels(lines(s).flatMap(t=>range(n).map(()=>t)),w,h,g))
D(28,[T('Teks atau URL','https://example.com'),N('Piksel per modul',10,2,24),N('Ruang kosong (modul)',4,4,16)],async(t,size,pad)=>{
 check(Number.isInteger(size)&&Number.isInteger(pad)&&t.trim()&&new TextEncoder().encode(t).length<=450,'Isi maksimal 450 byte dan ukuran bulat.')
 let QR=await lib('QRcode'),qr=new QR(-1,0);qr.addData(String.fromCharCode(...new TextEncoder().encode(t)));qr.make()
 let n=qr.getModuleCount(),w=(n+2*pad)*size,c=canvas(w,w);paint(c,'white');let g=ctx(c);g.fillStyle='black'
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(qr.isDark(i,j))g.fillRect((j+pad)*size,(i+pad)*size,size,size)
 return picResult(c,'QR.png','Uji pindai sebelum mencetak')})
D(29,[T('Kode ASCII','MT-007'),T('Produk','Kaos'),N('Harga',75000)],async(s,k,v)=>{
 check(/^[ -~]{1,60}$/.test(s),'Gunakan 1–60 karakter ASCII.')
 let nums=Array.from(s,x=>x.charCodeAt(0)-32),checkDigit=(104+sum(nums.map((x,i)=>x*(i+1))))%103
 let bits=[104,...nums,checkDigit,106].map(x=>bars128[x].toString(2).padStart(11,'0')).join('')+'11',c=canvas(bits.length*4+96,320);paint(c,'white');let g=ctx(c);g.fillStyle='#000';g.font='24px Arial';g.textAlign='center';g.fillText(k+' · '+rp(v),c.width/2,34,c.width-40)
 
 Array.from(bits).forEach((bit,i)=>{if(bit==='1')g.fillRect(48+i*4,58,4,200)})
 g.fillText(s,c.width/2,295);return picResult(c,'Barcode.png','Code 128 B')})
D(30,[N('Bahan total Rp',450000),pct('Tambahan bahan terbuang',8),N('Jam produksi',5),N('Tarif per jam',35000),qty()],(v,p,h,t,n)=>{let total=v*(1+p/100)+h*t;return 'Sisa bahan '+rp(v*p/100)+' · Total '+rp(total)+' · Per unit '+rp(total/n)})
D(31,[N('Lebar bahan mm',330,1),N('Tinggi bahan mm',480,1),N('Lebar stiker mm',60,1),N('Tinggi stiker mm',40,1),N('Jarak mm',2)],(w,h,a,b,g)=>{
 const fit=(s,x)=>Math.floor((s+g)/(x+g));let rows=[]
 for(let [W,H] of [[w,h],[h,w]])for(let i of range(fit(H,b)+1)){
 let j=fit(H-i*(b+g),a),n=i*fit(W,a)+j*fit(W,b);rows.push([W+' × '+H,i,j,n,round((1-n*a*b/(w*h))*100)])}
 return report(['Lembar','Baris biasa','Rotasi','Unit','Sisa %'],rows.sort((a,b)=>b[3]-a[3]).slice(0,10),'Perbandingan susunan baris terbaik yang diuji.')})
D(33,[I(),N('Lebar poster mm',500,20,1800),N('Tumpang tindih mm',8,1,30)],async(f,w,g)=>{
 let a=await photoCanvas(f),h=w*a.height/a.width,cols=Math.max(1,Math.ceil((w-g)/(190-g))),rows=Math.max(1,Math.ceil((h-g)/(277-g)))
 check(rows*cols<=50,'Batasi hingga 50 lembar.');let doc=await pdfDoc()
 for(let i of range(rows))for(let j of range(cols)){
 let pg=doc.addPage(),z=a.width/w,scale=Math.min(z,7),c=canvas(190*scale,277*scale)
 ctx(c).drawImage(a,j*(190-g)*z,i*(277-g)*z,190*z,277*z,0,0,c.width,c.height)
 let im=await doc.embedPng(await (await blobOf(c)).arrayBuffer())
 pg.drawImage(im,{x:mm(10),y:mm(10),width:mm(190),height:mm(277)})
 pg.drawText('Baris '+(i+1)+' / Kolom '+(j+1),{x:30,y:12,size:10})
 for(let x of [10,10+g,200-g,200])pg.drawLine({start:{x:mm(x),y:mm(287)},end:{x:mm(x),y:mm(290)}})
 for(let y of [10,10+g,287-g,287])pg.drawLine({start:{x:mm(6),y:mm(y)},end:{x:mm(10),y:mm(y)}})}
 return out(cols+' × '+rows+' lembar A4',[await pdfFile(doc)])})
D(34,[P()],async f=>{
 let d=await pdfDoc(),src=await pdfDoc(f),n=Math.ceil(src.getPageCount()/4)*4
 for(let i of range(n/4))for(let pair of [[n-1-i*2,i*2],[i*2+1,n-2-i*2]]){
 let p=d.addPage([842,595]);for(let [j,k]of pair.entries())if(k<src.getPageCount()){
 let pg=src.getPage(k);if(!pg.node.Contents())continue
 let im=await d.embedPage(pg),z=Math.min(421/im.width,595/im.height);p.drawPage(im,{x:j*421+(421-im.width*z)/2,y:(595-im.height*z)/2,width:im.width*z,height:im.height*z})}}
 return out('A4 lanskap · uji cetak bolak-balik sisi pendek.',[await pdfFile(d)])})
D(35,[...labelSize(),N('Baris awal turun mm',0,-8,8),N('Baris akhir turun mm',0,-8,8),A('Isi label · kosongkan untuk pola uji','')],(w,h,g,a,b,s)=>labels(s?lines(s):range(Math.floor((190+g)/(w+g))*Math.floor((277+g)/(h+g))).map(i=>'Uji '+(i+1)),w,h,g,a,b))
D(36,[I('Logo gelap pada latar terang'),N('Lebar cetak mm',100,1),N('Batas mm',.4,.01,10),N('Ambang gelap',145,1,255)],async(f,w,t,d)=>{
 let c=await photoCanvas(f,2200),im=pixels(c),a=im.data,v=c.width,h=c.height,bits=new Uint8Array(v*h),limit=t*v/w,n=0
 for(let i=0;i<bits.length;i++)bits[i]=a[4*i+3]>128&&(a[4*i]+a[4*i+1]+a[4*i+2])/3<d?1:0
 function scan(rows,cols,jump,step){for(let y=0;y<rows;y++){let len=0;for(let x=0;x<=cols;x++){let i=y*jump+x*step;if(x<cols&&bits[i])len++;else{if(len<limit)for(let j=1;j<=len;j++){let k=i-j*step;if(bits[k]===1){bits[k]=2;a.set([255,0,48,255],k*4);n++}}len=0}}}}
 scan(h,v,v,1);scan(v,h,1,v);ctx(c).putImageData(im,0,0);return picResult(c,'Detail.png',n+' piksel pada garis tipis horizontal atau vertikal. Periksa manual.')})


// Berkas dan privasi
const files=()=>F('Pilih berkas','',true),ext=n=>n.includes('.')?n.slice(n.lastIndexOf('.')):'',stem=n=>n.substring(0,n.length-ext(n).length)
D(97,[files(),T('Pola · {awal} {tgl} {no} {nama}','{awal}-{tgl}-{no}'),T('Awalan','MT'),N('Nomor awal',1)],async(fs,pattern,p,n)=>{
 let keys=fs.map((f,i)=>safeName(pattern.replaceAll('{awal}',p).replaceAll('{tgl}',new Date(f.lastModified).toISOString().slice(0,10)).replaceAll('{no}',String(i+n).padStart(3,'0')).replaceAll('{nama}',stem(f.name)))+ext(f.name))
 check(uniq(keys.map(k=>k.toLowerCase())).length===keys.length,'Nama baru bentrok. Tambahkan {no}.')
 return out('Periksa sebelum mengunduh.',[await bundle(fs.map((f,i)=>[keys[i],f]))],table(['Asal','Baru'],fs.map((f,i)=>[f.name,keys[i]])))})
const folder=[F('Pilih file','',true,true),{...F('Atau pilih folder','',true,true),folder:true}]
D(98,folder,async(a,b)=>{let fs=a.concat(b);check(fs.length,'Pilih file atau folder.');let size=sum(fs.map(f=>f.size));return out(fs.length+' file · '+round(size/1048576)+' MB sebelum dikemas',[await bundle(fs.map(f=>[f.webkitRelativePath||f.name,f]))])},'Buat ZIP')
D(99,[F('Arsip ZIP','.zip')],async f=>{
 let [,r]=await archive(f)
 return out(r.length+' file · centang yang ingin diekstrak.',[],r.map((o,i)=>'<label><input type="checkbox" value="'+i+'">'+esc(o.name)+' · '+Math.ceil(o._data.uncompressedSize/1024)+' KB</label>').join('')+'<button class="ctl">Ekstrak pilihan</button>',(el,put,fail,url,links)=>{
 el.lastChild.onclick=async()=>{try{links.replaceChildren();let sel=Array.from(el.querySelectorAll('input:checked'),e=>r[e.value]);check(sel.length&&sel.length<=100,'Pilih 1–100 berkas.')
 for(let o of sel){let data=await o.async('uint8array');check(data.length===o._data.uncompressedSize,'Ukuran file tidak cocok.');put(file(safeName(o.name.split('/').pop()),b(data,'application/octet-stream')))}}catch(e){fail(e)}}})},'Baca arsip')
D(100,folder,(a,b)=>{let fs=a.concat(b);check(fs.length,'Pilih berkas.');return report(['Nama','Jalur','Ekstensi','Byte','Modifikasi UTC'],fs.map(f=>[f.name,f.webkitRelativePath,ext(f.name),f.size,new Date(f.lastModified).toISOString()]))})
D(101,[I()],async f=>{
 let c=await photoCanvas(f),res=await picResult(c,'Tanpa-metadata.png'),bytes=new Uint8Array(await res.files[0][1].arrayBuffer()),dv=new DataView(bytes.buffer),chunks=[]
 for(let i=8;i+8<bytes.length;i+=dv.getUint32(i)+12)chunks.push(String.fromCharCode(...bytes.slice(i+4,i+8)))
 res.text+=' · '+(chunks.some(x=>['eXIf','tEXt','zTXt','iTXt'].includes(x))?'Periksa metadata tambahan':'Tidak ada blok EXIF atau teks PNG pada hasil.')+' Teks terlihat pada gambar tetap ada.';return res})
for(let id of [102,108])D(id,[I(id===102?'Tangkapan layar':'Foto dengan tata letak sama',true),color('Warna sensor','#111111')],async(fs,col)=>{
 check(id===108||fs.length===1,'Pilih satu gambar.');check(fs.length<=40,'Maksimal 40 gambar.')
 let orig=await photoCanvas(fs[0]),c=canvas(orig.width,orig.height),regions=[]
 return out('Seret di gambar untuk menutup bagian sensitif. Periksa seluruh hasil sebelum dibagikan.',[],'<div></div><button class="ctl">Urungkan</button><button class="ctl">Buat pratinjau</button><div class="previews"></div>',(el,put,fail,u,links)=>{
 let holder=el.querySelector('div:empty'),[undo,done]=el.querySelectorAll('button'),start=null,preview=el.querySelector('.previews');holder.append(c)
 function stamp(a,rects){let g=ctx(a);g.fillStyle=col;rects.forEach(r=>g.fillRect(...r))}
 function draw(temp){ctx(c).clearRect(0,0,c.width,c.height);ctx(c).drawImage(orig,0,0);stamp(c,temp?[...regions,temp]:regions);links.replaceChildren();preview.replaceChildren()}
 const pos=e=>{let r=c.getBoundingClientRect();return[Math.floor((e.clientX-r.left)*c.width/r.width),Math.floor((e.clientY-r.top)*c.height/r.height)]}
 const rect=e=>{let [x,y]=pos(e);return [...start,x-start[0],y-start[1]]}
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);start=pos(e)};c.onpointermove=e=>{if(start)draw(rect(e))};c.onpointerup=e=>{if(!start)return;let r=rect(e);if(r[2]&&r[3])regions.push(r);start=null;draw()};c.onpointercancel=()=>{start=null;draw()};undo.onclick=()=>{regions.pop();draw()};draw()
 done.onclick=async()=>{try{
 check(regions.length,'Seret area terlebih dahulu.');draw();const chosen=regions.slice()
 for(let [i,f]of fs.entries()){
 let a=await photoCanvas(f),card=document.createElement('div');card.textContent=f.name;preview.append(card)
 if(a.width!==c.width||a.height!==c.height){card.append(' · dimensi berbeda, ditahan');continue}
 stamp(a,chosen);let data=await blobOf(a),thumb=canvas(170,170*a.height/a.width);ctx(thumb).drawImage(a,0,0,thumb.width,thumb.height);card.append(thumb)
 let btn=document.createElement('button');btn.textContent='Setujui hasil';btn.onclick=()=>{put(file('Sensor-'+(i+1)+'.png',data));btn.disabled=true;btn.textContent='Siap diunduh'};card.append(btn)}
 }catch(e){fail(e)}}
 })},'Buka editor')
D(103,[files(),A('ID satu per baris','A01\nA02'),T('Jenis · nama file ID_jenis.ext','foto,cv')],(fs,s,k)=>{
 let expected=lines(s).flatMap(id=>listOf(k).map(t=>id+'_'+t)),r=expected.map(x=>{let n=fs.filter(f=>stem(f.name)===x).length;return [x,n,n===0?'Hilang':n>1?'Ganda':'Ada']})
 return report(['Nama','Jumlah','Status'],r.concat(fs.filter(f=>!expected.includes(stem(f.name))).map(f=>[f.name,1,'Format / ID lain'])))})
D(104,[I('Bandingkan foto',true),N('Toleransi dari 64 bit',6,0,64)],async(fs,t)=>{
 check(fs.length>1&&fs.length<=250,'Pilih 2–250 foto.');let signatures=[],res=[]
 for(let [i,f]of fs.entries()){
 let a=await photoCanvas(f,256),c=canvas(9,8);ctx(c).drawImage(a,0,0,9,8);let d=pixels(c).data,l=k=>d[k*4]+d[k*4+1]+d[k*4+2],sig=range(64).map(j=>{let k=j+Math.floor(j/8);return l(k)>l(k+1)})
 signatures.forEach((s,k)=>{let v=s.reduce((n,x,j)=>n+Number(x!==sig[j]),0);if(v<=t)res.push([fs[k].name,f.name,v])});signatures.push(sig)}
 return report(['Foto 1','Foto 2','Beda bit'],res,'Tinjau kemiripan secara manual. Tidak ada penghapusan.')})
D(105,[files(),C('Kode,klien · kode di awal nama sebelum - atau _','A01,Nara\nA02,Arka')],async(fs,s)=>{
 let m=new Map(rowData(s,2)),entries=fs.map(f=>[safeName(m.get(stem(f.name).split(/[-_]/)[0])||'Periksa')+'/'+safeName(f.name),f]);return out('Periksa hasil pengelompokan.',[await bundle(entries)],table(['Jalur'],entries.map(r=>[r[0]])))})
D(106,[A('Teks','Nara membayar Rudi. Nara sudah konfirmasi.'),A('Nama / nomor satu per baris','Nara\nRudi')],(s,t)=>{
 let keys=uniq(lines(t).map(x=>x.toLowerCase())).sort((a,b)=>b.length-a.length);check(keys.length&&keys.length<=1000)
 let re=new RegExp(keys.map(k=>k.replace(/[.*+?^$()|[\]\\]/g,'\\$&')).join('|'),'giu')
 return plain(s.replace(re,v=>'[Alias '+(keys.indexOf(v.toLowerCase())+1)+']'),'Samaran.txt')})
D(107,[files()],fs=>{
 let norm=s=>s.normalize('NFKC').toLowerCase().replace(/[. ]+$/,'').replace(/[аоесрх]/g,x=>'aoecpx'['аоесрх'.indexOf(x)])
 return report(['File','Temuan'],fs.map(({name:n})=>[n,[fs.filter(f=>norm(f.name)===norm(n)).length>1?'Bentrok':'',/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)|[<>:"/\\|?*]|[. ]$/i.test(n)?'Terlarang':'',norm(n)!==n.toLowerCase()?'Normalisasi berubah':''].filter(Boolean).join(', ')||'OK']))})


// Audio, subtitle, dan video
const sound=()=>F('Audio lokal','audio/*'),video=()=>F('Video lokal','video/*')
async function decode(fs){
 let ac=new AudioContext({sampleRate:44100}),clips=[],frames=0
 try{for(let f of fs){check(f.size<30000000,'Maksimal 30 MB per klip.');let audio=await ac.decodeAudioData(await f.arrayBuffer());frames+=audio.length;check(frames<44100*300,'Batasi total hingga 5 menit.');clips.push(audio)}}finally{await ac.close()}return clips
}
function wav(channels,rate){
 const count=channels.length,len=channels[0].length*count*2,buf=new ArrayBuffer(44+len),v=new DataView(buf)
 function str(at,t){[...t].forEach((x,i)=>v.setUint8(at+i,x.charCodeAt(0)))}
 function u32(i,n){v.setUint32(i,n,true)}function u16(i,n){v.setUint16(i,n,true)}
 str(0,'RIFF');u32(4,36+len);str(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,count);u32(24,rate);u32(28,rate*count*2);u16(32,count*2);u16(34,16);str(36,'data');u32(40,len)
 let offset=44;for(let i=0;i<channels[0].length;i++)for(let ch of channels){v.setInt16(offset,Math.round(Math.min(1,Math.max(-1,ch[i]))*32767),true);offset+=2}
 return b(buf,'audio/wav')}
function waveform(a){
 let c=canvas(640,150),g=ctx(c);paint(c,'#171629');g.fillStyle='#c8fe50'
 for(let x=0;x<c.width;x++){let start=Math.floor(a.length*x/640),end=Math.ceil(a.length*(x+1)/640),peak=0;for(let i=start;i<end;i++)peak=Math.max(peak,Math.abs(a[i]));g.fillRect(x,75-peak*70,1,peak*140+1)}return c}
function audioResult(ch,rate,text){let data=wav(ch,rate);return out(text,[file('Audio.wav',data)],'<audio controls></audio>',(el,put,fail,url)=>{el.querySelector('audio').src=url(data);el.append(waveform(ch[0]))})}
D(109,[sound()],async f=>{
 let [a]=await decode([f]),dur=a.duration
 return out('Durasi '+round(dur)+' detik. Pilih batas pada slider.',[],'<audio controls></audio><div class="wave"></div><label>Awal<input type="range" min="0" max="'+dur+'" value="0" step=".01"></label><label>Akhir<input type="range" min="0" max="'+dur+'" value="'+dur+'" step=".01"></label><div class="note"></div><button class="ctl">Potong WAV</button>',(el,put,fail,url,links)=>{
 let player=el.querySelector('audio'),[x,y]=el.querySelectorAll('input'),c=waveform(a.getChannelData(0)),g=ctx(c),img=pixels(c);player.src=url(f);el.querySelector('.wave').append(c)
 function update(){links.replaceChildren();g.putImageData(img,0,0);g.fillStyle='#957aff88';g.fillRect(x.value/dur*640,0,(y.value-x.value)*640/dur,150);el.querySelector('.note').textContent=x.value+' – '+y.value+' detik';player.currentTime=+x.value}
 x.oninput=y.oninput=update;player.ontimeupdate=()=>{if(player.currentTime>=+y.value)player.pause()};update()
 el.lastChild.onclick=()=>{if(+y.value<=+x.value)return fail('Akhir harus sesudah awal.');links.replaceChildren();put(file('Potong.wav',wav(range(Math.min(2,a.numberOfChannels)).map(i=>a.getChannelData(i).slice(Math.floor(x.value*a.sampleRate),Math.ceil(y.value*a.sampleRate))),a.sampleRate)))}
 })},'Buka gelombang')
D(110,[F('Klip dalam urutan pilihan','audio/*',true),N('Jeda detik',.5,0,15)],async(fs,t)=>{
 check(fs.length>1&&fs.length<=12,'Pilih 2–12 klip.');let clips=await decode(fs),rate=clips[0].sampleRate,gap=Math.floor(t*rate),len=sum(clips.map(x=>x.length))+gap*(clips.length-1),ch=range(Math.min(2,Math.max(...clips.map(c=>c.numberOfChannels)))).map(()=>new Float32Array(len)),at=0
 for(let c of clips){ch.forEach((v,i)=>v.set(c.getChannelData(i%c.numberOfChannels),at));at+=c.length+gap}return audioResult(ch,rate,round(len/rate)+' detik · '+rate+' Hz')})
D(111,[sound(),N('Perubahan dB',3,-60,24)],async(f,n)=>{
 let [a]=await decode([f]),peak=0,ch=range(Math.min(2,a.numberOfChannels)).map(i=>a.getChannelData(i))
 for(let c of ch)for(let v of c)peak=Math.max(peak,Math.abs(v))
 let gain=Math.min(10**(n/20),.999/(peak||.001))
 return audioResult(ch.map(a=>a.map(v=>v*gain)),a.sampleRate,'Puncak '+round(peak*100)+'% → '+round(peak*gain*100)+'% · penguatan '+round(gain)+'×')})
D(115,[sound(),N('Ambang dBFS',-42,-100,0),N('Minimal detik',.6,.05,60)],async(f,t,n)=>{
 let [a]=await decode([f]),v=a.getChannelData(0),r=a.sampleRate,step=Math.floor(r*.02),start=null,rows=[]
 for(let i=0;i<v.length+step;i+=step){let power=0;for(let k=i;k<Math.min(i+step,v.length);k++)power+=v[k]**2
 if(i<v.length&&10*Math.log10(power/Math.min(step,v.length-i))<t)start??=i/r
 else if(start!==null){let end=Math.min(i/r,a.duration);if(end-start>=n)rows.push([round(start),round(end),round(end-start)]);start=null}}
 return report(['Mulai s','Akhir s','Durasi s'],rows,'Jeda pada kanal pertama. Cek sebelum memotong.')})
const subs=()=>C('Tempel SRT atau VTT','1\n00:00:01,000 --> 00:00:03,000\nSelamat datang.\n\n2\n00:00:02,800 --> 00:00:04,500\nMulai latihan.')
function readCues(s){
 const seconds=x=>x.replace(',','.').split(':').reduce((a,v)=>a*60+num(v),0)
 let cues=[]
 for(let block of s.replaceAll('\r','').trim().split(/\n\s*\n/)){let a=block.split('\n'),i=a.findIndex(x=>x.includes('-->'));if(i<0)continue
 let m=a[i].match(/([\d:.,]+)\s*-->\s*([\d:.,]+)/);check(m,'Waktu subtitle tidak terbaca.');let start=seconds(m[1]),end=seconds(m[2]);check(end>start,'Periksa durasi cue.');cues.push([start,end,a.slice(i+1).join('\n')])}
 check(cues.length,'Cue tidak ditemukan.');return cues
}
function subtitle(r,isVtt){
 let stamp=v=>{let x=Math.round(Math.max(0,v)*1000);return pad(Math.floor(x/36e5))+':'+pad(Math.floor(x/6e4)%60)+':'+pad(Math.floor(x/1e3)%60)+(isVtt?'.':',')+String(x%1000).padStart(3,'0')}
 let text=(isVtt?'WEBVTT\n\n':'')+r.map(([a,b,s],i)=>(i+1)+'\n'+stamp(a)+' --> '+stamp(b)+'\n'+s).join('\n\n')
 return out('Posisi, gaya khusus dan catatan tidak disertakan.\n'+text,[file(isVtt?'Hasil.vtt':'Hasil.srt',text)])}
D(112,[subs(),S('Format tujuan','WebVTT','SRT')],(s,m)=>subtitle(readCues(s),m==='WebVTT'))
D(116,[subs(),N('Awal lama (s)',1),N('Awal baru (s)',1.2),N('Akhir lama (s)',60),N('Akhir baru (s)',61)],(s,a,b,c,d)=>{
 check(c>a&&d>b,'Dua titik harus berurutan.');let adjust=x=>b+(x-a)*(d-b)/(c-a);return subtitle(readCues(s).map(([x,y,t])=>{check(adjust(y)>0,'Ada cue di luar awal video.');return [adjust(x),adjust(y),t]}),s.trim().startsWith('WEBVTT'))})
D(117,[subs(),N('Karakter per detik',17,1),N('Durasi minimal s',1)],(s,k,d)=>{
 let last=0;return report(['Cue','Durasi','Karakter/detik','Catatan'],readCues(s).map(([a,b,t],i)=>{let v=[...t.replace(/<[^>]+>/g,'')].length/(b-a),flags=[v>k?'Padat':'',a<last?'Tumpang tindih':'',b-a<d?'Singkat':''].filter(Boolean);last=Math.max(last,b);return[i+1,round(b-a),round(v),flags.join(', ')||'OK']}))})
async function capture(f,fn){
 let v=document.createElement('video'),url=URL.createObjectURL(f);v.muted=true;v.playsInline=true;v.preload='auto'
 function wait(event,exec){return new Promise((resolve,reject)=>{let id=setTimeout(()=>reject(Error('Waktu baca video habis.')),15000);v['on'+event]=()=>{clearTimeout(id);resolve()};v.onerror=()=>{clearTimeout(id);reject(Error('Format video tidak didukung.'))};exec()})}
 try{await wait('loadeddata',()=>v.src=url);check(Number.isFinite(v.duration),'Durasi tidak terbaca.')
 async function frame(time,max=4096){check(time>=0&&time<v.duration,'Durasi tersedia '+round(v.duration)+' detik.');if(Math.abs(time-v.currentTime)>.0001)await wait('seeked',()=>v.currentTime=time)
 let sc=Math.min(1,max/v.videoWidth,max/v.videoHeight),c=canvas(v.videoWidth*sc,v.videoHeight*sc);ctx(c).drawImage(v,0,0,c.width,c.height);return c}
 return await fn(v.duration,frame)}finally{v.removeAttribute('src');URL.revokeObjectURL(url)}}
D(113,[video(),N('Waktu detik',0)],(f,n)=>capture(f,async(d,frame)=>picResult(await frame(n),'Frame.png',round(d)+' s video')))
D(118,[video(),N('Interval detik',2,.1,600)],(f,n)=>capture(f,async(d,frame)=>{
 let r=[]
 for(let i=0;i<d&&r.length<40;i+=n){let c=await frame(i,180),a=pixels(c).data,sharp=0,y=0,sq=0,k=a.length/4
 for(let j=0;j<a.length;j+=4){let x=a[j+1];y+=x;sq+=x*x;if(j>=4)sharp+=Math.abs(a[j-3]-x)}
 r.push([i,sharp/k+Math.sqrt(Math.max(0,sq/k-(y/k)**2))])}
 let cards=[],fs=[];for(let [t]of r.sort((a,b)=>b[1]-a[1]).slice(0,4)){let c=await frame(t,1920);cards.push([round(t)+'s',c]);fs.push(file('Sampul-'+round(t)+'s.png',await blobOf(c)))}
 return montage(cards,'Pilihan dari '+r.length+' sampel (maksimal 40).',fs)}))
D(114,[essay(),N('Kecepatan px/detik',24,1,250),N('Ukuran huruf px',32,14,100),S('Mode','Biasa','Cermin')],(s,v,n,m)=>out('',[],'<div class="previewText" style="font-size:'+n+'px;transform:scaleX('+(m==='Biasa'?1:-1)+')">'+esc(s)+'<div style="height:330px"></div></div><button class="ctl">Mulai</button><button class="ctl">Ulang</button>',el=>{
 let box=el.firstChild,btn=el.children[1],timer,last,start
 const stop=()=>{clearInterval(timer);timer=null;btn.textContent='Mulai'}
 btn.onclick=()=>{if(timer)return stop();start=performance.now();last=box.scrollTop;btn.textContent='Jeda';timer=setInterval(()=>{box.scrollTop=last+(performance.now()-start)*v/1000;if(box.scrollTop+box.clientHeight>=box.scrollHeight-1)stop()},30)}
 el.lastChild.onclick=()=>{stop();box.scrollTop=0};return stop
}),'Buka layar baca')
D(119,[I('Desain'),T('Area aman · inset kiri,atas,kanan,bawah %','5,12,17,22'),T('Kotak teks · x,y,lebar,tinggi %','12,20,70,24')],async(f,a,b)=>{
 let c=await photoCanvas(f),g=ctx(c),w=c.width/100,h=c.height/100,vals=s=>listOf(s).map(num)
 let [l,t,r,d]=vals(a),[x,y,p,q]=vals(b);check(vals(a).length===4&&vals(b).length===4&&l+r<100&&t+d<100&&[...vals(a),...vals(b)].every(v=>v>=0))
 g.fillStyle='#ff103e66';g.beginPath();g.rect(0,0,c.width,c.height);g.rect(l*w,t*h,(100-l-r)*w,(100-t-d)*h);g.fill('evenodd');g.strokeStyle='#ccff35';g.lineWidth=3;g.strokeRect(x*w,y*h,p*w,q*h)
 return picResult(c,'Area-aman.png',x<l||y<t||x+p>100-r||y+q>100-d?'Teks bertabrakan dengan zona merah':'Teks dalam batas masukan')})
D(120,[I('Gambar panjang horizontal'),N('Jumlah panel',3,2,15),N('Toleransi pergeseran %',8,0,25),color('Padding')],async(f,n,r,k)=>{
 let a=await photoCanvas(f),d=pixels(a).data,w=a.width,h=a.height,size=w/n,cut=[0];check(size>2)
 for(let i=1;i<n;i++){let score=Infinity,pos
 for(let x=Math.max(1,Math.floor(size*i-size*r/100));x<=Math.ceil(size*i+size*r/100);x++){let v=Math.abs(size*i-x)*.01;for(let y=1;y<h;y+=2){let j=4*(y*w+x);v+=Math.abs(d[j+1]-d[j-3])+Math.abs(d[j+1]-d[j+1-4*w])}if(v<score){score=v;pos=x}}cut.push(pos)}
 cut.push(w);let width=Math.max(...range(n).map(i=>cut[i+1]-cut[i])),cards=[],entries=[]
 for(let i of range(n)){let c=canvas(width,h),len=cut[i+1]-cut[i];paint(c,k);ctx(c).drawImage(a,cut[i],0,len,h,Math.floor((width-len)/2),0,len,h);entries.push([pad(i+1)+'.png',await blobOf(c)]);cards.push(['Panel '+(i+1),c])}
 return montage(cards,'Tinjau batas visual sebelum mengunggah. Tidak ada pengenalan teks.',[await bundle(entries,'Carousel.zip')])})
return {has:id=>all.has(id),open}
})()

