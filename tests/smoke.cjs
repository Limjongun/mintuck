const vm=require('vm'),fs=require('fs'),assert=require('node:assert/strict')
let kv=new Map
const ctx=vm.createContext({console,Blob,File,TextEncoder,TextDecoder,setTimeout,clearTimeout,localStorage:{getItem:k=>kv.get(k),setItem:(k,v)=>kv.set(k,v)},esc:v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')})
let source=fs.readFileSync('dist/studio.js','utf8')
if(!source.includes('return {has:'))source+='\nreturn all})()'
else source=source.slice(0,source.lastIndexOf('return {has:'))+'return all})()'
for(let n of ['pdf','zip','QRcode','tools','shelf'])vm.runInContext(fs.readFileSync('dist/'+n+'.js','utf8'),ctx)
vm.runInContext(source,ctx)
const defs=vm.runInContext('Studio',ctx)
;(async()=>{let ok=[],skip=[],failed=[]
 for(const [id,{fields,fn}] of defs){
 if(fields.some(x=>x.type==='file'&&!x.optional)||[28,29,98,100].includes(id)){skip.push(id);continue}
 let values=fields.map(f=>f.type==='file'?[]:f.value)
 if(id===51)values[5]='Sudah diterima'
 try{let r=await fn(...values);assert.ok(typeof r==='string'&&r.length>0||r.text||r.html||r.files?.length);if(r.files)r.files.forEach(f=>assert.ok(f[1].size>0));ok.push(id)}
 catch(e){failed.push(id);console.log(id,e.message)}}
 console.log({count:defs.size,ok:ok.length,skip:skip.length,failed})
 if(failed.length)process.exitCode=1
})()
