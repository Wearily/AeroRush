import {circuit} from './circuit.js'

// Sample only on first use. No extra scenes, cameras or render passes.
const outlines=new Map()
export function routeThumb(world,start=0,length=1){
 let outline=outlines.get(world)
 if(!outline){
  const points=circuit(world).getSpacedPoints(160)
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z)
  const x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,h=Math.max(...zs)-z
  const scale=84/Math.max(w,h)
  const path=points.map(p=>Math.round(50+(p.x-x-w/2)*scale)+','+Math.round(50+(p.z-z-h/2)*scale)).join(' ')
  outline='<polyline points="'+path+'" pathLength="1" fill="none" stroke-linejoin="round" stroke-linecap="round"'
  outlines.set(world,outline)
 }
 const sprint=length<1
 return '<svg class="routeThumb" aria-hidden="true" viewBox="0 0 100 100">'+
  outline+' stroke="#002d55" stroke-width="14"/>'+
  outline+' stroke="'+(sprint?'#84acc5':'currentColor')+'" stroke-width="8"/>'+
  (sprint?outline+' stroke="#d4ff38" stroke-width="10" stroke-dasharray="'+length+' '+(1-length)+'" stroke-dashoffset="'+(-start)+'"/>':'')+'</svg>'
}
export function sceneThumb(world){
 return '<img class="sceneThumb" src="courses/'+world.id+'.webp" alt="" draggable="false">'
}
export function eventScene(world,index){
 // The existing world shot already shows the first start on the main grid.
 if(index===world.races.findIndex(([,start])=>start===0))return sceneThumb(world)
 return '<img class="sceneThumb" src="courses/'+world.id+'-'+index+'.webp" alt="" draggable="false">'
}
export function courseBanner(world,detail=''){
 return '<div class="courseBanner" style="--accent:'+world.color+'">'+sceneThumb(world)+routeThumb(world)+'<b>'+world.name+(detail?'<small>'+detail+'</small>':'')+'</b></div>'
}
export function worldPicker(worlds,selection,prefix='select'){
 return '<div class="worlds">'+worlds.map((w,i)=>{
  return '<button data-act="'+prefix+i+'" aria-pressed="'+(w===selection)+'" style="--accent:'+w.color+'">'+sceneThumb(w)+routeThumb(w)+'<b>'+w.name.replace(' ','<br>')+'</b></button>'
 }).join('')+'</div>'
}
