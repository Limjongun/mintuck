// Local-only closed-loop load test. Uses synthetic buyers and disables outbound requests.
const {fixture}=require('./isolated.cjs')
const {randomUUID}=require('node:crypto')
const assert=require('node:assert/strict')
async function run(){
 const {db,request,close}=await fixture(100)
 const batch=async (name,total,concurrency,task)=>{
  let cursor=0
  const latency=[],statuses={}
  const start=performance.now()
  await Promise.all(Array.from({length:concurrency},async()=>{
   while(cursor<total){
    const index=cursor++,begin=performance.now()
    const res=await task(index)
    await res.arrayBuffer()
    statuses[res.status]=(statuses[res.status]||0)+1
    latency.push(performance.now()-begin)
   }
  }))
  const seconds=(performance.now()-start)/1000
  latency.sort((a,b)=>a-b)
  const p=x=>Math.round(latency[Math.ceil(x*total)-1])
  console.log(JSON.stringify({name,total,concurrency,statuses,rps:Math.round(total/seconds),p50:p(.5),p95:p(.95),p99:p(.99)}))
  return statuses
 }
 try{
  const paths=['catalog','auth/session','billing','library?history=1','profile','notifications','favorites','downloads','health','tickets']
  const mixed=n=>request(paths[(n+Math.floor(n/100))%paths.length],n%100+1)
  for(const c of [10,40,100]){
   const s=await batch('read',1000,c,mixed)
   assert.equal(s[200],1000)
  }
  const write=await batch('favorites',500,40,n=>request('favorites',n%100+1,{id:Math.floor(n/100)+1,active:true}))
  assert.equal(write[200],500)
  const payload=()=>({mode:'live',method:'credit',items:[{id:1,revision:1,price:1000}],key:randomUUID()})
  const purchases=Array.from({length:100},payload)
  const buy=await batch('credit-with-retry',200,40,n=>request('billing/checkout',1+Math.floor(n/2),purchases[Math.floor(n/2)]))
  assert.equal(buy[200],200)
  const download=await batch('download',100,25,n=>request('download/1',n+1))
  assert.equal(download[200],100)
  const totals=await db.prepare(`SELECT (SELECT count(*) FROM orders WHERE status='approved') AS access,
   (SELECT count(*) FROM credit_log WHERE event='spend') AS spend,
   (SELECT count(*) FROM receipts WHERE method='credit') AS invoices,
   (SELECT count(*) FROM downloads WHERE result='served') AS downloads,
   (SELECT count(*) FROM favorites) AS favorites,
   (SELECT count(*) FROM (SELECT user_id FROM credit_log GROUP BY user_id HAVING sum(delta)=50)) AS balances`).first()
  assert.deepEqual(totals,{access:100,spend:100,invoices:100,downloads:100,favorites:500,balances:100})
  console.log('consistency',JSON.stringify(totals))
 }finally{await close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
