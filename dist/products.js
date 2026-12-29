// The reference number is stable, independent of the category and sort order.
const digitalGroups=[
 ['Belajar & AI','BookOpen'],
 ['Produktivitas','Calendar'],
 ['Foto, video & audio','Headphones'],
 ['Web & UI','CodeXml'],
 ['Karier','FileText'],
 ['Bisnis','Wallet'],
 ['Pemasaran','ChartNoAxesCombined'],
 ['Desain & aset','Palette'],
 ['Anak & acara','Star'],
 ['Gaya hidup','Sparkles']
]
// Group, label, original searchable name, example, format, illustration, cover title.
const digitalProducts=includePrintProducts([
 [0,'E-book','Ebooks','Panduan foto produk dengan kamera HP','PDF · EPUB','book','Studio Saku'],
 [0,'Buku latihan','Workbooks','Latihan menulis dari ide sampai draf pertama','PDF interaktif','paper','Ruang Kata'],
 [1,'Planner cetak','Printable planners','Agenda mingguan dengan tiga prioritas harian','PDF A4 · A5','plan','Weekly'],
 [1,'Template Notion','Notion templates','Dasbor proyek, tugas, dan tenggat tim','Notion','screen','Workspace'],
 [1,'Spreadsheet','Spreadsheets','Rekap pemasukan dan pengeluaran toko','XLSX · Google Sheets','sheet','Cash Flow'],
 [1,'Jurnal digital','Journals','Catatan suasana hati dan refleksi malam','PDF · Goodnotes','book','Refleksi'],
 [0,'Kursus online','Online courses','Kelas dasar menyunting video pendek','Video · Modul','video','Frame 01'],
 [0,'Keanggotaan & langganan','Memberships & subscriptions','Klub belajar dengan materi baru tiap bulan','Akses berkala','card','Club Pass'],
 [2,'Stok foto','Stock photos','Koleksi foto suasana meja kerja minimalis','JPG · RAW','photo','Still Life'],
 [2,'Stok video','Stock videos','Klip suasana kota untuk transisi video','MP4 · MOV','video','City Walk'],
 [2,'Stok musik','Stock music','Musik latar untuk vlog perjalanan','WAV · MP3','audio','Day Trip'],
 [2,'Paket efek suara','Sound effects packs','Bunyi klik, notifikasi, dan transisi antarlayar','WAV · ZIP','wave','Click Kit'],
 [2,'Audio meditasi','Meditation tracks','Panduan relaksasi dengan suasana hujan','MP3 · WAV','audio','Gerimis'],
 [3,'Template website','Website templates','Portofolio kreator dengan galeri proyek','HTML · CSS','screen','Folio'],
 [1,'Buku rencana target','Goal-setting workbooks','Peta sasaran 90 hari dan evaluasi mingguan','PDF','plan','90 Days'],
 [9,'Kartu afirmasi','Affirmation cards','Kalimat pengingat untuk memulai hari','PNG · PDF','card','Hari Ini'],
 [8,'Halaman mewarnai','Coloring pages','Ilustrasi hewan laut bergaris tebal','PDF cetak','paper','Ocean'],
 [8,'Lembar aktivitas anak',"Children’s activity sheets",'Permainan mencocokkan bentuk dan angka','PDF A4','paper','Playtime'],
 [8,'Materi belajar di rumah','Homeschooling printables','Kartu baca suku kata dan latihan berhitung','PDF cetak','card','Belajar'],
 [4,'Panduan menulis CV','Resume-writing guides','Cara merangkum pengalaman magang dan proyek','PDF','book','Karier'],
 [5,'Panduan usaha sampingan','Side hustle guides','Langkah membuka jasa desain pertama','PDF · EPUB','book','Mulai'],
 [4,'Template kontrak freelance','Freelancing contract templates','Contoh ruang lingkup kerja, revisi, dan termin','DOCX · Google Docs','paper','Kontrak'],
 [5,'Template dokumen hukum','Legal document templates','Contoh perjanjian kerahasiaan usaha','DOCX','paper','Dokumen'],
 [5,'Materi coaching bisnis','Business coaching materials','Latihan menentukan segmen pelanggan','PPTX · PDF','screen','Growth'],
 [6,'Template pin lead magnet','Lead magnets Pin templates','Pin promosi untuk membagikan panduan gratis','Canva · PNG','social','Free Guide'],
 [1,'Papan visi digital','Digital vision boards','Kolase target pribadi dan inspirasi tahunan','Canva · PNG','photo','Vision'],
 [0,'Koleksi prompt AI','AI-generated prompts','Prompt untuk riset ide dan kalender konten','TXT · Notion','screen','Prompt Lab'],
 [3,'Template landing page','Landing page templates','Halaman penawaran dengan tombol pemesanan','HTML · CSS','screen','Launch'],
 [4,'Template CV','Resume templates','CV satu kolom untuk lulusan baru','DOCX · PDF','paper','Resume'],
 [4,'Template surat lamaran','Cover letter templates','Surat lamaran untuk program magang','DOCX · Google Docs','paper','Letter'],
 [5,'Template kartu nama','Business card templates','Kartu dua sisi dengan ruang kode QR','AI · PDF','card','Studio K.'],
 [6,'Template konten sosial','Social media post templates','Carousel edukasi dan pengumuman promo','Canva · PSD','social','Social Kit'],
 [6,'Template pin Pinterest','Pinterest pin templates','Pin vertikal untuk mengarahkan pembaca ke blog','Canva · PNG','social','Pin It'],
 [6,'Template Instagram Story','Instagram story templates','Cerita vertikal untuk peluncuran koleksi baru','Canva · PSD','social','New Drop'],
 [6,'Template video TikTok','TikTok video templates','Urutan klip pembuka, demo, dan ajakan beli','CapCut · MP4','video','Short Cut'],
 [6,'Template email marketing','Email marketing templates','Email sambutan dan penawaran pelanggan baru','HTML · TXT','screen','Newsletter'],
 [7,'Template Canva','Canva templates','Kit visual untuk katalog menu kedai kopi','Canva','social','Kopi Pagi'],
 [7,'Grafis print-on-demand','Print-on-demand graphics','Motif untuk tote bag dan mug','PNG · SVG','art','Everyday'],
 [7,'SVG & clipart','SVG & clipart designs','Elemen botani untuk label dan kemasan','SVG · PNG','art','Botanica'],
 [7,'Desain kaos','T-shirt designs','Grafis tipografi untuk sablon kaos','SVG · PNG','tee','WAVE'],
 [7,'Template mockup','Mockup templates','Pratinjau desain kemasan produk','PSD','card','Brand Kit'],
 [7,'Stiker digital','Digital stickers','Paket stiker warna-warni untuk jurnal','PNG transparan','art','Good Day'],
 [7,'Brush Procreate','Procreate brushes','Kuas tekstur pensil dan cat air','BRUSHSET','art','Soft Ink'],
 [2,'Preset Lightroom','Lightroom presets','Warna hangat untuk foto luar ruangan','XMP · DNG','photo','Sunset'],
 [2,'Action Photoshop','Photoshop actions','Langkah otomatis untuk efek foto analog','ATN','photo','Film Lab'],
 [3,'Ikon & UI kit','Icons & UI kits','Komponen tombol, navigasi, dan formulir','Figma · SVG','screen','UI Library'],
 [5,'Template presentasi','Presentation templates','Slide proposal kerja sama dan profil usaha','PPTX · Google Slides','screen','Pitch Deck'],
 [8,'Undangan digital','Digital invitations','Undangan ulang tahun untuk dibagikan via chat','PNG · MP4','card','Celebrate'],
 [8,'Planner pernikahan','Wedding planning printables','Daftar tamu, anggaran, dan jadwal vendor','PDF cetak','plan','Our Day'],
 [8,'Paket cetak baby shower','Baby shower printables','Kartu ucapan, permainan, dan label bingkisan','PDF cetak','card','Hello Baby'],
 [9,'Planner menu','Meal planners','Menu tujuh hari dan daftar belanja','PDF · XLSX','plan','Meal Plan'],
 [9,'Panduan kebugaran','Fitness guides','Panduan mencatat latihan dan progres pribadi','PDF · Video','book','Move'],
 [9,'Pelacak kebiasaan','Habit trackers','Tabel rutinitas pagi dan malam selama 30 hari','PDF · Notion','sheet','Daily'],
 [7,'Font','Fonts','Keluarga huruf untuk judul poster dan identitas merek','OTF · TTF · WOFF2','type','Aa']
].map(([group,name,en,sub,format,style,cover],index)=>{
 const [cat,ic]=digitalGroups[group],number=index+1
 return {id:'dp'+number,digital:true,number,cat,ic,name,sub,format,style,cover,en,
   tags:[en,format,cover,number,String(number).padStart(3,'0'),'D'+String(number).padStart(2,'0')].join(' ')}
}))

