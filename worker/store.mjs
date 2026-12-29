import {download} from './delivery.mjs'
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
const reply=(v,s=200)=>Response.json(v,{status:s,headers})
class InputError extends Error {}
function check(ok,msg='Periksa kembali isian formulir.'){
 if(!ok)throw new InputError(msg)
}
function field(v,max,min=1){
 check(typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max&&!/[<>\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v),'Teks terlalu panjang, kosong, atau mengandung karakter terlarang.')
 return v.trim()
}
function num(n,min=1,max=2147483647){
 check(Number.isSafeInteger(n)&&n>=min&&n<=max,'Periksa angka yang dimasukkan.')
 return n
}
function name(v){
 const s=field(v,90)
 check(/^[\p{L}\p{N} .,_()&+’'/-]+$/u.test(s)&&/[a-z0-9]/i.test(s)&&!['semua','gratis'].includes(s.toLowerCase()),'Gunakan nama yang jelas, tanpa karakter khusus atau nama filter.')
 return s
}
export function driveLink(raw,download=false){
 const message='Gunakan tautan file Google Drive. Untuk folder, unggah ZIP.'
 let u
 try{u=new URL(raw)}catch{throw new InputError(message)}
 check(u.origin==='https://drive.google.com'&&!u.username&&!u.password,message)
 const file=u.pathname.match(/^\/file\/d\/([\w-]+)(?:\/(?:view|preview|edit))?\/?$/)
 const folder=u.pathname.match(/^\/drive\/(?:u\/\d+\/)?folders\/([\w-]+)\/?$/)
 check(!folder,message)
 const id=file?.[1]||folder?.[1]||(['/open','/uc'].includes(u.pathname)&&u.searchParams.get('id'))
 check(id&&/^[\w-]{10,200}$/.test(id),message)
 const target=new URL('https://drive.google.com/'+(folder?'drive/folders/'+id:download?'uc?export=download&id='+id:'file/d/'+id+'/view'))
 const key=u.searchParams.get('resourcekey')
 if(key&&/^[\w-]{1,200}$/.test(key))target.searchParams.set('resourcekey',key)
 return target.href
}
function imageData(s){
 if(!s)return null
 check(typeof s==='string'&&s.length<210000&&/^data:image\/jpeg;base64,[-a-zA-Z0-9+/=]+$/.test(s),'Gunakan gambar JPEG yang lebih kecil.')
 const arr=Uint8Array.from(atob(s.split(',')[1]),c=>c.charCodeAt(0))
 check(arr[0]===255&&arr[1]===216&&arr[2]===255,'Format sampul salah.')
 return arr
}
// Built-in CSV test downloads. All other products use validated Drive URLs.
const salesTemplate='minttuck:sales-csv-v1'
const printTemplate='minttuck:print-cost-csv-v1'
function downloadPrintTemplate(){
 const header=['Pesanan','Jumlah (pcs)','Bahan per pcs (Rp)','Cetak per pcs (Rp)','Jahit per pcs (Rp)','Desain per pesanan (Rp)','Biaya lain per pesanan (Rp)','Total biaya (Rp)','HPP per pcs (Rp)','Harga jual per pcs (Rp)','Total penjualan (Rp)','Laba pesanan (Rp)']
 const examples=[
  ['Contoh jersey',12,35000,18000,12000,60000,24000,90000],
  ['Contoh spanduk',2,30000,15000,0,20000,5000,80000]
 ]
 const rows=Array.from({length:50},(_,i)=>{
  const n=i+2
  const [name,qty,material,print,sew,design,extra,sale]=examples[i]||['',0,0,0,0,0,0,0]
  return [name,qty,material,print,sew,design,extra,
   '=B'+n+'*(C'+n+'+D'+n+'+E'+n+')+F'+n+'+G'+n,
   '=H'+n+'/(B'+n+'+(B'+n+'=0))*(B'+n+'>0)',sale,
   '=J'+n+'*B'+n,'=K'+n+'-H'+n]
 })
 const total=['Total','=SUM(B2:B51)','','','','','','=SUM(H2:H51)','','','=SUM(K2:K51)','=SUM(L2:L51)']
 const csv=[header,...rows,total].map(row=>row.join(',')).join('\r\n')
 return new Response('\uFEFF'+csv,{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="MintTuck-Biaya-Cetak-Jersey.csv"'}})
}
function downloadTemplate(){
 const header='Tanggal,Nomor Pesanan,Nama Produk,Jumlah,Harga Satuan (Rp),Diskon (Rp),Biaya Kanal (Rp),Penjualan Bersih (Rp),Metode Bayar,Catatan'
 const rows=Array.from({length:50},(_,i)=>{
  const row=i+2
  const data=i===0?['','MT-001','Produk contoh',1,1000,0,0]:Array(7).fill('')
  return [...data,'=D'+row+'*E'+row+'-F'+row+'-G'+row,i===0?'QRIS':'',i===0?'Ganti baris contoh ini':''].join(',')
 })
 const csv=[header,...rows,',,,,,,Total,=SUM(H2:H51),,'].join('\r\n')
 return new Response('\uFEFF'+csv,{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="MintTuck-Penjualan.csv"'}})
}
const columns='id,subcategory_id,name,description,format,price,COALESCE(list_price,price) AS list_price,discount,tags,json_array_length(previews) AS preview_count,license,status,position,revision,updated_at,thumbnail IS NOT NULL AS has_image'
const tables=['categories','subcategories','products']
const stamp=()=>Math.floor(Date.now()/1000)
function productFields(b,now,allowBuiltIn=false){
 check(['published','draft','archived'].includes(b.status),'Status tidak valid.')
 const list=num(b.list_price??b.price,0,100000000),discount=num(b.discount??0,0,100)
 const tags=[...new Set(field(b.tags??'',400,0).split(',').map(x=>x.trim()).filter(Boolean))]
 check(tags.length<=15&&tags.every(t=>t.length<=40),'Maksimal 15 tag, masing-masing 40 karakter.')
 const url=b.drive_url||''
 const drive_url=allowBuiltIn&&[salesTemplate,printTemplate].includes(url)?url:url?driveLink(field(url,1024)):''
 if(b.status!=='draft')check(drive_url,'Tambahkan tautan file Google Drive.')
 return {name:name(b.name),position:num(b.position,1,99999),subcategory_id:num(b.subcategory_id),
  format:field(b.format,70),description:field(b.description,2400,0),list_price:list,discount,
  price:Math.round(list*(100-discount)/100),tags:tags.join(', '),license:field(b.license,100),status:b.status,updated_at:now,drive_url}
}
export async function storeApi(req,url,db,user,automatic=false,env={DB:db},send=fetch){
 const path=url.pathname, method=req.method, admin=path.startsWith('/api/admin/')
 const sql=(s,...args)=>args.length?db.prepare(s).bind(...args):db.prepare(s)
 const rows=async(s,...args)=>(await sql(s,...args).all()).results
 const fail=(error,status)=>reply({error},status)
 const missing=()=>fail('Data tidak ditemukan.',404)
 try{
  if(path==='/api/catalog'&&method==='GET'){
   const data=await db.batch([sql('SELECT * FROM categories ORDER BY position,id'),sql('SELECT * FROM subcategories ORDER BY position,id'),
    sql("SELECT "+columns+" FROM products WHERE status='published' ORDER BY position,id")])
   return reply(Object.fromEntries(tables.map((k,i)=>[k,data[i].results])))
  }
  const photo=path.match(/^\/api\/(admin\/)?cover\/(\d+)$/)
  if(photo&&method==='GET'&&(!photo[1]||user?.role==='admin')){
   const slide=num(Number(url.searchParams.get('slide')||0),0,4)
   if(slide){
    const r=await sql("SELECT json_extract(previews,?) AS jpeg FROM products WHERE id=?"+(photo[1]?'':" AND status='published'"),'$['+(slide-1)+']',Number(photo[2])).first()
    return r?.jpeg?new Response(imageData(r.jpeg),{headers:{...headers,'Content-Type':'image/jpeg'}}):missing()
   }
   const row=await sql("SELECT thumbnail FROM products WHERE id=?"+(photo[1]?'':" AND status='published'"),Number(photo[2])).first()
   return row?.thumbnail?new Response(new Uint8Array(row.thumbnail),{headers:{...headers,'Content-Type':'image/jpeg'}}):missing()
  }
  if(!user&&method==='GET'&&/^\/api\/download\/\d{1,10}$/.test(path)&&req.headers.get('Accept')?.includes('text/html')){
   return new Response(null,{status:302,headers:{...headers,Location:'/dashboard/?file='+path.split('/').pop()}})
  }
  if(!user)return fail('Masuk dengan Google untuk melanjutkan.',401)
  if(admin&&user.role!=='admin')return fail('Khusus admin.',403)
  const dl=path.match(/^\/api\/download\/(\d+)$/)
  if(dl&&method==='GET'){
   return await download(env,send,user,Number(dl[1]),key=>key===salesTemplate?downloadTemplate():key===printTemplate?downloadPrintTemplate():null)
  }
  if(path==='/api/library'&&method==='GET'){
   // Product ownership is durable. Only return a guarded link, never the raw Drive target.
   const statements=[sql(`SELECT o.id,o.product_id,o.price,o.status,o.created_at,o.updated_at,o.source_ref,
     p.name,p.format,p.license,p.status='draft' AS unavailable,p.status='published' AS visible,
     p.thumbnail IS NOT NULL AS has_image,p.revision,
     CASE WHEN o.status='approved' AND p.status IN ('published','archived') AND p.drive_url<>''
       THEN '/api/download/'||p.id END AS download_url
     FROM orders o JOIN products p ON p.id=o.product_id WHERE o.user_id=?
     ORDER BY o.updated_at DESC,o.id DESC`,user.id)]
   if(url.searchParams.get('history')==='1'){
    statements.push(sql(`SELECT i.reference,i.state,i.method,i.channel,i.kind,i.created_at,i.base,i.gross,i.units,
      (i.check_note='webhook' OR i.early_event IS NOT NULL) AS hold,CASE WHEN i.state='pending' AND i.early_event IS NULL AND COALESCE(i.check_note,'')!='webhook' THEN i.pay_url END AS pay_url,
      it.product_id,it.name,it.price
      FROM invoices i LEFT JOIN invoice_items it
        ON it.reference=i.reference AND it.user_id=i.user_id AND it.mode=i.mode
      WHERE i.user_id=? AND i.mode='live' ORDER BY i.created_at DESC,i.rowid DESC,it.rowid`,user.id))
   }
   const [access,invoices]=await db.batch(statements)
   const orders=access.results
   if(!invoices)return reply({orders})
   // One receipt per checkout, even when several products were purchased together.
   const receipts=new Map()
   for(const {product_id,name,price,...bill} of invoices.results){
    if(!receipts.has(bill.reference))receipts.set(bill.reference,{...bill,items:[]})
    if(product_id!=null)receipts.get(bill.reference).items.push({product_id,name,price})
   }
   const history=[...receipts.values()]
   for(const o of orders){
    if(o.source_ref)continue
    history.push({reference:'MT-'+o.id,state:o.status,method:o.price?'manual':'free',kind:'product',
     created_at:o.created_at,base:o.price,gross:o.price,items:[{product_id:o.product_id,name:o.name,price:o.price}]})
   }
   history.sort((a,b)=>b.created_at-a.created_at)
   return reply({orders,history})
  }
  if(path==='/api/admin/store'&&method==='GET'){
   const data=await db.batch([
    sql('SELECT * FROM categories ORDER BY position,id'),sql('SELECT * FROM subcategories ORDER BY position,id'),
    sql('SELECT '+columns+',drive_url FROM products ORDER BY updated_at DESC,id DESC'),
    sql("SELECT o.*,p.name,p.status AS product_status,u.email,r.refunded FROM orders o JOIN products p ON p.id=o.product_id JOIN users u ON u.id=o.user_id LEFT JOIN receipts r ON r.reference=o.source_ref ORDER BY (o.status='pending') DESC,o.updated_at DESC LIMIT 1000"),
    sql("SELECT count(*) AS users,sum(last_login>unixepoch()-604800) AS active FROM users"),
    sql("SELECT count(*) AS total,sum(status='pending') AS pending,sum(status='approved') AS approved FROM orders")
   ])
   return reply({categories:data[0].results,subcategories:data[1].results,products:data[2].results,orders:data[3].results,stats:{...data[4].results[0],...data[5].results[0]}})
  }
  if(!['POST','PUT','DELETE'].includes(method))return fail('Metode tidak tersedia.',405)
  if(req.headers.get('Origin')!==url.origin||req.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail('Permintaan ditolak.',403)
  const cap=admin?1200000:240000
  if(Number(req.headers.get('Content-Length')||0)>cap)return fail('Ukuran terlalu besar.',413)
  const raw=await req.text()
  check(raw.length<cap)
  const b=JSON.parse(raw)
  check(b&&typeof b==='object')
  const now=stamp()
  if(path==='/api/orders'&&method==='POST'){
   // Only a public, zero-price listing may grant access automatically.
   // Retries do not replace pending or previously approved orders.
   const id=num(b.product_id)
   if(automatic&&b.price!==0)return fail('Gunakan checkout Paymenku atau kredit.',409)
   const row=await sql(`INSERT INTO orders(user_id,product_id,price,status,created_at,updated_at)
    SELECT ?,id,price,CASE WHEN price=0 THEN 'approved' ELSE 'pending' END,?,? FROM products
    WHERE id=? AND status='published' AND price=? AND revision=?
    AND NOT EXISTS (SELECT 1 FROM invoice_items WHERE product_id=products.id AND user_id=? AND mode='live' AND reserved=1)
    ON CONFLICT(user_id,product_id) DO UPDATE SET price=excluded.price,status=excluded.status,created_at=excluded.created_at,updated_at=excluded.updated_at,decided_by=NULL
    WHERE orders.status='rejected' RETURNING id,status`,
    user.id,now,now,id,num(b.price,0),num(b.revision),user.id).first()
   if(row)return reply(row,201)
   const prev=await sql('SELECT id,status FROM orders WHERE user_id=? AND product_id=?',user.id,id).first()
   if(prev&&['approved','pending'].includes(prev.status))return reply(prev)
   return fail(prev?.status==='revoked'?'Akses telah dicabut. Hubungi admin.':'Produk berubah. Muat ulang halaman sebelum memesan.',409)
  }
  if(!admin)return missing()
  if(path==='/api/admin/import'&&method==='POST'){
   check(Array.isArray(b.rows)&&b.rows.length>0&&b.rows.length<=100,'Pilih 1–100 baris per impor.')
   const groups=new Set((await rows('SELECT id FROM subcategories')).map(p=>p.id))
   const positions=new Set((await rows('SELECT subcategory_id,position FROM products')).map(x=>x.subcategory_id+'-'+x.position))
   const prepared=[],errors=[]
   for(const [index,row] of b.rows.entries()){
    try{
     check(row&&typeof row==='object')
     const item=productFields(row,now)
     check(groups.has(item.subcategory_id),'ID subkategori tidak dikenal.')
     const slot=item.subcategory_id+'-'+item.position
     check(!positions.has(slot),'Nomor kartu sudah dipakai dalam subkategori.')
     positions.add(slot)
     prepared.push(item)
    }catch(e){errors.push({line:index+2,error:e instanceof InputError?e.message:'Data tidak valid.'})}
   }
   if(errors.length||b.preview===true)return reply({errors,valid:prepared.length,preview:prepared.map(({name,price,status})=>({name,price,status}))})
   check(b.confirm===true,'Konfirmasi impor diperlukan.')
   const keys=Object.keys(prepared[0])
   await db.batch(prepared.map(x=>sql('INSERT INTO products('+keys.join(',')+') VALUES('+keys.map(()=>'?').join(',')+')',...Object.values(x))))
   return reply({created:prepared.length},201)
  }
  if(path==='/api/admin/orders'&&method==='PUT'){
   if(b.status==='restore'){
    const r=await sql(`UPDATE orders SET status='approved',updated_at=?,decided_by=?
     WHERE id=? AND updated_at=? AND status='revoked' AND product_id IN (SELECT id FROM products WHERE status!='draft')
     AND (source_ref IS NULL OR EXISTS (SELECT 1 FROM invoices WHERE reference=orders.source_ref AND state='paid')) RETURNING id`,now,user.id,num(b.id),num(b.updated_at)).first()
    return r?reply(r):fail('Produk draf, sudah refund, atau status berubah.',409)
   }
   const next=b.status
   check(['approved','rejected','revoked'].includes(next))
   const updated=await sql(`UPDATE orders SET status=?,updated_at=?,decided_by=?
    WHERE id=? AND status=? AND updated_at=? AND (?<>'approved' OR product_id IN (SELECT id FROM products WHERE status='published' AND price=orders.price)) RETURNING id`,
    next,now,user.id,num(b.id),next==='revoked'?'approved':'pending',num(b.updated_at),next).first()
   return updated?reply(updated):fail('Status atau harga berubah. Periksa produk dan pesanan.',409)
  }
  const table=path.slice('/api/admin/'.length)
  if(!tables.includes(table))return missing()
  const id=method==='POST'?null:num(b.id)
  if(method==='DELETE'){
   const removed=await sql('DELETE FROM '+table+' WHERE id=?'+(table==='products'?' AND revision=?':'' )+' RETURNING id',id,...(table==='products'?[num(b.revision)]:[])).first()
   return removed?reply(removed):fail('Data berubah atau sudah dihapus. Muat ulang.',409)
  }
  const data={name:name(b.name),position:num(b.position,1,99999)}
  if(table==='categories'||table==='subcategories'){
   const key=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-')
   const same=await rows('SELECT id,name FROM '+table+(table==='subcategories'?' WHERE category_id=?':''),...(table==='subcategories'?[num(b.category_id)]:[]))
   check(!same.some(x=>x.id!==id&&key(x.name)===key(data.name)),'Nama atau tautan ini sudah digunakan.')
  }
  if(table==='subcategories'){
   data.category_id=num(b.category_id)
   data.format=field(b.format,70)
  }
  if(table==='products'){
   Object.assign(data,productFields(b,now,true))
   if(b.previews!==undefined){
    check(Array.isArray(b.previews)&&b.previews.length<=4,'Maksimal empat pratinjau tambahan.')
    const old=id?JSON.parse((await sql('SELECT previews FROM products WHERE id=?',id).first())?.previews||'[]'):[]
    data.previews=JSON.stringify(b.previews.map(v=>{
     if(Number.isSafeInteger(v))v=old[v]
     check(!!imageData(v),'Pratinjau tidak valid.')
     return v
    }))
   }
   if(b.thumbnail!==undefined)data.thumbnail=imageData(b.thumbnail)
  }
  const keys=Object.keys(data)
  const statement=id?'UPDATE '+table+' SET '+keys.map(k=>k+'=?').join(',')+(table==='products'?",revision=revision+1 WHERE id=? AND revision=? AND NOT EXISTS(SELECT 1 FROM invoice_items WHERE product_id=products.id AND reserved=1 AND mode='live')" :' WHERE id=?'):
   'INSERT INTO '+table+'('+keys.join(',')+') VALUES('+keys.map(()=>'?').join(',')+')'
  const result=await sql(statement+' RETURNING id',...Object.values(data),...(id?[id]:[]),...(id&&table==='products'?[num(b.revision)]:[])).first()
  return result?reply(result):fail(table==='products'?'Produk berubah atau masih dalam tagihan aktif. Periksa pesanan lalu muat ulang.':'Data berubah. Muat ulang.',409)
 }catch(e){
  if(e instanceof InputError)return fail(e.message,400)
  if(e instanceof SyntaxError)return fail('JSON tidak valid.',400)
  if(/UNIQUE constraint/i.test(e.message))return fail('Nama atau nomor kartu sudah dipakai.',409)
  if(/FOREIGN KEY constraint/i.test(e.message))return fail('Data masih terhubung. Pindahkan isinya atau arsipkan produk.',409)
  return fail('Perubahan tidak dapat diproses.',500)
 }
}
