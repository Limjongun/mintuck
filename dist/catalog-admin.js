const CatalogAdmin=(()=>{
 const columns=['subcategory_id','position','name','description','format','price','discount','license','tags','status','drive_url']
 function parse(text){
  text=text.replace(/^\uFEFF/,'')
  const sep=text.split(/\r?\n/)[0].includes(';')?';':','
  const data=[]
  let row=[],value='',quoted=false,after=false
  function endCell(){row.push(value.trim());value='';after=false}
  for(let i=0;i<text.length;i++){
   const c=text[i]
   if(quoted){
    if(c==='"'){if(text[i+1]==='"'){value+='"';i++}else{quoted=false;after=true}}
    else value+=c
   }else if(c===sep)endCell()
   else if(c==='\r'||c==='\n'){
    endCell();if(row.some(Boolean))data.push(row);row=[]
    if(c==='\r'&&text[i+1]==='\n')i++
   }else if(c==='"'&&!value&&!after)quoted=true
   else if(after||c==='"')throw Error('Tanda kutip tidak valid pada baris '+(data.length+1)+'.')
   else value+=c
  }
  if(quoted)throw Error('Ada tanda kutip yang belum ditutup.')
  endCell();if(row.some(Boolean))data.push(row)
  if(data.shift()?.join(',')!==columns.join(','))throw Error('Gunakan header dan urutan kolom pada template CSV.')
  if(!data.length||data.length>100)throw Error('Isi 1–100 baris produk.')
  return data.map((r,i)=>{
   if(r.length!==columns.length)throw Error('Jumlah kolom salah pada baris '+(i+2)+'.')
   const obj=Object.fromEntries(columns.map((k,j)=>[k,r[j]]))
   for(const k of ['subcategory_id','position','price','discount']){
    if(!/^\d+$/.test(obj[k]))throw Error('Baris '+(i+2)+' · '+k+' wajib berupa angka bulat.')
    obj[k]=Number(obj[k])
   }
   return obj
  })
 }
 function openImport(){
  edit.innerHTML=`<form class="importer"><div class="heading"><h2>Impor produk</h2><button type="button" id="dismiss" aria-label="Tutup">${ico('X')}</button></div>
   <p>Tambahkan hingga 100 produk per CSV. Gunakan harga rupiah tanpa pemisah dan diskon 0–100. Pilih draft, published atau archived. Gambar bisa ditambahkan setelah impor.</p>
   <button type="button" id="template">${ico('Download')}Unduh template CSV</button>
   <details><summary>Daftar ID subkategori</summary>${db.subcategories.map(s=>'<small>'+s.id+' · '+esc(byId('categories',s.category_id)?.name)+' / '+esc(s.name)+'</small>').join('')}</details>
   <label>CSV UTF-8<input type="file" id="csv" accept=".csv,text/csv"></label>
   <div id="importResult" role="status"></div><div class="buttons"><button disabled class="primary">Simpan produk</button></div></form>`
  const form=edit.querySelector('form'),out=$('#importResult'),save=form.querySelector('.primary'),input=$('#csv')
  let rows=[]
  $('#dismiss').onclick=()=>edit.close()
  $('#template').onclick=()=>{
   const a=document.createElement('a')
   const content=columns.join(',')+'\r\n'+db.subcategories[0].id+',9999,Contoh Produk,"Deskripsi, contoh",ZIP,10000,10,Personal,"contoh, cetak",draft,\r\n'
   a.href=URL.createObjectURL(new Blob(['\uFEFF'+content],{type:'text/csv;charset=utf-8'}));a.download='MintTuck-Template.csv';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),15000)
  }
  const issues=d=>{out.innerHTML=d.errors.map(x=>'<p>Baris '+x.line+' · '+esc(x.error)+'</p>').join('')+'<b>Belum ada yang disimpan.</b>'}
  input.onchange=async()=>{
   rows=[];save.disabled=true;out.textContent=''
   const file=input.files[0]
   if(!file)return
   input.disabled=true
   try{
    if(file.size>700000)throw Error('Ukuran maksimum 700 KB.')
    rows=parse(await file.text())
    const d=await api('admin/import','POST',{rows,preview:true})
    if(d.errors.length)return issues(d)
    out.innerHTML='<b>'+d.valid+' produk siap diimpor</b>'+d.preview.map(p=>'<small>'+esc(p.name)+' · '+money(p.price)+' · '+statusNames[p.status]+'</small>').join('')
    save.disabled=false
   }catch(e){out.textContent=e.message}finally{input.disabled=false}
  }
  form.onsubmit=async e=>{
   e.preventDefault()
   if(save.disabled||!rows.length)return
   save.disabled=input.disabled=true
   try{
    const d=await api('admin/import','POST',{rows,confirm:true})
    if(d.errors?.length)return issues(d)
    edit.close();notify(d.created+' produk ditambahkan.');await load()
   }catch(err){out.textContent=err.message}finally{input.disabled=false}
  }
  edit.showModal()
  edit.scrollTop=0
 }
 async function jpeg(file){
  if(file.size>15000000||!['image/jpeg','image/webp','image/png'].includes(file.type))throw Error('Gunakan JPG, PNG atau WebP hingga 15 MB.')
  const img=await createImageBitmap(file)
  try{
   const cv=document.createElement('canvas')
   for(const limit of [1000,800,600]){
    const f=Math.min(1,limit/Math.max(img.width,img.height))
    cv.width=Math.max(1,Math.round(img.width*f));cv.height=Math.max(1,Math.round(img.height*f))
    const ctx=cv.getContext('2d')
    ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(img,0,0,cv.width,cv.height)
    const result=cv.toDataURL('image/jpeg',0.8)
    if(result.length<210000)return result
   }
   throw Error('Gambar masih terlalu besar.')
  }finally{img.close()}
 }
 function setup(p,form){
  const list=Array.from({length:p.preview_count||0},(_,i)=>i)
  const gallery=form.querySelector('#gallery'),files=form.querySelector('#previews')
  const price=()=>{form.querySelector('#net-price').textContent='Harga jual '+money(Math.round(Number(form.price.value)*(100-Number(form.discount.value))/100))}
  form.price.oninput=form.discount.oninput=price;price()
  const paint=()=>{
   gallery.innerHTML=list.map((v,i)=>`<div><img class="preview" alt="Pratinjau ${i+1}" src="${typeof v==='number'?'/api/admin/cover/'+p.id+'?slide='+(v+1)+'&v='+p.revision:v}"><button type="button" data-up="${i}" ${i?'':'disabled'} aria-label="Geser kiri">←</button><button type="button" data-delete="${i}" aria-label="Hapus pratinjau">×</button></div>`).join('')
   files.disabled=list.length>=4
  }
  function groups(){
   const group=+form.elements.group.value
   const values=db.subcategories.filter(s=>s.category_id===group)
   form.subcategory_id.innerHTML=choose(values,p.subcategory_id)
   if(values.length)form.subcategory_id.dispatchEvent(new Event('change'))
  }
  form.elements.group.onchange=groups
  const current=db.subcategories.filter(s=>s.category_id===+form.elements.group.value)
  form.subcategory_id.innerHTML=choose(current,p.subcategory_id)
  gallery.onclick=e=>{
   if(form.dataset.processing)return
   const a=e.target.dataset
   if(a.delete!=null)list.splice(+a.delete,1)
   if(a.up!=null&&+a.up>0)list.splice(+a.up-1,0,...list.splice(+a.up,1))
   paint()
  }
  files.onchange=async()=>{
   const error=form.querySelector('[role=alert]')
   error.textContent='';form.dataset.processing='1';files.disabled=true
   try{
    if(list.length+files.files.length>4)throw Error('Pilih maksimal empat gambar tambahan.')
    const added=[]
    for(const f of files.files)added.push(await jpeg(f))
    list.push(...added)
   }catch(e){error.textContent=e.message}finally{delete form.dataset.processing;files.value='';paint()}
  }
  paint()
  return list
 }
 return {setup,openImport,jpeg,parse}
})()