// Lightweight, original vector covers for product types. No asset downloads.
function productCover(p){
 if(printSamples[p.number])return sampleCover(p)
 const [bg,color,ink,accent]=[
  ['#e4ddff','#7549e5','#28175d','#d7fc47'],['#ffdfd7','#ff7759','#512430','#fff09e'],
  ['#cee5ff','#3875db','#11316b','#cbf6ff'],['#daf1c9','#9bd259','#1e4633','#faf689'],
  ['#e1e2f9','#5655c7','#24215c','#ffa897'],['#f8dfef','#dd5893','#5d2043','#ffefba']
 ][(p.number-1)%6]
 const text=(x,y,size,label,fill=ink)=>'<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-size="'+size+'" font-weight="700" letter-spacing="-.045em">'+label+'</text>'
 const rect=(x,y,w,h,c,r=2)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>'
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 const flower=(x,y,r)=>'<g transform="translate('+x+' '+y+') scale('+r/40+')">'+repeat(12,i=>'<ellipse rx="9" ry="24" cy="-16" fill="'+accent+'" transform="rotate('+i*30+')"/>')+'<circle r="12" fill="'+ink+'"/></g>'
 const wave=repeat(29,i=>{let h=8+Math.abs(Math.sin((i+p.number)*.52)*Math.cos(i*.28))*46;return rect(67+i*6,82-h/2,3,h,i<16?accent:bg)})
 let art,turn=(p.number%2?-6:5)
 switch(p.style){
 case 'book':
  art=rect(94,16,112,143,6===p.number?ink:color,6)+rect(98,145,108,11,'#fff',5)+rect(96,12,111,137,color,4)+rect(100,12,4,137,ink)+text(113,35,7,'MINTTUCK     /     VOL. '+p.number,bg)+text(112,56,15,p.cover,'white')+flower(157,102,38);break
 case 'paper':case 'plan':case 'sheet':
  art='<g transform="rotate(-11 150 85)">'+rect(78,22,136,128,color,5)+'</g>'+rect(86,16,132,132,'white',5)+text(99,43,17,p.cover)+rect(99,51,105,2,color)
  if(p.style==='paper')art+=repeat(5,i=>rect(99,65+i*14,10,10,i===0?color:bg)+rect(116,66+i*14,48+(i%3)*14,3,ink)+rect(116,72+i*14,84,2,bg))
  else art+=repeat(35,i=>rect(99+(i%7)*15,63+Math.floor(i/7)*15,12,12,(i+p.number)%5?bg:color))+repeat(8,i=>rect(99+i*15,10,4,14,ink))
  turn=6;break
 case 'screen':
  art=rect(49,22,202,123,ink,9)+rect(53,26,194,115,'white',6)+rect(53,26,194,16,bg,5)+repeat(3,i=>rect(60+i*7,32,4,4,color))+rect(61,51,178,81,bg,4)+text(71,84,16,p.cover)+rect(72,94,64,3,'white')+rect(72,106,36,11,ink,6)+rect(166,56,68,71,color,5)+flower(200,91,28);turn=-4;break
 case 'audio':case 'wave':
  art=rect(49,31,202,106,ink,13)+text(67,53,13,p.cover,'white')+wave+rect(67,118,166,3,color)+rect(67,118,94,3,accent);break
 case 'video':case 'photo':
  art=rect(57,22,186,124,'white',8)+rect(64,29,172,90,color,5)+'<circle cx="182" cy="58" r="21" fill="'+accent+'"/><path d="M64 104L113 60 176 119H64Z" fill="'+bg+'"/><path d="M90 119L159 74 201 93 236 63V119Z" fill="'+ink+'"/>'+text(67,137,11,p.cover)
  if(p.style==='video')art+='<circle cx="150" cy="75" r="21" fill="white"/><path d="M145 65L160 75 145 85Z" fill="'+ink+'"/>';break
 case 'jersey':
  art='<path fill="'+ink+'" d="M127 14Q150 36 173 14L208 26 235 67 204 85 194 69V151H106V69L96 85 65 67 92 26Z"/><path fill="'+color+'" d="M106 118L194 61V91L106 147ZM143 151L194 113V151Z"/><path d="M127 14Q150 52 173 14M69 62L99 79M231 62L201 79" fill="none" stroke="'+accent+'" stroke-width="7"/>'+text(121,62,14,p.cover,'white')+text(122,115,48,'0'+p.number%10,accent);break
 case 'bag':
  art='<path d="M115 63C115 0 185 0 185 63" stroke="'+ink+'" stroke-width="8" fill="none"/>'+rect(90,52,120,100,color,5)+flower(150,94,30)+text(125,140,14,p.cover);break
 case 'seal':
  art='<circle cx="150" cy="84" r="68" fill="'+color+'" stroke="white" stroke-width="7"/><circle cx="150" cy="84" r="56" fill="none" stroke="'+ink+'" stroke-width="2"/>'+flower(150,65,24)+text(116,114,20,p.cover);break
 case 'pattern':
  art=rect(56,22,188,124,ink,6)+repeat(24,i=>flower(73+i%6*31,38+Math.floor(i/6)*31,12));break
 case 'wide':case 'stand':
  art=p.style==='wide'?rect(27,44,246,82,color,4)+text(41,96,25,p.cover)+flower(223,85,34):rect(107,13,86,132,ink,1)+flower(150,93,32)+text(116,46,17,p.cover,'white')+rect(99,145,102,9,color);turn=0;break
 case 'tag':
  art='<path fill="'+ink+'" d="M99 46L130 16H170L201 46V152H99Z"/><circle cx="150" cy="37" r="6" fill="'+bg+'"/>'+text(114,89,19,p.cover,'white')+repeat(19,i=>rect(113+i*4,111,(i%3)+1,21,accent,0));break
 case 'box':
  art='<path fill="'+color+'" d="M60 59L149 16 240 59V119L150 157 60 119Z"/><path fill="'+ink+'" d="M150 95L240 59V119L150 157Z"/><path fill="'+accent+'" d="M60 59L149 16 240 59 150 95Z"/>'+flower(106,105,22);break
 case 'mug':
  art='<ellipse cx="205" cy="89" rx="32" ry="29" stroke="'+ink+'" stroke-width="12" fill="none"/>'+rect(85,38,122,109,ink,19)+'<ellipse cx="146" cy="40" rx="57" ry="14" stroke="'+ink+'" stroke-width="8" fill="'+color+'"/>'+flower(146,98,32);break
 case 'tee':
  art='<path fill="'+ink+'" d="M125 22Q150 48 175 22L210 33 236 68 205 89 193 75V148H107V75L95 89 64 68 90 33Z"/>'+text(118,84,22,p.cover,accent);break
 case 'type':art=text(69,122,132,'Aa',ink)+flower(221,48,19);break
 case 'art':art=rect(90,19,120,128,ink,14)+flower(150,74,45)+text(104,136,15,p.cover,'white');break
 case 'social':
  art='<g transform="rotate(-11 150 85)">'+rect(62,31,94,113,ink,6)+flower(109,89,34)+'</g>'+rect(135,15,98,133,color,6)+text(144,39,16,p.cover,'white')+flower(184,88,35);break
 default:art='<g transform="rotate(-15 150 85)">'+rect(61,36,154,95,ink,9)+'</g>'+rect(77,39,162,98,color,9)+flower(207,72,22)+text(92,108,20,p.cover,ink)+rect(93,117,49,3,ink)
 }
 return '<span class="product-cover" style="--wash:'+bg+'"><svg viewBox="0 0 300 168" aria-hidden="true"><g transform="rotate('+turn+' 150 84)">'+art+'</g></svg></span>'
}
