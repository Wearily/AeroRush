// Compare the same hundredths shown on the race clock, including minute carries.
const ticks=seconds=>Math.round(seconds*100)
export function clock(seconds){
 const n=ticks(seconds)
 return Math.floor(n/6000)+':'+String(Math.floor(n/100)%60).padStart(2,'0')+'.'+String(n%100).padStart(2,'0')
}
export function comparison(seconds,previous,saved=true){
 const time=ticks(seconds),prior=previous==null?null:ticks(previous)
 return {time,prior,best:prior==null?time:Math.min(time,prior),saved}
}
export function records(storage){
 const session=new Map()
 function key(course,index,pace,net){
  const event=course.races[index]??course.linkGP[index-course.races.length]
  const [name,start,length]=event.length===3?event:[event[0],0,event[1]]
  return ['aeroBest1',net?'link':'solo',course.id,name,start,length,pace].join('/')
 }
 function read(id){
  let value
  try{value=Number(storage.getItem(id))}catch{}
  const disk=Number.isSafeInteger(value)&&value>0?value:Infinity
  const best=Math.min(disk,session.get(id)??Infinity)
  return {seconds:best===Infinity?null:best/100,saved:best===disk}
 }
 return {
  best(course,index,pace,net=false){return read(key(course,index,pace,net)).seconds},
  finish(course,index,pace,net,seconds){
   if(!Number.isSafeInteger(ticks(seconds))||ticks(seconds)<=0)return null
   const id=key(course,index,pace,net),old=read(id)
   const result=comparison(seconds,old.seconds,old.saved)
   if(result.prior!==result.best||!old.saved){
    try{storage.setItem(id,String(result.best));session.delete(id);result.saved=true}
    catch{session.set(id,result.best);result.saved=false}
   }
   return result
  }
 }
}
export function bestCard(score,difficulty){
 if(!score)return ''
 const {time,prior,best,saved}=score
 const improved=prior==null||time<prior
 const title=improved?'★ New personal best':time===prior?'Matched personal best':'Personal best'
 const gap=prior==null||time===prior?'':(Math.abs(time-prior)/100).toFixed(2)+' s '+(improved?'faster':'behind')
 return '<div class="bestCard'+(improved?' newBest':'')+'"><div><b>'+title+'</b><strong>'+clock(best/100)+'</strong></div>'+
  '<div>'+difficulty+'<span>'+gap+'</span></div>'+(!saved?'Session only · Storage unavailable':'')+'</div>'
}
