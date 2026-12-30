// Build elements from a small set of token types. No user-supplied HTML, IDs,
// classes, event attributes or resource URLs are inserted into the app.
const entities=document.createElement('textarea')
function decode(s){
 return String(s||'').replace(/&(?:#\d{1,8}|#x[a-f0-9]{1,6}|[a-z][a-z0-9]{1,32});/gi,entity=>{
  entities.innerHTML=entity
  return entities.value
 })
}
function el(parent,tag,text='',cls=''){
 const node=document.createElement(tag)
 if(cls)node.className=cls
 if(text)node.textContent=text
 parent.append(node)
 return node
}
function address(href){
 const s=decode(href).trim()
 if(!/^(https?:\/\/|mailto:)/i.test(s))return null
 try{
  const u=new URL(s)
  if(!['http:','https:','mailto:'].includes(u.protocol)||u.username||u.password)return null
  return u
 }catch{return null}
}
function highlighted(code,t){
 if(!t.highlight){code.textContent=t.text;return}
 let depth=0,at=code
 for(const part of t.highlight.split(/(<span class="[a-z0-9_ -]+">|<\/span>)/gi)){
  if(part.startsWith('<span class="')){
   at=el(at,'span','',part.slice(13,-2));depth++
  }else if(part==='</span>'&&depth){at=at.parentElement;depth--}
  else if(part)at.append(decode(part))
 }
 if(code.textContent!==t.text)code.textContent=t.text
}
export function readable(tokens,{jump,say,copy}){
 const body=document.createDocumentFragment(),heads=[],anchors=new Map()
 function render(parent,list){
  for(const t of list){
   const inside=(node)=>{if(t.tokens)render(node,t.tokens);else node.append(decode(t.text))}
   switch(t.type){
    case 'space':case 'def':break
    case 'html':case 'escape':parent.append(t.text||t.raw||'');break
    case 'text':inside(parent);break
    case 'paragraph':inside(el(parent,'p'));break
    case 'br':case 'hr':el(parent,t.type);break
    case 'blockquote':case 'strong':case 'em':case 'del':inside(el(parent,t.type));break
    case 'heading':{
     const node=el(parent,'h'+t.depth)
     inside(node)
     const label=node.textContent.trim()||'Tanpa judul'
     const base=label.toLowerCase().replace(/[^\p{L}\p{N}\p{M}_ -]/gu,'').replace(/ /g,'-')||'bagian'
     let key=base,suffix=1
     while(anchors.has(key))key=base+'-'+suffix++
     anchors.set(key,node)
     heads.push({node,label,level:t.depth})
     break
    }
    case 'list':{
     const ls=el(parent,t.ordered?'ol':'ul')
     if(t.ordered)ls.start=t.start
     for(const row of t.items)render(el(ls,'li','',row.task?'task':''),row.tokens)
     break
    }
    case 'checkbox':{
     const chk=el(parent,'input');chk.type='checkbox';chk.disabled=true;chk.checked=t.checked
     parent.append(' ');break
    }
    case 'codespan':el(parent,'code',t.text);break
    case 'code':{
     const box=el(parent,'div','','snippet'),top=el(box,'div','','codebar')
     el(top,'span',(t.lang||'Kode').split(/\s+/)[0].slice(0,40))
     const btn=el(top,'button','Salin kode')
     btn.onclick=()=>copy(t.text,btn)
     highlighted(el(el(box,'pre'),'code'),t)
     break
    }
    case 'table':{
     const scroller=el(parent,'div','','tablebox'),table=el(scroller,'table')
     const row=(group,items,tag)=>{
      const tr=el(group,'tr')
      items.forEach((cell,i)=>{
       const td=el(tr,tag);td.style.textAlign=t.align[i]||'left';render(td,cell.tokens)
      })
     }
     row(el(table,'thead'),t.header,'th')
     const group=el(table,'tbody')
     for(const items of t.rows)row(group,items,'td')
     break
    }
    case 'link':{
     if(t.href.startsWith('#')){
      const a=el(parent,'a');a.href='#';inside(a)
      a.onclick=ev=>{
       ev.preventDefault()
       let key=t.href.slice(1)
       try{key=decodeURIComponent(key)}catch{}
       const node=anchors.get(key.toLowerCase())
       if(node)jump(node);else say('Bagian tujuan tidak ditemukan.')
      }
      break
     }
     const u=address(t.href)
     if(!u){inside(el(parent,'span'));break}
     const a=el(parent,'a')
     a.href=u.href;a.rel='noopener noreferrer nofollow';a.target='_blank';a.title=u.href
     inside(a);break
    }
    case 'image':{
     const u=address(t.href),alt=decode(t.text)||'Gambar'
     if(u?.protocol!=='https:'){el(parent,'span','[Gambar · '+alt+']','missing');break}
     const btn=el(parent,'button',alt+' · Muat dari '+u.hostname,'load-image')
     btn.onclick=()=>{
      const img=document.createElement('img')
      img.alt=alt;img.referrerPolicy='no-referrer';btn.disabled=true
      img.onload=()=>btn.replaceWith(img)
      img.onerror=()=>{btn.disabled=false;say('Gambar tidak dapat dimuat.')}
      img.src=u.href
     }
     break
    }
    default:if(t.tokens)inside(parent);else parent.append(t.text||'')
   }
  }
 }
 render(body,tokens)
 return {body,heads}
}
