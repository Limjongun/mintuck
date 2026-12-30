import {geometry,readPDF} from '../ai/batch-pdf.mjs'
export function point(g,x,y){
 const [dx,dy]=g.angle===90?[y,x]:g.angle===180?[g.w-x,y]:g.angle===270?[g.w-y,g.h-x]:[x,g.h-y]
 return {x:g.x+dx,y:g.y+dy}
}
export function crop(page,b){
 const g=geometry(page),a=point(g,g.width*b.left/100,g.height*b.top/100)
 const z=point(g,g.width*(1-b.right/100),g.height*(1-b.bottom/100))
 page.setCropBox(Math.min(a.x,z.x),Math.min(a.y,z.y),Math.abs(a.x-z.x),Math.abs(a.y-z.y))
}
export function fields(doc,e){
 const form=doc.getForm()
 return form.getFields().flatMap(f=>{
  if(f.isReadOnly())return []
  const name=f.getName()
  if(f instanceof e.PDFTextField&&!f.isPassword())return [{name,kind:'text',multi:f.isMultiline(),value:f.getText()||'',max:f.getMaxLength()}]
  if(f instanceof e.PDFCheckBox)return [{name,kind:'check',value:f.isChecked()}]
  if(f instanceof e.PDFRadioGroup)return [{name,kind:'radio',options:f.getOptions(),value:f.getSelected()||''}]
  if(f instanceof e.PDFDropdown||f instanceof e.PDFOptionList)return [{name,kind:'select',options:f.getOptions(),value:f.getSelected()[0]||''}]
  return []
 })
}
function fill(f,kind,value){
 if(kind==='check')value?f.check():f.uncheck()
 else if(kind==='text')f.setText(value)
 else if(value)f.select(value)
 else f.clear()
}
export const choices=s=>[...new Set(s.split(',').map(x=>x.trim()).filter(Boolean))]
export function textLines(o){
 return o.text.replace(/\r/g,'').split('\n')
}
export async function write({file,e,tools,changes,margins,targets,flatten,forms,check}){
 const doc=await readPDF(file,e)
 if(margins){
  for(const page of targets)crop(doc.getPage(page-1),margins)
  return doc.save({updateFieldAppearances:false})
 }
 const form=forms?doc.getForm():null
 const names=new Set(form?.getFields().map(f=>f.getName()))
 for(const [name,f] of changes)fill(form.getField(name),f.kind,f.value)
 const fonts=new Map()
 for(const o of tools){
  check()
  const pg=doc.getPage(o.page-1),g=geometry(pg)
  const at=(x,y)=>point(g,x,y),rotate=e.degrees(g.angle)
  const {x,y,w,h}=o,pos={...at(x,y+h),rotate,width:w,height:h}
  const color=e.rgb(...o.color.slice(1).match(/../g).map(x=>parseInt(x,16)/255))
  if(forms){
   const name=o.name.trim()
   if(!name||/[.\x00-\x1f]/.test(name)||names.has(name))throw Error('Nama kolom harus unik, terisi dan tanpa titik. Periksa kolom '+(name||'baru')+'.')
   names.add(name)
   const options=choices(o.options)
   const opt={...pos,borderWidth:.8,borderColor:e.rgb(.35,.3,.61),width:w-.8,height:h-.8}
   const f=o.kind==='text'?form.createTextField(name):o.kind==='check'?form.createCheckBox(name):o.kind==='radio'?form.createRadioGroup(name):form.createDropdown(name)
   if(o.kind==='radio'||o.kind==='select'){
    if(options.length<2||options.length>12)throw Error('Isi 2–12 pilihan berbeda, dipisahkan koma.')
    if(o.kind==='radio'){
     const step=h/options.length,side=Math.min(step*.75,16)
     if(step<10||w<side+20)throw Error('Perbesar area grup pilihan '+name+'.')
     for(const [i,option] of options.entries()){
      const middle=y+step*(i+.5)
      f.addOptionToPage(option,pg,{...opt,...at(x,middle+side/2),width:side-.8,height:side-.8})
      const font=await doc.embedFont(e.StandardFonts.Helvetica)
      const size=Math.min(12,step*.66,(w-side-4)/font.widthOfTextAtSize(option,1))
      pg.drawText(option,{...at(x+side+4,middle+size*.34),size,font,rotate})
     }
    }else f.addOptions(options)
   }
   if(o.kind==='text'&&o.multi)f.enableMultiline()
   if(o.kind!=='radio')f.addToPage(pg,opt)
   if(o.required)f.enableRequired()
   fill(f,o.kind,o.value)
  }else if(o.kind==='text'){
   if(!o.text.trim())throw Error('Isi atau hapus kotak teks kosong di halaman '+o.page+'.')
   const face=o.bold?e.StandardFonts.HelveticaBold:e.StandardFonts.Helvetica
   if(!fonts.has(face))fonts.set(face,await doc.embedFont(face))
   const font=fonts.get(face)
   for(const [i,line] of textLines(o).entries()){
    const size=Math.min(o.size,w/Math.max(.001,font.widthOfTextAtSize(line,1)))
    if(size<4||y+(i*1.2+1)*o.size>g.height+.1)throw Error('Teks melampaui halaman '+o.page+'. Perlebar kotak, pecah baris, atau kecilkan huruf.')
    if(line)pg.drawText(line,{...at(x,y+(i*1.2+.88)*o.size),size,font,color,rotate})
   }
  }else if(o.kind==='image')pg.drawImage(await doc.embedPng(o.bytes),pos)
  else if(o.kind==='draw'){
   for(let i=1;i<o.points.length;i++){
    const p=j=>at(x+o.points[j][0]*w,y+o.points[j][1]*h)
    pg.drawLine({start:p(i-1),end:p(i),color,thickness:o.stroke,lineCap:e.LineCapStyle.Round})
   }
  }else if(o.kind==='highlight')pg.drawRectangle({...pos,color,opacity:.32,blendMode:e.BlendMode.Multiply})
  else pg.drawRectangle({...pos,borderWidth:o.stroke,borderColor:color})
 }
 if(form){form.updateFieldAppearances();if(flatten)form.flatten({updateFieldAppearances:false})}
 return doc.save({updateFieldAppearances:false})
}
