import test from 'node:test'
import assert from 'node:assert/strict'
import {pageList,filename,geometry,placement} from '../dist/ai/batch-pdf.mjs'

test('Pages are selected once, missing custom pages never silently fall back',()=>{
  assert.deepEqual(pageList({mode:'last'},10),[10])
  assert.deepEqual(pageList({mode:'first'},8),[1])
  assert.deepEqual(pageList({mode:'all'},3),[1,2,3])
  assert.deepEqual(pageList({mode:'custom',range:'5,1, 2–4, 4'},6),[1,2,3,4,5])
  for(const range of ['','0','2-1','1-6','1,','1,a','1.2'])assert.deepEqual(pageList({mode:'custom',range},5),[])
})
test('Keep placement inside a rotated crop box at any signature aspect ratio',()=>{
  for(const angle of [0,90,180,270,-90,450]){
    const g=geometry({getMediaBox:()=>({x:-10,y:-5,width:620,height:755}),
      getCropBox:()=>({x:20,y:40,width:560,height:720}),getRotation:()=>({angle})})
    assert.equal(g.x,20);assert.equal(g.y,40)
    assert.equal(g.width,angle%180?710:560)
    for(const x of [0,51,100])for(const y of [0,37,100])for(const aspect of [.09,1,4,100]){
      const s=placement(g,{x,y,size:75},aspect)
      assert.ok(s.top>=0&&s.left>=0&&s.top+s.height<=g.height+1e-6&&s.left+s.width<=g.width+1e-6)
      const theta=g.angle*Math.PI/180
      for(const u of [0,s.width])for(const v of [0,s.height]){
        const px=s.x+u*Math.cos(theta)-v*Math.sin(theta)
        const py=s.y+v*Math.cos(theta)+u*Math.sin(theta)
        assert.ok(px>=g.x-1e-6&&px<=g.x+g.w+1e-6&&py>=g.y-1e-6&&py<=g.y+g.h+1e-6)
      }
    }
  }
})
test('Keep archive names separate and flat',()=>{
  assert.notEqual(filename('nota.pdf',1),filename('nota.pdf',2))
  assert.doesNotMatch(filename('../../folder/nota.pdf',0),/[\\/]/)
  assert.equal(filename('Contoh.PDF',0),'01-Contoh-TTD.pdf')
})
