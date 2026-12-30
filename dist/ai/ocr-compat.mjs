// PDF.js uses newer built-ins in both the rendering thread and the parsing worker.
function fallback(target,key,fn){
  if(!target[key])Object.defineProperty(target,key,{value:fn,configurable:true,writable:true})
}
fallback(Uint8Array.prototype,'toHex',function(){
  return Array.from(this,b=>b.toString(16).padStart(2,'0')).join('')
})
fallback(Uint8Array.prototype,'toBase64',function(){
  let s=''
  for(let i=0;i<this.length;i+=8192)s+=String.fromCharCode(...this.subarray(i,i+8192))
  return btoa(s)
})
fallback(Uint8Array,'fromBase64',s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)))
for(const proto of [Map.prototype,WeakMap.prototype]){
  fallback(proto,'getOrInsertComputed',function(k,create){
    if(!this.has(k))this.set(k,create(k))
    return this.get(k)
  })
  fallback(proto,'getOrInsert',function(k,v){
    if(!this.has(k))this.set(k,v)
    return this.get(k)
  })
}
