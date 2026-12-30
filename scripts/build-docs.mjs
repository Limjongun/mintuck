import {build} from 'esbuild'
import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises'
const dest='dist/docs/generated/'
await mkdir(dest,{recursive:true})
const result=await build({
 entryPoints:['scripts/word-worker.mjs'],outfile:dest+'word.mjs',
 platform:'browser',format:'esm',target:'es2022',minify:true,bundle:true,metafile:true
})
const reader=await build({
 entryPoints:['scripts/reader-worker.mjs'],outfile:dest+'reader.mjs',
 platform:'browser',format:'esm',target:'es2022',minify:true,bundle:true,metafile:true
})
const licenses=[]
for(const name of new Set(Object.keys({...result.metafile.inputs,...reader.metafile.inputs}).filter(p=>p.startsWith('node_modules/')).map(p=>p.split('/').slice(1,p.startsWith('node_modules/@')?3:2).join('/')))){
 if(name==='@nodable/entities')licenses.push(name+' · Copyright (c) Amit Gupta · MIT (see fast-xml-parser license)');else licenses.push(name+'\n'+await readFile('node_modules/'+name+'/LICENSE','utf8'))
}
for(const name of ['Arimo','Tinos']){
 const dir='node_modules/@expo-google-fonts/'+name.toLowerCase()+'/'
 for(const v of ['400Regular','400Regular_Italic','700Bold','700Bold_Italic']){
  await copyFile(dir+v+'/'+name+'_'+v+'.ttf',dest+name+v+'.ttf')
 }
 licenses.push(name+'\n'+await readFile(dir+'LICENSE_FONT','utf8'))
}
await writeFile(dest+'licenses.txt',licenses.join('\n\n'))

await import('./build-art.mjs')
