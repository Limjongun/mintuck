import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fields,table,csv,vcard} from '../dist/ai/ocr-format.mjs'
test('Invoice fields stay separate from subtotal and due date',()=>{
 const s='Nomor Invoice: INV-2026-123\nTanggal: 02/12/2026\nJatuh tempo: 11 Desember 2026\nSubtotal 33.000\nGrand Total Rp 35.000,00\nTotal barang 4'
 assert.deepEqual(fields(s,'invoice'),{'Nomor invoice':'INV-2026-123',Tanggal:'02/12/2026','Jatuh tempo':'11 Desember 2026',Total:'Rp 35.000,00'})
})
test('Never infer grand total from subtotal, cash or change',()=>{
 const r=fields('Toko A\nSub Total 32000\nTunai 50000\nKembali 18000','receipt')
 assert.equal(r.Toko,'Toko A')
 assert.equal(r.Total,'')
})
test('Escape vCard fields and keep local phone prefix',()=>{
 const f=fields('Sari, Rina\n08123456789\nsari@example.com','contact')
 f.Organisasi='A;B\nX-TEST:1'
 const card=vcard(f)
 assert.ok(card.includes('FN:Sari\\, Rina\r\n'))
 assert.match(card,/TEL:08123456789\r\n/)
 assert.ok(card.includes('ORG:A\\;B X-TEST:1'))
 assert.ok(card.endsWith('END:VCARD\r\n'))
})
test('Protect CSV cells and escape quotes, commas and newlines',()=>{
 const s=csv([['  =B1','@VALUE','123','"a,b"','a\nb']])
 assert.equal(s,'\uFEFF"\'  =B1","\'@VALUE","123","""a,b""","a\nb"\r\n')
})
test('Group words by baseline and separate adjacent columns',()=>{
 const data=[[100,20,'1'],[30,0,'tulis'],[0,1,'Buku'],[100,1,'2'],[0,19,'Pulpen']]
 assert.deepEqual(table(data.map(([x,y,t])=>({x,y,w:25,h:12,t}))),[['Buku tulis','2'],['Pulpen','1']])
})
