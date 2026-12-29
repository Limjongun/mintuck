// Original reference IDs remain stable for bookmarks. Order is independent of ID.
const printCategory='Print & Fashion'
const printSections=['Pakaian','Jersey & motif','Banner & promosi','Undangan & acara','Stiker & kemasan','Cetak usaha','Suvenir']
const printRows=[
 // Product number, section, name, aliases, example, format, cover type, cover label.
 [55,1,'Template jersey','Jersey templates futsal sepak bola sublimasi','Mockup depan dan belakang jersey tim dengan nama dan nomor','SVG','jersey','ATLAS'],
 [56,2,'Desain banner','Banner designs spanduk warung toko horizontal','Spanduk promosi kedai kopi horizontal 3 × 1 meter','SVG','banner','Kopi Pagi'],
 [57,3,'Undangan pernikahan','Wedding invitation cetak nikah kondangan','Kartu undangan satu sisi dengan nama, tanggal, dan lokasi resepsi','SVG','invite','Ayu & Dimas'],
 [58,4,'Stiker kemasan','Product stickers label makanan minuman','Stiker bulat untuk segel kemasan makanan ringan','CDR · PDF','seal','Kriuk'],
 [59,5,'Menu restoran','Restaurant menus daftar harga kafe','Daftar menu dua sisi dengan kategori dan harga','AI · PDF','paper','Menu'],
 [60,6,'Desain tote bag','Tote bags tas kanvas sablon','Ilustrasi sablon satu warna untuk tas kanvas','SVG · PDF','bag','Taman'],
 [61,0,'Desain hoodie','Hoodie designs jaket sweater distro','Grafis dada dan punggung untuk hoodie komunitas','PSD · SVG','tee','NORTH'],
 [62,0,'Seragam kerja','Work uniforms wearpack kemeja pdh pdl','Kemeja lapangan dengan posisi logo, saku, dan bordir nama','CDR · PDF','tee','CREW'],
 [63,0,'Kaos polo','Polo shirt designs kerah','Pola warna kerah, lengan, dan logo tim usaha','AI · PDF','tee','CLUB'],
 [64,0,'Desain jaket','Jacket designs bomber varsity','Jaket varsity dengan monogram dan emblem angkatan','CDR · AI','tee','BASE'],
 [65,0,'Desain topi','Cap embroidery trucker bordir','Emblem untuk panel depan topi dan bordir samping','SVG · PDF','seal','FIELD'],
 [66,0,'Desain apron','Apron designs celemek','Tata letak logo dan nama barista pada celemek','AI · PDF','bag','Kedai'],
 [67,1,'Jersey sepeda','Cycling jersey bike gowes','Pola garis bahu dan panel saku belakang untuk tim sepeda','CDR · AI','jersey','VELO'],
 [68,1,'Jersey basket','Basketball jersey singlet','Desain tanpa lengan dengan nomor depan dan belakang','AI · PDF','jersey','HOOPS'],
 [69,1,'Jersey esports','Gaming jersey esport squad','Pola geometris dan ruang penempatan sponsor tim','PSD · AI','jersey','NEXUS'],
 [70,1,'Motif batik','Batik patterns repeat kain','Motif berulang untuk kain seragam dan panel kemeja','SVG · CDR','pattern','Batik'],
 [71,1,'Motif hijab','Scarf textile patterns jilbab kerudung','Motif pinggir simetris untuk hijab segi empat','AI · TIFF','pattern','Flora'],
 [72,1,'Pola sublimasi','Sublimation seamless pattern printing tekstil','Pola abstrak tanpa sambungan untuk kain olahraga','SVG · EPS','pattern','Orbit'],
 [73,2,'X-banner','Standing banner vertikal stand','Promosi acara dengan bidang cetak 60 × 160 cm','CDR · PDF','stand','Expo'],
 [74,2,'Roll-up banner','Roll banner standing gulung','Profil usaha dan produk unggulan untuk stan pameran','AI · PDF','stand','Studio'],
 [75,2,'Baliho & billboard','Outdoor advertising reklame papan iklan','Iklan luar ruang dengan judul besar dan kontak','CDR · PDF','wide','Festival'],
 [76,2,'Poster promosi','Promotional posters cetak a3','Poster A3 untuk pembukaan gerai dan penawaran khusus','PSD · PDF','social','Buka!'],
 [77,2,'Brosur lipat','Trifold brochure pamflet','Brosur enam panel untuk profil layanan dan harga','AI · PDF','paper','Trifold'],
 [78,2,'Flyer & selebaran','Flyers pamflet leaflet','Selebaran A5 untuk promosi toko dan kupon diskon','CDR · PDF','social','Sale'],
 [79,3,'Undangan ulang tahun','Birthday party invitations anak','Kartu undangan pesta anak dengan tema luar angkasa','Canva · PDF','card','Party'],
 [80,3,'Undangan khitanan','Circumcision invitation sunatan','Undangan keluarga dengan denah dan susunan acara','CDR · PDF','paper','Syukuran'],
 [81,3,'Undangan tasyakuran','Thanksgiving invitation aqiqah pengajian','Undangan lipat untuk syukuran atau aqiqah','DOCX · PDF','card','Syukur'],
 [82,3,'Backdrop acara','Stage background photobooth wisuda seminar','Latar panggung seminar dengan area logo penyelenggara','AI · PDF','wide','Summit'],
 [83,3,'Tiket & kupon','Event tickets voucher karcis','Tiket bernomor dengan potongan untuk panitia','CDR · PDF','card','Admit One'],
 [84,3,'Sertifikat & piagam','Certificates penghargaan lomba','Piagam peserta dengan kolom nama dan tanda tangan','DOCX · PDF','paper','Award'],
 [85,4,'Label botol','Bottle labels stiker minuman','Label melingkar dengan komposisi dan varian rasa','CDR · PDF','card','Lemon'],
 [86,4,'Stiker die-cut','Kiss cut stickers cutting vinyl','Lembar stiker dengan kontur potong tiap ilustrasi','SVG · PDF','art','Cut Kit'],
 [87,4,'Dus kemasan','Box packaging dieline pola pisau','Pola dus lipat dengan garis potong, lipat, dan lem','AI · PDF','box','Parcel'],
 [88,4,'Desain standing pouch','Pouch packaging snack ziplock','Panel depan dan belakang kemasan camilan','PSD · AI','bag','Crisp'],
 [89,4,'Hang tag pakaian','Clothing tags label baju harga','Label gantung dengan ukuran dan petunjuk perawatan','CDR · PDF','tag','Studio'],
 [90,4,'Paper bag','Paper shopping bag kantong kertas','Pola tas belanja kertas dengan panel samping dan alas','AI · PDF','bag','Store'],
 [91,5,'Kop surat & amplop','Letterhead envelopes stationery','Identitas surat A4 dan amplop bisnis yang serasi','DOCX · PDF','paper','Surat'],
 [92,5,'Nota & faktur','Invoices receipt kuitansi ncr bon','Nota rangkap dengan nomor urut, rincian barang, dan total','XLSX · PDF','sheet','Invoice'],
 [93,5,'ID card & lanyard','Employee badge kartu panitia tali id','Kartu identitas pegawai dan pola tali gantungan','CDR · PDF','tag','Staff'],
 [94,5,'Kalender cetak','Desk wall calendar meja dinding','Kalender meja bulanan dengan ruang promosi usaha','AI · PDF','plan','Calendar'],
 [95,5,'Katalog produk','Product catalog booklet company profile','Tata letak katalog cetak dengan foto, SKU, dan harga','INDD · PDF','book','Lookbook'],
 [96,6,'Desain mug','Mug wrap gelas sublimasi','Grafis memanjang untuk sisi kiri dan kanan cangkir','PNG · SVG','mug','Kopi'],
 [97,6,'Desain tumbler','Tumbler wrap botol minum','Pola melingkar dengan area personalisasi nama','AI · SVG','pattern','Ripple'],
 [98,6,'Gantungan kunci','Acrylic keychain akrilik','Ilustrasi dua sisi dengan batas potong dan lubang ring','SVG · PDF','tag','Keys'],
 [99,6,'Pin & magnet','Button badge magnets pin kulkas','Desain lingkaran dengan area lipatan tepi pin','CDR · PDF','seal','Smile'],
 [100,6,'Desain notebook','Notebook cover buku agenda sampul','Sampul buku catatan dengan ruang jilid spiral','AI · PDF','book','Notes']
]
const printLead=[40,55,56,57,58,59,60,31]
const printProducts=printRows.map(([number,group,name,en,sub,format,style,cover])=>({
 id:'dp'+number,number,digital:true,name,en,sub,format,style,cover,cat:printCategory,section:printSections[group]
}))
function includePrintProducts(originals){
 const byNumber=new Map([...originals,...printProducts].map(p=>[p.number,p]))
 for(const [n,group] of [[40,0],[31,5],[38,6]]){
  const p=byNumber.get(n)
  p.cat=printCategory
  p.section=printSections[group]
 }
 Object.assign(byNumber.get(40),{format:'SVG',sub:'Grafis pegunungan dua warna untuk sablon kaos gelap',cover:'PUNCAK'})
 const list=[...byNumber.values()]
 for(const p of list.filter(p=>p.section)){
  p.ic=['Shirt','Shirt','Image','Mail','Package','FileText','Star'][printSections.indexOf(p.section)]
  p.tags=[p.tags,p.section,p.en,p.format,p.number,'D'+p.number,'percetakan cetak print and fashion printing'].join(' ')
 }
 return [...printLead.map(n=>byNumber.get(n)),...list.filter(p=>!printLead.includes(p.number))]
}

