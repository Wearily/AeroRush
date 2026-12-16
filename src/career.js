import {courseBanner} from './previews.js'
import {difficulties} from './rivals.js'
import {worlds} from './worlds.js'

export const levels=[
 ['vista',1],['vista',2],['vista',3],
 ['lotus',0],['lotus',1],['lotus',2],
 ['peaks',1],['peaks',2],['peaks',0],
 ['marina',1],['marina',2],['marina',0],
 ['aurora',0],['aurora',1],['aurora',2]
].map(([id,event],i)=>{
 const course=worlds.find(w=>w.id===id)
 return {course,event,key:id+'-'+event,name:course.races[event][0],pace:i<3?1:i<12?2:3}
})
export const rewards=[
 {at:6,name:'Lagoon Mint',color:0x21ffd1},
 {at:18,name:'Lotus Pink',color:0xff53b5},
 {at:32,name:'Polar Indigo',color:0x5032ee},
 {at:45,name:'Solar Gold',color:0xffb51b}
]
const slot='aeroCareer1'
export function career(storage){
 let records={},saved=true
 try{records=JSON.parse(storage.getItem(slot)||'{}')||{}}catch{saved=false}
 // Keep stars and unlocks from one-lap records without comparing incompatible times.
 const extended=i=>['vista-3','peaks-0','marina-2','lotus-1','aurora-1'].includes(levels[i].key)
 const best=i=>{
  const rec=records[levels[i].key]
  return rec&&extended(i)&&!rec.laps?{stars:rec.stars}:rec
 }
 const total=()=>levels.reduce((n,_,i)=>n+(best(i)?.stars||0),0)
 function next(){
  const n=levels.findIndex((_,i)=>!best(i))
  return n<0?levels.length:n
 }
 function available(i){return Number.isInteger(i)&&i>=0&&i<levels.length&&i<=next()}
 function record(i,{rank,elapsed}){
  if(!available(i))throw Error('Locked level')
  const old=best(i),before=total(),stars=rank===1?3:rank<=3?2:1
  const score={stars:Math.max(stars,old?.stars||0),time:Math.min(elapsed,old?.time??Infinity)}
  if(extended(i))score.laps=levels[i].course.races[levels[i].event][2]
  records[levels[i].key]=score
  try{storage.setItem(slot,JSON.stringify(records));saved=true}catch{saved=false}
  const earned=rewards.find(r=>before<r.at&&total()>=r.at)
  return {stars,earned,improved:old?.time!=null&&elapsed<old.time,saved}
 }
 return {best,total,next,available,record,paints:()=>rewards.filter(r=>total()>=r.at).map(r=>r.color)}
}
export const starRow=n=>'<b class="stars">'+'★'.repeat(n)+'<i>'+'☆'.repeat(3-n)+'</i></b>'
export function tour(progress,chapter,clock){
 const start=chapter*3,group=levels.slice(start,start+3),count=progress.total(),goal=rewards.find(r=>r.at>count)
 const n=progress.next(),title=n===levels.length?'Tour complete':'Level '+(n+1)+' / '+levels.length
 let html='<div class="tour"><h1>Career <span>★ '+count+' / 45</span></h1><small>'+title+'</small>'+
  '<div class="meter"><div style="width:'+100*count/45+'%"></div></div>'+
  '<div class="chapters">'+levels.filter((_,i)=>i%3===0).map(({course},j)=>
  '<button data-act="chapter'+j+'" aria-label="'+course.name+'" aria-pressed="'+(j===chapter)+'" style="--tint:'+course.color+'">'+(j+1)+'</button>').join('')+'</div>'+
  courseBanner(group[0].course,difficulties[group[0].pace])
 for(const [j,level] of group.entries()){
  const i=start+j,rec=progress.best(i),locked=!progress.available(i)
  html+='<button class="level '+(i===n?'primary':'')+'" data-act="level'+i+'" '+(locked?'disabled':'')+'>'+
    '<em>'+(i+1)+'</em><div>'+level.name+'<small>'+(rec?.time!=null?'Best　'+clock(rec.time):locked?'Finish level '+i:'Start race　›')+'</small></div>'+starRow(rec?.stars||0)+'</button>'
 }
 return html+'<p>★ Finish　　 ★★ Podium　　 ★★★ Win</p><div class="reward">'+(goal?'Next paint　'+goal.name+'　·　'+goal.at+' ★':'All four special paints unlocked')+'</div></div>'
}
