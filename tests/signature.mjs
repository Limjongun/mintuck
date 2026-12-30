import test from 'node:test'
import assert from 'node:assert/strict'
import {classify,mask} from '../dist/ai/ink.mjs'
import {trace,bounds,penPath} from '../dist/ai/sign-path.mjs'

test('Keep dark or blue strokes over a paper gradient, remove a lone fleck',()=>{
  const w=300,h=120,rgba=new Uint8Array(w*h*4)
  for(const ink of [[33,35,35],[21,59,180]]){
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const light=Math.round(150+100*x/w)
      const pen=(y>=52&&y<=57&&x>=20&&x<=280)||x===15&&y===5
      rgba.set(pen?[...ink,255]:[light,light,light-6,255],(y*w+x)*4)
    }
    const scores=classify(rgba,w,h),a=mask(scores,w,h,50,12)
    assert.ok(a[54*w+35]>240)
    assert.ok(a[54*w+270]>240)
    assert.equal(a[5*w+15],0)
    assert.equal(a[80*w+15],0)
    assert.equal(a.filter(n=>n>128).length,261*6)
  }
})
test('Diagonal ink remains connected, edges never wrap',()=>{
  const scores=Int16Array.from([-999,999,-999,-999,-999,999,999,-999,999])
  assert.deepEqual([...mask(scores,3,3,50,2)],[0,255,0,0,0,255,0,0,255])
})
test('Bounds include padding beyond the edge, no accidental white backdrop',()=>{
  const data=new Uint8Array(8*8*4)
  assert.equal(bounds(data,8,8),null)
  data[3]=255;data[255]=255
  assert.deepEqual(bounds(data,8,8),{left:-4,top:-4,width:16,height:16})
})
test('A loop produces inner and outer contours, a single tap is drawable',()=>{
  const pixels=new Uint8Array(14*14*4)
  for(let y=0;y<14;y++)for(let x=0;x<14;x++){
    if(x<3||y<3||x>=11||y>=11)pixels[4*(y*14+x)+3]=255
  }
  const path=trace(pixels,14,14)
  assert.equal(path.split('Z').length-1,2)
  assert.doesNotMatch(path,/NaN|Infinity/)
  assert.match(penPath([[14,22]]),/^M14 22l/)
})
