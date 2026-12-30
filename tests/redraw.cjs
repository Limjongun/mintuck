// Run after npm run build. Uses local fixtures only.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {createServer}=require('node:http')
const {readFile}=require('node:fs/promises')
const {resolve,extname,sep}=require('node:path')
const root=resolve(__dirname,'../dist')
const types={'.wasm':'application/wasm','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.woff':'font/woff','.svg':'image/svg+xml'}
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost')
  const f=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname))
  if(req.method!=='GET'||!f.startsWith(root+sep)){res.writeHead(403);return res.end()}
  if(url.pathname.startsWith('/api/')){
    res.setHeader('Content-Type','application/json')
    return res.end(JSON.stringify({user:null,categories:[],products:[],subcategories:[]}))
  }
  try{res.setHeader('Content-Type',types[extname(f)]||'application/octet-stream');res.end(await readFile(f))}
  catch{res.writeHead(404);res.end()}
})
async function run(){
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}})
  const errors=[],outside=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.on('request',r=>{if(r.url().startsWith('https:'))outside.push(r.method())})
  await p.goto('http://127.0.0.1:'+server.address().port+'/#ai-tools/studio/redraw')
  p.setDefaultTimeout(12000)
  const demo=await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=400;c.height=250
   const ctx=c.getContext('2d')
   ctx.fillStyle='#333';ctx.fillRect(0,0,400,250)
   ctx.fillStyle='#fff';ctx.fillRect(52,60,300,120)
   ctx.fillStyle='#121221';ctx.fillRect(59,67,286,106)
   ctx.fillStyle='#71ffcb';ctx.font='bold italic 64px Arial';ctx.fillText('MINT',76,136)
   ctx.fillStyle='#ffef2a';ctx.fillRect(100,148,220,8)
   return c.toDataURL().split(',')[1]
  })
  const capture=async name=>{if(process.env.RD_CAPTURE)await p.screenshot({path:resolve(process.env.RD_CAPTURE,name+'.png')})}
  const check=async()=>assert.equal(await p.evaluate(()=>modal.scrollWidth<=modal.clientWidth+1),true)
  await p.setInputFiles('#artFile',process.env.RD_SAMPLE||{name:'sample.png',mimeType:'image/png',buffer:Buffer.from(demo,'base64')})
  await p.waitForSelector('#rdPins button')
  await check();await capture('align')
  await p.locator('#rdPins button').first().press('ArrowUp')
  await p.click('#rdSmart')
  await p.selectOption('[name=model]','none')
  const processNow=async()=>{
   await p.click('#rdProcess')
   await p.waitForSelector('#rdPalette input,.artError')
   const msg=await p.textContent('#rdStatus')
   console.log(msg);assert.equal(await p.locator('.artError').count(),0,msg)
  }
  const download=async ext=>{
   const [d]=await Promise.all([p.waitForEvent('download'),p.click('[data-ext='+ext+']')])
   if(process.env.RD_CAPTURE)await d.saveAs(resolve(process.env.RD_CAPTURE,'result.'+ext))
   return readFile(await d.path())
  }
  await processNow()
  await capture('preview')
  await check()
  const png=await download('png')
  assert.equal(png.readUInt32BE(),0x89504e47)
  const svg=(await download('svg')).toString()
  assert.match(svg,/<path d="M/);assert.doesNotMatch(svg,/<image/)
  assert.equal((await download('pdf')).toString('ascii',0,4),'%PDF')
  assert.match((await download('eps')).toString(),/eofill/)
  assert.match((await download('dxf')).toString(),/LWPOLYLINE/)
  await p.locator('#rdPalette input[type=color]').first().fill('#da1a80')
  assert.match((await download('svg')).toString(),/#da1a80/)
  await p.locator('#rdPalette input[type=checkbox]').first().uncheck()
  assert.doesNotMatch((await download('svg')).toString(),/#da1a80/)
  await p.click('#rdReset')
  await p.setViewportSize({width:1360,height:900})
  await p.locator('#rdBrush').check()
  const shot=()=>p.evaluate(()=>document.querySelector('#rdCompare canvas+canvas').toDataURL())
  const old=await shot()
  await p.selectOption('#rdInk','255')
  await p.locator('#rdCompare canvas+canvas').click()
  assert.ok((await shot())!==old)
  await p.click('#rdUndo')
  assert.ok((await shot())===old)
  await p.locator('#rdBrush').uncheck()
  await p.locator('#rdCompare input').fill('32')
  await check();await capture('desktop')
  for(const name of ['Logo Recovery','Embroidery','Sablon DTF','Jersey Printing','Cutting Sticker','Black & White']){
   await p.selectOption('[name=preset]',name)
   await processNow()
  }
  await p.click('#rdBack');await p.click('#rdAll')
  assert.equal(await p.locator('#rdPins button').count(),4)
  assert.deepEqual(errors,[]);assert.deepEqual(outside,[])
  console.log('ReDraw OK')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
