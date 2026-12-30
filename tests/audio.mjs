import test from 'node:test'
import assert from 'node:assert/strict'
import {clock,label,chapters,intervals,validate,timeline,words,duration,wav} from '../dist/ai/audio-format.mjs'

test('Round at minute boundaries and escape subtitle markup',()=>{
  assert.equal(clock(3599.9999),'01:00:00.000')
  assert.equal(label(71.6),'1:11')
  const lines=[{start:59.997,end:60.7,text:' A & B\n <b> '}]
  assert.equal(timeline(lines,'SRT'),'1\n00:00:59,997 --> 00:01:00,700\nA &amp; B &lt;b&gt;\n')
  assert.match(timeline(lines,'VTT'),/^WEBVTT\n\n00:00:59\.997 --> 00:01:00\.700/)
  assert.equal(timeline(lines,'LRC'),'[01:00.00]A & B <b>\n')
})
test('Reject empty, invalid, out-of-range and overlapping subtitles',()=>{
  const first={start:0,end:1,text:'Hari ini'}
  assert.equal(validate([first,{...first,start:1,end:2}],2),'')
  for(const change of [{start:NaN},{end:Infinity},{end:0.0004},{start:-1},{text:' '},{end:3}]){
    assert.ok(validate([{...first,...change}],2))
  }
  assert.ok(validate([],2))
  assert.ok(validate([first,{...first,start:.999,end:2}],2))
})
test('Join short pauses, clamp padding to source and keep long gaps out of WAV',()=>{
  const input=[{start:.02,end:1},{start:1.2,end:2},{start:5,end:6}]
  const out=intervals(input,6,.4,.1)
  assert.deepEqual(out,[{start:0,end:2.1},{start:4.9,end:6}])
  assert.ok(Math.abs(duration(out)-3.2)<1e-8)
  assert.equal(input[0].end,1)
  assert.equal(intervals(input,6,.1,.25).length,2)
  const parts=chapters(input,6,2)
  assert.equal(parts.length,2)
  assert.equal(duration(parts),6)
  assert.equal(parts[1].start,4.85)
})
test('Count Indonesian words, numbers and hyphenated forms',()=>{
  assert.equal(words('Buku-buku itu, harganya 2000 rupiah.'),5)
  assert.equal(words('...'),0)
})
test('PCM WAV keeps stereo, saturates samples, fades and removes the gap',async()=>{
  const source={sampleRate:1000,length:100,numberOfChannels:2,
    getChannelData:i=>new Float32Array(100).fill(i?-2:2)}
  const blob=wav(source,[{start:0,end:.03},{start:.08,end:.1}])
  assert.equal(blob.type,'audio/wav')
  const bytes=Buffer.from(await blob.arrayBuffer())
  assert.equal(bytes.length,244)
  assert.equal(bytes.toString('ascii',0,4),'RIFF')
  assert.equal(bytes.readUInt32LE(4),bytes.length-8)
  assert.equal(bytes.readUInt16LE(22),2)
  assert.equal(bytes.readUInt32LE(24),1000)
  assert.equal(bytes.readUInt32LE(40),200)
  for(const i of [0,29,30,49])assert.equal(bytes.readInt16LE(44+i*4),0)
  assert.equal(bytes.readInt16LE(64),32767)
  assert.equal(bytes.readInt16LE(66),-32767)
})
