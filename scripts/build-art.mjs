import {build} from 'esbuild'
import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises'
const dest='dist/docs/generated/'
await mkdir(dest+'raw',{recursive:true})
const packages=new Set()
for(const [file,contents] of Object.entries({psd:'export {readPsd,writePsd} from "ag-psd"',paths:'export {default} from "svgpath"'})){
 const {metafile}=await build({stdin:{contents,resolveDir:process.cwd()},outfile:dest+file+'.mjs',bundle:true,minify:true,platform:'browser',format:'esm',metafile:true})
 for(const name of Object.keys(metafile.inputs))if(name.startsWith('node_modules/'))packages.add(name.split('/')[1])
}
const src='node_modules/@visioncortex/vtracer/pkg/'
const glue=await readFile(src+'vtracer_wasm.js','utf8')
if(!glue.includes('const wasmPath ='))throw Error('Check VTracer wasm loader')
await writeFile(dest+'trace.mjs','const exports={};\n'+glue.replace(/const wasmPath = [\s\S]*?const wasmModule = /,"const wasmBytes=await (await fetch(new URL('./trace.wasm',import.meta.url))).arrayBuffer();\nconst wasmModule = ")+'\nexport {vectorize_rgba}\n')
await copyFile(src+'vtracer_wasm_bg.wasm',dest+'trace.wasm')
for(const name of ['index.js','worker.js','libraw.wasm'])await copyFile('node_modules/libraw-wasm-nothread/dist/'+name,dest+'raw/'+name)
for(const name of ['gs.js','gs.wasm'])await copyFile('node_modules/@jspawn/ghostscript-wasm/'+name,dest+name)
const notice=['VTracer 1.1.0 · Vision Cortex · Apache-2.0 · https://github.com/visioncortex/vtracer · loader adapted for web workers',
'Ghostscript WASM 0.0.2 · separate executable · https://github.com/jsscheller/ghostscript-wasm',
'LibRaw · https://www.libraw.org/ · https://github.com/garbarok/libraw-wasm-nothread']
for(const name of [...packages,'libraw-wasm-nothread','@jspawn/ghostscript-wasm']){
 const dir='node_modules/'+name+'/'
 const license=(await import('node:fs')).readdirSync(dir).find(p=>/^licen[sc]e/i.test(p))
 notice.push(name+'\n'+await readFile(dir+license,'utf8'))
}
await writeFile(dest+'art-licenses.txt',notice.join('\n\n'))

