/* Google identity is server-verified. Email forms are local demonstrations. */
const authErrors=new Map([
 ['cancelled','Login Google dibatalkan. Kamu bisa mencoba lagi.'],
 ['expired','Sesi masuk telah berakhir. Silakan mulai lagi.'],
 ['unavailable','Login Google belum tersedia. Coba lagi nanti.'],
 ['exchange','MintTuck belum bisa terhubung ke Google. Coba lagi sebentar.'],
 ['client','Google menolak konfigurasi aplikasi. Hubungi pengelola MintTuck.'],
 ['grant','Kode dari Google sudah tidak berlaku. Mulai lagi dari tombol di bawah.'],
 ['identity','Identitas akun Google belum bisa diverifikasi. Silakan masuk lagi.'],
 ['storage','Sesi belum bisa disimpan. Coba lagi sebentar.'],
 ['failed','Login Google gagal. Silakan coba lagi.']
])
const serverAuth=location.origin==='https://minttuck.ekoalem55.workers.dev'||['localhost','127.0.0.1'].includes(location.hostname)
let sessionCheck=0
function setUser(user){
 const changed=googleUser?.id!==user?.id
 googleUser=user
 if(user)session(false)
 if(changed){
  const opening=modal.open&&user?.role==='admin'&&document.querySelector('#advanceStudio')?.dataset.generator
  if(opening)Advance.open(get(opening))
  else if(modal.open)modal.close()
  state=loadState()
  if(user)loadFavorites()
  if(user&&state.bag.some(id=>String(id).startsWith('real-'))){
   fetch('/api/library',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
    if(!data||googleUser?.id!==user.id)return
    const owned=new Set(data.orders.filter(o=>o.status==='approved').map(o=>'real-'+o.product_id))
    state.bag=state.bag.filter(id=>!owned.has(id));save();render()
   }).catch(()=>{})
  }
  render()
 }
 displayAccount()
 if(user&&page)go('home',true)
}
async function syncUser(){
 if(!serverAuth)return
 const check=++sessionCheck
 try{
  const res=await readStore('/api/auth/session')
  if(!res.ok)return
  const {user}=await res.json()
  if(check===sessionCheck)setUser(user)
 }catch{}
}
async function signOut(b){
 b.disabled=true
 ++sessionCheck
 if(googleUser){
  try{
   const res=await fetch('/api/auth/logout',{method:'POST'})
   if(!res.ok)throw Error()
  }catch{b.disabled=false;notify('Gagal keluar. Periksa koneksi dan coba lagi.');return}
 }
 modal.close();session(false);clearFlow();setUser(null);go('login')
}
const access=$('#access'),authCard=$('#authCard')
let mockSession=false,alias='',flow={},page='',ticker=0,otpExpires=0,cooldown=0,mockPin=''
const routes=['login','register','forgot','verify','reset','registered','changed']
function demoActive(){try{return mockSession||sessionStorage.getItem('mt-demo')==='1'||localStorage.getItem('mt-demo')==='1'}catch{return mockSession}}
function demoName(){return alias||'Pengguna MintTuck'}
function displayAccount(){
 const entry=$('#entry'),active=!!googleUser||demoActive()
 entry.classList.toggle('logged',active)
 entry.innerHTML=active?esc((googleUser?.name||demoName()).split(/\s+/).slice(0,2).map(v=>v[0]).join('').toUpperCase()):icon('UserRound')+'<span>Masuk</span>'
 entry.setAttribute('aria-label',googleUser?'Akun Google':active?'Akun demo':'Masuk')
}
function session(active,persist=false){
 mockSession=active
 try{
  localStorage.removeItem('mt-demo');sessionStorage.removeItem('mt-demo')
  if(active)(persist?localStorage:sessionStorage).setItem('mt-demo','1')
 }catch{}
 if(!active)alias=''
 displayAccount()
}
function clearFlow(){flow={};mockPin='';otpExpires=0;cooldown=0;clearInterval(ticker)}
function go(route,replace=false){
 if(replace){history.replaceState(null,'','#'+route);if(route==='home')routeCatalog();routeAuth()}
 else if(location.hash==='#'+route)routeAuth()
 else location.hash=route
}
function finish(name,remember){
 alias=name||'Pengguna MintTuck'
 session(true,remember);clearFlow();go('home',true);notify('Kamu masuk dalam mode demo.')
}
const brandG='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285f4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.33v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.1z"/><path fill="#34a853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#fbbc05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88z"/><path fill="#ea4335" d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.54 10.54 0 0 0 12 1a11 11 0 0 0-9.82 6.06L5.84 9.9C6.71 7.29 9.14 5.36 12 5.36z"/></svg>'
function field(id,label,type,ic,placeholder,value=''){
 const pass=type==='password'
 return '<div class="authfield"><div class="labelrow"><label for="'+id+'">'+label+'</label></div><div class="fieldbox">'+icon(ic)+'<input id="'+id+'" type="'+type+'" placeholder="'+placeholder+'" autocomplete="'+(pass?'new-password':'off')+'" autocapitalize="'+(id==='fullName'?'words':'none')+'" spellcheck="false" value="'+esc(value)+'" aria-describedby="'+id+'Error" required maxlength="'+(pass?128:id==='fullName'?60:254)+'">'+(pass?'<button class="toggle-pass" type="button" data-auth="eye" aria-label="Tampilkan '+label.toLowerCase()+'" aria-pressed="false">'+icon('Eye')+'</button>':'')+'</div><div class="autherr" id="'+id+'Error" aria-live="polite"></div></div>'
}
const heading=(t,s)=>'<h1 id="authHeading" tabindex="-1">'+t+'</h1><p class="intro">'+s+'</p>'
const submit=t=>'<button type="submit" class="authsubmit">'+t+'</button>'
const link=(route,t)=>'<a href="#'+route+'" class="link">'+t+'</a>'
const back=(route,t)=>'<a href="#'+route+'" class="aux">'+icon('ChevronLeft')+t+'</a>'
const badge=(i,ok=false)=>'<div class="authbadge '+(ok?'ok':'')+'">'+icon(i)+'</div>'
const demoHint=()=>'<div class="demo-note"><span><strong>Demo email</strong><br>Gunakan data fiktif.</span><button type="button" class="link" data-auth="sample">Isi data contoh</button></div>'
const emailField=()=>field('loginEmail','Email','email','Mail','nama@contoh.com',flow.email||'')
const termsLink='<button type="button" class="link" data-auth="terms">Ketentuan</button> dan <button type="button" class="link" data-auth="privacy">Kebijakan Privasi</button>'
function passwords(){
 return field('pass','Kata sandi baru','password','Lock','Minimal 8 karakter')+
 '<div><div class="meter" aria-hidden="true"><b></b><b></b><b></b></div><div class="criteria" id="rules"><span>'+icon('Circle')+'8 karakter</span><span>'+icon('Circle')+'Huruf</span><span>'+icon('Circle')+'Angka</span></div></div>'+
 field('confirm','Konfirmasi kata sandi','password','Lock','Ulangi sandi')
}
function primary(signup){
 return '<h1 id="authHeading" tabindex="-1">'+(signup?'Buat akun':'Selamat datang')+'</h1>'+(flow.message?'<div class="demo-note" role="alert">'+esc(flow.message)+'</div>':'')+
 '<button class="google" data-auth="google">'+brandG+'Lanjutkan dengan Google</button><div class="authline">atau '+(signup?'daftar':'masuk')+' dengan email</div>'+demoHint()+
 '<form novalidate autocomplete="off">'+(signup?field('fullName','Nama lengkap','text','UserRound','Nama kamu',flow.name||''):'')+emailField()+
 (signup?passwords().replace('Kata sandi baru','Kata sandi')+'<div class="authfield"><div class="agree"><input id="agree" type="checkbox" required aria-label="Setujui ketentuan dan kebijakan privasi" aria-describedby="agreeError"><span>Saya menyetujui '+termsLink+'.</span></div><div class="autherr" id="agreeError" aria-live="polite"></div></div>':
 field('pass','Kata sandi','password','Lock','Kata sandi demo')+'<div class="between"><label class="agree"><input type="checkbox" id="remember">Ingat saya</label>'+link('forgot','Lupa kata sandi?')+'</div>')+
 submit(signup?'Buat akun':'Masuk')+'</form><p class="authswitch">'+(signup?'Sudah punya akun? '+link('login','Masuk'):'Belum punya akun? '+link('register','Daftar sekarang'))+'</p>'
}
function buildPage(){
 switch(page){
 case 'login':case 'register':return primary(page==='register')
 case 'forgot':return back('login','Kembali ke masuk')+badge('Mail')+heading('Lupa kata sandi?','Masukkan alamat email untuk melanjutkan ke verifikasi. Kode demo akan muncul di layar.')+'<form novalidate autocomplete="off">'+emailField()+submit('Dapatkan kode')+'</form>'+demoHint()
 case 'verify':return back(flow.from,'Ubah email')+badge('MailCheck')+heading('Verifikasi email','Masukkan kode 6 digit untuk <b>'+esc(flow.email)+'</b>.')+
 '<form novalidate autocomplete="off"><div class="authfield"><div class="labelrow"><label for="pin">Kode verifikasi</label><span id="expiry" class="note"></span></div><div class="codebox"><div class="slots" aria-hidden="true">'+('<span></span>'.repeat(6))+'</div><input id="pin" maxlength="6" autocomplete="off" inputmode="numeric" pattern="[0-9]{6}" aria-describedby="pinError" required></div><div class="autherr" id="pinError" aria-live="polite"></div></div>'+submit('Verifikasi kode')+'</form><div class="resend">Belum dapat kode?<button data-auth="send" id="again" class="link" disabled>Kirim ulang</button></div>'+
 '<div class="demo-note"><span>Kode demo <b class="sample-code" id="demoPin">'+mockPin+'</b><br>Tidak ada email yang dikirim.</span><button class="link" data-auth="fillcode">Isi kode</button></div>'
 case 'reset':return badge('KeyRound')+heading('Atur kata sandi','Buat kata sandi contoh untuk '+esc(flow.email)+'.')+'<form novalidate autocomplete="off">'+passwords()+submit('Simpan kata sandi')+'</form>'+demoHint()
 case 'registered':return badge('CircleCheckBig',true)+heading('Akun demo siap','Email contoh berhasil diverifikasi. Kamu bisa mencoba koleksi dan melihat riwayat di perangkat ini.')+'<button class="authsubmit" data-auth="start">Masuk ke MintTuck</button>'
 case 'changed':return badge('CircleCheckBig',true)+heading('Simulasi selesai','Alur atur ulang berhasil dicoba. Tidak ada kata sandi yang disimpan atau diubah.')+'<a class="authsubmit" href="#login">Kembali ke masuk</a>'

 }
}
function routeAuth(){
 let [route,query]=location.hash.slice(1).split('?')
 if(googleUser&&routes.includes(route))return go('home',true)
 if(!routes.includes(route)){
  const leaving=page!==''
  page='';clearFlow();access.hidden=true;$('#shop').hidden=false;document.body.classList.remove('auth-open')
  authCard.replaceChildren();document.title=browsing?(shelf?.name||(advanceMode?'Advance AI':aiMode?'AI Tools':digital?'Produk Digital':'Tools'))+' — MintTuck':'MintTuck — Minimarket Digital';displayAccount()
  if(leaving&&route!=='catalog')window.scrollTo({top:0,behavior:'instant'})
  return
 }
 if(modal.open)modal.close()
 if(route==='verify'&&(!mockPin||!flow.email))return go('login',true)
 if(route==='reset'&&(!flow.verified||flow.from!=='forgot'))return go('forgot',true)
 if(route==='registered'&&(!flow.verified||flow.from!=='register'))return go('register',true)
 if(route==='changed'&&!flow.changed)return go('login',true)
 if(['login','register','forgot'].includes(route)){
   flow={email:flow.email||'',name:flow.name||'',message:authErrors.get(new URLSearchParams(query).get('error'))};mockPin=''
   if(query)history.replaceState(null,'','#'+route)
 }
 clearInterval(ticker);page=route
 $('#shop').hidden=true;access.hidden=false;document.body.classList.add('auth-open')
 if(!$('#lockArt').hasAttribute('src'))$('#lockArt').src='access.webp'
 const register=page==='register'
 $('#pitchTitle').innerHTML=register?'Kumpulkan alat<br><span>favoritmu.</span>':'Satu akun.<br><span>Semua favoritmu.</span>'
 $('#pitchSub').textContent=register?'Dari olah PDF sampai desain jersey, temukan alat yang kamu butuhkan.':'Buka koleksi, cek riwayat, dan temukan lagi alat yang kamu pakai di MintTuck.'
 authCard.dataset.page=page;authCard.innerHTML=buildPage()
 document.title=({login:'Masuk',register:'Daftar'}[page]||$('#authHeading').textContent)+' — MintTuck'
 window.scrollTo({top:0,behavior:'instant'});$('#authHeading').focus({preventScroll:true})
 if(page==='verify'){pinDisplay();tick();ticker=setInterval(tick,500)}
 if($('#rules'))$('#pass').setAttribute('aria-describedby','rules passError')
}
function error(id,msg){
 const el=$('#'+id);if(!el)return
 el.setAttribute('aria-invalid',String(Boolean(msg)))
 el.closest('.fieldbox')?.classList.toggle('invalid',!!msg)
 $('#'+id+'Error').textContent=msg
}
function testPassword(v){return [v.length>=8,/\p{L}/u.test(v),/\d/.test(v)]}
function meter(){
 const tests=testPassword($('#pass').value)
 document.querySelectorAll('#rules span').forEach((e,i)=>{e.classList.toggle('pass',tests[i]);e.querySelector('svg').innerHTML=icons[tests[i]?'CircleCheck':'Circle']})
 const total=tests.filter(Boolean).length
 document.querySelectorAll('.meter b').forEach((b,i)=>b.classList.toggle('filled',i<total))
 $('.meter').classList.toggle('all',total===3)
}
function issue(){
 mockPin=String(Math.floor(100000+Math.random()*900000));otpExpires=Date.now()+300000;cooldown=Date.now()+30000
}
function tick(){
 const time=Math.max(0,Math.ceil((otpExpires-Date.now())/1000)),wait=Math.max(0,Math.ceil((cooldown-Date.now())/1000))
 $('#expiry').textContent=time?'Berlaku '+Math.floor(time/60)+':'+String(time%60).padStart(2,'0'):'Kedaluwarsa'
 $('#again').disabled=wait>0;$('#again').textContent=wait?'Kirim ulang ('+wait+' dtk)':'Kirim ulang'
 if(!time)clearInterval(ticker)
}
function pinDisplay(){
 const pin=$('#pin');pin.value=pin.value.replace(/\D/g,'').slice(0,6)
 document.querySelectorAll('.slots span').forEach((s,i)=>{s.textContent=pin.value[i]||'';s.classList.toggle('cursor',i===Math.min(5,pin.selectionStart??pin.value.length))})
}
authCard.addEventListener('input',e=>{
 const t=e.target;if(t.id==='pin')pinDisplay()
 if($('#'+t.id+'Error'))error(t.id,'')
 if(t.id==='pass'&&$('#rules')){meter();if($('#confirm').value===t.value)error('confirm','')}
})
authCard.addEventListener('keyup',e=>{if(e.target.id==='pin')pinDisplay()})
authCard.addEventListener('submit',e=>{
 e.preventDefault()
 let first=null
 const fieldError=(id,msg)=>{error(id,msg);if(msg&&!first)first=$('#'+id)}
 const email=$('#loginEmail')?.value.trim(),name=$('#fullName')?.value.trim(),pw=$('#pass')?.value
 if(name!==undefined)fieldError('fullName',name.length<2?'Masukkan nama minimal dua karakter.':'')
 if(email!==undefined)fieldError('loginEmail',!email?'Masukkan alamat email.':!$('#loginEmail').validity.valid||!/.+@.+\..+/.test(email)?'Contoh format email yang benar adalah nama@contoh.com.':'')
 if(pw!==undefined)fieldError('pass',!pw?'Masukkan kata sandi contoh.':page!=='login'&&!testPassword(pw).every(Boolean)?'Gunakan minimal 8 karakter, termasuk huruf dan angka.':'')
 if($('#confirm'))fieldError('confirm',!$('#confirm').value?'Ulangi kata sandi.':$('#confirm').value!==pw?'Kata sandi belum sama.':'')
 if($('#agree'))fieldError('agree',!$('#agree').checked?'Centang persetujuan untuk melanjutkan demo.':'')
 if(page==='verify')fieldError('pin',Date.now()>=otpExpires?'Kode sudah kedaluwarsa. Minta kode baru.':$('#pin').value.length!==6?'Masukkan enam digit.':$('#pin').value!==mockPin?'Kode tidak cocok. Periksa kembali kode demo.':'')
 if(first){first.focus();return}
 if($('#pass'))$('#pass').value=''
 if($('#confirm'))$('#confirm').value=''
 if(page==='login'){finish('Pengguna MintTuck',$('#remember').checked);return}
 if(page==='register'||page==='forgot'){
 flow={from:page,email,name};issue();go('verify');return
 }
 if(page==='verify'){flow.verified=true;mockPin='';go(flow.from==='register'?'registered':'reset',true);return}
 if(page==='reset'){flow.changed=true;flow.verified=false;go('changed',true)}
})
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-auth]')
 if(e.target.closest('a[href="#forgot"]')&&$('#loginEmail'))flow.email=$('#loginEmail').value.trim()
 if(!b)return
 switch(b.dataset.auth){
 case 'eye':{
 const t=b.previousElementSibling,visible=t.type==='password';t.type=visible?'text':'password'
 b.setAttribute('aria-pressed',String(visible));b.setAttribute('aria-label',(visible?'Sembunyikan ':'Tampilkan ')+t.labels[0].textContent.toLowerCase());b.innerHTML=icon(visible?'EyeOff':'Eye');t.focus();break}
 case 'google':
  if(!serverAuth){notify('Buka MintTuck di Workers untuk masuk dengan Google.');break}
  location.assign('/api/auth/google');break
 case 'sample':{
 const values={fullName:'Nara Putri',loginEmail:'demo@example.com',pass:'Contoh2026!',confirm:'Contoh2026!'}
 for(const [id,v] of Object.entries(values)){let t=$('#'+id);if(t){t.value=v;t.dispatchEvent(new Event('input',{bubbles:true}))}}
 break}
 case 'fillcode':$('#pin').value=mockPin;pinDisplay();error('pin','');$('#pin').focus();break
 case 'send':if(Date.now()>=cooldown){issue();routeAuth();notify('Kode demo baru siap digunakan.')}break
 case 'start':finish(flow.name,false);break
 case 'logout':signOut(b);break
 case 'terms':show('Ketentuan','<p>Masuk dengan Google akan membuat akun saat pertama kali digunakan. Pendaftaran email, kartu contoh dan paket alat hanya simulasi. Produk terbit dapat ditagihkan melalui Paymenku saat aktif. Kredit hanya dapat dipakai di MintTuck dan tidak dapat diuangkan.</p><p>Gunakan hanya berkas yang berhak kamu proses. Simpan hasil sebelum menutup alat.</p>'+button('Kembali','close'));break
 case 'privacy':show('Privasi','<p>Saat kamu masuk melalui Google, MintTuck menyimpan ID Google, nama, email terverifikasi, dan waktu masuk di Cloudflare D1. Cookie sesi berlaku tujuh hari atau sampai kamu keluar.</p><p>Pesanan, akses produk, tagihan dan mutasi kredit tersimpan di server. Saat membuat tagihan Paymenku, kami mengirim nama, email, kanal, nominal dan referensi transaksi ke Paymenku.</p><p>Bookmark, catatan kas dan transaksi contoh tetap tersimpan secara lokal setelah keluar. Hapus data situs untuk membersihkannya dari perangkat. Form email hanya untuk demo. Gunakan data fiktif.</p>'+button('Kembali','close'));break
 case 'help':show('Bantuan akun','<p>Pilih <b>Lanjutkan dengan Google</b> untuk membuat akun atau masuk. Untuk keluar, pilih inisial di kanan atas toko lalu Keluar.</p><p>Untuk mencoba demo email, pilih Isi data contoh. Kode verifikasi akan tampil di layar.</p>'+button('Kembali','close'));break

 }
})
window.addEventListener('hashchange',routeAuth)
window.addEventListener('storage',displayAccount)
window.addEventListener('pagehide',()=>{if(page){clearFlow();authCard.replaceChildren()}})
window.addEventListener('pageshow',e=>{if(e.persisted){routeAuth();syncUser()}})
routeAuth()

const sessionReady=syncUser()
if(serverAuth&&!location.pathname.endsWith('/qa.html')){
 const update=()=>refreshCatalog().catch(()=>notify('Tidak dapat memuat pembaruan katalog.'))
 update()
 window.addEventListener('online',()=>{syncUser();if(!catalogReady)update()})
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncUser()})
