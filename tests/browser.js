/* Local QA fixture. Only run in the development preview. */
(async()=>{
 const panel=document.createElement('pre');panel.id='qa-output';panel.style='position:fixed;background:#111;color:white;top:0;left:0;max-height:90vh;width:90%;overflow:auto;z-index:9999';document.body.append(panel)
 const log=(...a)=>panel.textContent+=a.join(' ')+'\n'
 try{
 let k=await lib('pdf'),z=await lib('zip'),doc=await k.PDFDocument.create()
 doc.addPage([340,440]).drawText('K001 Document sample',{x:20,y:300})
 doc.addPage([340,440]).drawText('K002 Document sample',{x:20,y:300})
 let pdfFile=new File([await doc.save()],'CV.pdf',{type:'application/pdf'})
 let img=document.createElement('canvas');img.width=140;img.height=180;let g=img.getContext('2d')
 g.fillStyle='#fff';g.fillRect(0,0,140,180);g.fillStyle='#643ce1';g.fillRect(10,15,110,130)
 let jpeg=await new Promise(res=>img.toBlob(res,'image/jpeg'))
 const pic=new File([jpeg],'bukti.jpg',{type:'image/jpeg'}),pic2=new File([jpeg],'Foto.jpg',{type:'image/jpeg'})
 let audio=new Float32Array(44100);for(let j=0;j<10000;j++)audio[j]=Math.sin(j/9)*.1
 let wav=new File([QA.wav([audio],44100)],'sample.wav',{type:'audio/wav'})
 let zip=new z();zip.file('folder/halo.txt','hello');let zipFile=new File([await zip.generateAsync({type:'blob'})],'doc.zip')
 let word=new z();word.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Demo</w:t></w:r></w:p><w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>')
 let docx=new File([await word.generateAsync({type:'blob'})],'input.docx')
 let excel=new File([await xlsx([['Kode','Nama'],['07','Rani']])],'sample.xlsx')
 const vid=new File([await(await fetch('fixture.webm')).blob()],'clip.webm',{type:'video/webm'})
 let legacy=new z();legacy.file('xl/worksheets/sheet1.xml','<worksheet><sheetData><row><c><f>B1*2</f></c></row><row><c><v>5</v></c></row><row><c><f>B3*2</f></c></row></sheetData></worksheet>')
 let probe=await QA.all.get(48).fn(new File([await legacy.generateAsync({type:'blob'})],'probe.xlsx'))
 if(!probe.html.includes('A2'))throw Error('Missing address A2 not detected')
 let pass=[],fail=[]
 const fixtures={'.pdf':pdfFile,'.docx':docx,'.xlsx':excel,'.zip':zipFile,'audio/*':wav,'video/*':vid}
 const wait=async fn=>{for(let i=0;i<160;i++){if(fn())return;await new Promise(r=>setTimeout(r,40))}throw Error('Results not ready '+document.querySelector('.error')?.textContent)}
 function files(el,fs){let dt=new DataTransfer();fs.forEach(f=>dt.items.add(f));el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}))}
 for(let p of catalog.filter(p=>p.num).sort((a,b)=>a.num-b.num)){
 try{
 const id=p.num
 if(QA.all.has(id)){
 const spec=QA.all.get(id),values=spec.fields.map((f,i)=>{
 if(f.type!=='file')return f.value
 if(id===39)return [new File(['id,nama\n1,Ani'],'a.csv'),new File(['nama,id\nBudi,2'],'b.csv')]
 if(id===7)return [pic2,pdfFile]
 if(id===102)return [pic]
 if(f.folder)return []
 let one=fixtures[f.accept]||pic
 return f.many?(one===pic?[pic,pic2]:[one,one]):one
 })
 if(id===51)values[5]='Sudah diterima'
 const r=await spec.fn(...values)
 if(typeof r!=='string'&&!(r.text||r.html||r.files?.length))throw Error('Empty output')
 if(r.files)for(let [key,f]of r.files){if(!f.size)throw Error('Empty file');if(key.endsWith('.pdf'))await k.PDFDocument.load(await f.arrayBuffer());if(key.endsWith('.zip'))await z.loadAsync(f)}
 if(r.bind){let el=document.createElement('div');el.innerHTML=(r.text?'<div>Output</div>':'')+r.html;let rev=[],end=r.bind(el,()=>{},e=>{throw e},b=>{let u=URL.createObjectURL(b);rev.push(u);return u},document.createElement('div'));if(typeof end==='function')end();rev.forEach(u=>URL.revokeObjectURL(u))}
 Studio.open(p)
 const form=document.querySelector('#params')
 if(!form)throw Error('Form missing')
 spec.fields.forEach((field,i)=>{
 const el=form.querySelector('#sf'+i)
 if(field.type==='file'){if(!field.folder)files(el,field.many?values[i]:[values[i]])}
 else el.value=values[i]
 })
 if(!form.checkValidity())throw Error('Invalid demo form')
 form.requestSubmit()
 await wait(()=>!document.querySelector('#submitTool').disabled)
 if(document.querySelector('#problem').textContent)throw Error(document.querySelector('#problem').textContent)
 if(!document.querySelector('#workout').childNodes.length)throw Error('Result not rendered')
 }else if(p.id==='mt128'){
 act('run:'+p.id)
 await wait(()=>document.querySelector('#mdHost')?.shadowRoot?.querySelector('#pick'))
 }else if(p.artTool){
 act('run:'+p.id);await wait(()=>document.querySelector('#artFile'))
 }else if(p.path&&p.num>=121){
 act('run:'+p.id)
 await wait(()=>document.querySelector('#docStudio')?.dataset.tool===p.path&&document.querySelector('#docFile'))
 // Round-trip tests for every export live in tests/documents.cjs.
 }else{
 run(p)
 if(id===2||id===16){files(document.querySelector('#file'),id===2?[pdfFile,pdfFile]:[pic]);await wait(()=>document.querySelector('#do'));document.querySelector('#do').click();await wait(()=>document.querySelector('a[download]'))}
 else if(id===37){document.querySelector('#sample').click();document.querySelector('#do').click();await wait(()=>document.querySelector('a[download]'))}
 else if(id===32){document.querySelector('#do').click();await wait(()=>document.querySelector('#title').textContent==='Tinjau pesanan')}
 else if(id===90){document.querySelector('#toggle').click();if(document.querySelector('#toggle').textContent!=='Jeda')throw Error('Timer');document.querySelector('#toggle').click()}
 else throw Error('No implementation')
 }
 pass.push(id)
 }catch(e){fail.push([p.num,e.message]);log('FAIL',p.num,e.message,e.stack?.split('\n')[1])}
 }
 modal.close()
 await wait(()=>!modal.childNodes.length)
 const verify=(ok,msg)=>{if(!ok)throw Error(msg)}
 verify(new Set(digitalProducts.map(p=>p.id)).size===100,'Digital product count')
 digital=true
 verify(sections()[1]===printCategory,'Print category order')
 verify(digitalProducts.slice(0,4).map(p=>p.id).join(',')==='dp40,dp55,dp56,dp57','Featured print designs')
 for(const item of printSections){
  changeCategory(printCategory,slug(item))
  const items=digitalProducts.filter(p=>p.section===item)
  verify(items.length===7&&items.every(p=>$('#grid [data-action="open:'+p.id+'"]')),'Print filter '+item)
 }
 for(const c of sections().slice(1)){
  changeCategory(c)
  while(!$('#more').hidden&&shown<digitalProducts.length)act('more')
  const expected=digitalProducts.filter(p=>p.cat===c).length
  verify(expected>0&&document.querySelectorAll('#grid .product').length===expected,'Category '+c)
 }
 changeCategory('Semua')
 while(!$('#more').hidden&&shown<digitalProducts.length)act('more')
 verify(document.querySelectorAll('#grid .product').length===100,'Pagination')
 const slotIds=new Set()
 for(const p of digitalProducts){
  const path=shelfPath(p)
  history.replaceState(null,'',path)
  routeCatalog()
  verify(shelf===p,'Route '+p.id)
  const n=shelfSize(p)
  verify(n>=10&&n<=50,'Slot count '+p.id)
  while(!$('#more').hidden&&shown<n)act('more')
  verify(document.querySelectorAll('#grid .slot').length===n,'Cards '+p.id)
  for(let i=1;i<=n;i++){
   const id=slotCode(p,i)
   verify(!slotIds.has(id)&&get(id)?.parent===p&&$('#grid [data-action="open:'+id+'"]'),'Unique slot '+id)
   slotIds.add(id)
  }
  const first=makeSlot(p,1)
  detail(first)
  verify($('#title').textContent===first.name&&$('#modal .viewer'),'Preview '+p.id)
  verify($('#modal [data-action="checkout:'+first.id+'"]')&&$('#modal [data-action="add:'+first.id+'"]'),'Purchase choices '+p.id)
  if(printSamples[p.number])verify(!$('#sampleLink').hidden&&$('#sampleLink').getAttribute('href')==='print/'+printSamples[p.number][0]+'.svg','SVG '+p.id)
  search()
  const input=$('#query')
  for(const term of [p.name,p.en,'D'+String(p.number).padStart(2,'0')]){
   input.value=term
   input.oninput()
   verify($('#hits [data-action="open:'+p.id+'"]'),'Search '+term)
  }
 }
 log('DIGITAL',digitalProducts.length,'passed',slotIds.size,'slots')
 const originalState=state, originalSave=save
 try{
  save=()=>{}
  state={saved:[],orders:[],recent:[],bag:[],left:0,expires:0}
  {
   const input=({bag:['real-1',null,'real-1'],orders:[null],saved:42,recent:{}})
   const clean=loadState(input)
   verify(clean.bag.length===1&&clean.bag[0]==='real-1'&&!clean.orders.length&&!clean.recent.length&&!clean.saved.length,'Damaged local storage')
  }
  act('add:D40-01');act('add:D40-01');act('add:D55-02')
  verify(state.bag.length===2,'Unique bag entries')
  act('checkout:D40-01');act('pay')
  verify(state.bag.length===1&&state.bag[0]==='D55-02'&&entitled(get('D40-01')),'Direct payment')
  act('checkout:bag');act('pay');collection()
  verify(state.bag.length===0&&state.orders.length===2&&$('#modal [data-action="open:D55-02"]'),'Cart payment')
 }finally{state=originalState;save=originalSave}
 modal.close();log('FINISHED',pass.length,'passed',fail.length,'failed',JSON.stringify(fail))
 }catch(e){log('INITIAL FAILURE',e.stack)}
})()
