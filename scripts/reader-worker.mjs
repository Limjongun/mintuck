import {marked} from 'marked'
import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import python from 'highlight.js/lib/languages/python'
import xml from 'highlight.js/lib/languages/xml'
import css from 'highlight.js/lib/languages/css'
import json from 'highlight.js/lib/languages/json'
import bash from 'highlight.js/lib/languages/bash'
import java from 'highlight.js/lib/languages/java'
import cpp from 'highlight.js/lib/languages/cpp'
import sql from 'highlight.js/lib/languages/sql'
import php from 'highlight.js/lib/languages/php'
for(const [name,language] of Object.entries({javascript,typescript,python,xml,css,json,bash,java,cpp,sql,php}))hljs.registerLanguage(name,language)

self.onmessage=({data})=>{
 try{
  let nodes=0,budget=120000
  const tokens=marked.lexer(data,{gfm:true})
  marked.walkTokens(tokens,t=>{
   if(++nodes>42000)throw Error('limit')
   if(t.type==='code'){
    const lang=(t.lang||'').split(/\s+/)[0].toLowerCase()
    if(lang&&lang.length<24&&t.text.length<=Math.min(budget,40000)&&hljs.getLanguage(lang)){
     budget-=t.text.length
     const html=hljs.highlight(t.text,{language:lang,ignoreIllegals:true}).value
     if(html.length<200000)t.highlight=html
    }
   }
   if(t.tokens&&t.type!=='image')delete t.text
   if(!['html','escape'].includes(t.type))delete t.raw
  })
  self.postMessage({tokens})
 }catch(e){self.postMessage({error:e.message==='limit'?'Dokumen terlalu padat. Buka per bagian.':'Markdown tidak dapat dibaca. Periksa susunan teksnya.'})}
}