const printSamples={
 40:['kaos','26 × 30 cm · Latar transparan untuk kain gelap'],
 55:['jersey','Tampak depan dan belakang · Mockup, tanpa pola potong'],
 56:['banner','3 × 1 m · Ganti nama usaha dan jam buka'],
 57:['undangan','A5 · Ganti nama, tanggal, dan lokasi acara']
}
function sampleCover(p){
 const file=printSamples[p.number][0]
 const src='print/'+file+'.svg'
 const img='<img src="'+src+'" alt="">'
 let preview=img
 if(file==='kaos')preview='<svg viewBox="0 0 300 168" aria-hidden="true"><path fill="#232237" d="M127 12Q150 30 173 12L214 24 244 63 207 86 197 71V155H103V71L93 86 56 63 86 24Z"/><path d="M127 12Q150 43 173 12M106 147H194" stroke="#474760" stroke-width="2" fill="none"/><image href="'+src+'" x="115" y="42" width="70" height="86"/></svg>'
 return '<span class="product-cover sample sample-'+file+'">'+preview+'</span>'
}
function sampleDetails(p){
 const [file,note]=printSamples[p.number]
 return '<p class="sample-note">'+note+'. Teks dapat disunting di aplikasi vektor. Periksa font, ukuran, dan warna sebelum dicetak.</p>'+
 '<a class="action green" href="print/'+file+'.svg" download="minttuck-'+file+'.svg">'+icon('Download')+'Unduh contoh SVG</a>'
}
