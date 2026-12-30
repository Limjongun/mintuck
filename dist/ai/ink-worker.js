import {classify,mask} from './ink.mjs'
let scores,w,h
onmessage=({data})=>{
  if(data.pixels){
    w=data.width;h=data.height
    scores=classify(data.pixels,w,h)
  }
  const alpha=mask(scores,w,h,data.level,data.clean)
  postMessage({alpha,revision:data.revision},[alpha.buffer])
}
