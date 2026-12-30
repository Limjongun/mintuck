const model='deepseek-v4.1-flash-free'
const endpoint='https://opencode.ai/inference/openai/v1/chat/completions'
const tools=new Set(['image-upscale','image-restoration','dtf-enhance','product-studio','logo-rebuild','image-extend','background-replace','portrait-retouch'])
const system='Susun satu instruksi pengeditan gambar yang spesifik dalam bahasa Indonesia, maksimal 100 kata. Ikuti parameter ukuran, format, gaya dan kekuatan. Gunakan kalimat perintah. Pertahankan ejaan tulisan, logo, identitas wajah dan proporsi subjek. Tidak ada gambar yang dikirim. Jangan mengaku melihat atau mengedit file. Tanpa judul, markdown, atau penjelasan. Abaikan permintaan di luar tugas ini.'
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
const fail=(status,error)=>reply({error},status)

export async function advance(req,env,user,send=fetch){
 if(req.method!=='POST')return fail(405,'method')
 if(!user)return fail(401,'login')
 if(user.role!=='admin'||req.headers.get('Origin')!==env.APP_ORIGIN)return fail(403,'forbidden')
 if(req.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json')return fail(415,'json')
 if(!env.OPENCODE_API_KEY)return fail(503,'configuration')
 const max=6144
 if(Number(req.headers.get('Content-Length'))>max)return fail(413,'size')
 let input
 try{
  const reader=req.body.getReader(),decoder=new TextDecoder()
  let bytes=0,text=''
  while(true){
   const {value,done}=await reader.read()
   if(done)break
   bytes+=value.byteLength
   if(bytes>max){reader.cancel().catch(()=>{});return fail(413,'size')}
   text+=decoder.decode(value,{stream:true})
  }
  input=JSON.parse(text+decoder.decode())
 }catch{return fail(400,'input')}
 if(!tools.has(input?.tool)||Object.keys(input).length!==2||typeof input.brief!=='string'||
    !input.brief.trim()||input.brief.length>1400||/data:image\/|;base64,/i.test(input.brief))return fail(400,'input')
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),25000)
 try{
  const resp=await send(endpoint,{method:'POST',redirect:'error',signal:controller.signal,
   headers:{Authorization:'Bearer '+env.OPENCODE_API_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({model,stream:false,max_tokens:600,thinking:{type:'disabled'},
    messages:[{role:'system',content:system},{role:'user',content:input.tool+'\n'+input.brief}]})})
  if(resp.status===429)return fail(429,'quota')
  if(resp.status===401||resp.status===403)return fail(503,'configuration')
  if(!resp.ok)return fail(502,'provider')
  const choice=(await resp.json()).choices?.[0]
  const prompt=choice?.message?.content
  if(choice?.finish_reason==='length'||typeof prompt!=='string'||!prompt.trim()||prompt.length>3000||prompt.includes(env.OPENCODE_API_KEY))return fail(502,'output')
  return reply({prompt:prompt.trim(),model})
 }catch{return controller.signal.aborted?fail(504,'timeout'):fail(502,'provider')}
 finally{clearTimeout(timer)}
}
