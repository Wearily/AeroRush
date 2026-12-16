// Run with npm run benchmark. Use the same steering script, weather and seeds
// across builds. Count passes only once the pair clears a car length.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
if(!process.argv[2]){
 for(const id of ['vista','peaks','marina','lotus','aurora']){
  execFileSync(process.execPath,[fileURLToPath(import.meta.url),id],{stdio:'inherit'})
 }
}else{
 globalThis.location={search:'?world='+process.argv[2]}
 const {drive,init,lane,position,curvature,wrap,L,step,advanceRace,resetRace}=await import('../src/motion.js')
 const {useItem,updateItems}=await import('../src/drops.js')
 const {world}=await import('../src/worlds.js')
 for(let i=0;i<3;i++){
  let seed=127+2847*i
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const r=resetRace({start:0,length:2*L,laps:2},1),player=init()
  const wet=.2+.55*(i%2),previous=new Map()
  let controls,near=0,samples=0,passes=0
  for(let tick=0;tick<24000&&!r.finished;tick++){
   if(tick%9===0){
    const look=11+Math.abs(player.v)*.33,p=position(player.s,lane(player)),q=position(player.s+look)
    const angle=wrap(Math.atan2(q.x-p.x,p.z-q.z)-player.bearing)
    const k=Math.max(.002,...[10,30,50,70].map(d=>Math.abs(curvature(player.s+d))))
    const target=Math.min(68,Math.sqrt(32/k))
    controls={turn:Math.abs(angle)>.029?Math.sign(angle):0,gas:player.v<target,brake:player.v>target+4,boost:target>62&&player.v<60}
   }
   drive(player,controls,wet)
   if(updateItems(player,null,step))useItem(player,r.ai)
   advanceRace(r,player,step,wet)
   if(tick%12)continue
   samples++
   if(r.ai.some(a=>Math.abs(a.s-player.s)<22))near++
   for(const a of r.ai){
    if(Math.abs(a.s-player.s)<=4.5)continue
    const side=Math.sign(a.s-player.s)
    if(previous.has(a)&&previous.get(a)!==side)passes++
    previous.set(a,side)
   }
  }
  if(!r.finished)throw new Error(world.name+' did not finish')
  console.log(world.name,'trial',i+1,'—',passes,'position changes,',Math.round(100*near/samples)+'% within 22 m of a rival, place',r.rank)
 }
}
