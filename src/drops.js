import {vista} from './worlds.js'
import {delta,lane,offset,L,tickPulse} from './physics.js'

export const powers={
 rush:{name:'Vista Rush',hint:'Turbo burst',duration:2.4,color:'#ff8b08'},
 shield:{name:'Bubble Shield',hint:'Block Pulse + impacts',duration:7,color:'#009fff'},
 grip:{name:'Leaf Grip',hint:'Extra traction',duration:6,color:'#75cf00'},
 solar:{name:'Solar Cell',hint:'Refill + free nitro',duration:3.5,color:'#ffd524'},
 orchid:{name:'Orchid Drift',hint:'Faster drift recharge',duration:6,color:'#ff54c5'},
 current:{name:'Sky Current',hint:'Stronger drafting',duration:5,color:'#48fff3'},
 wave:{name:'Reef Pulse',hint:'Slow nearby cars',duration:2.5,color:'#ab4aff'}
}
const kinds=Object.keys(powers)
export const zones=[],pickups=[],respawn=2.5
const stations=vista?[58,245,463,693,942,1168,1395,1678,1882,2154]:Array.from({length:10},(_,i)=>58+i*L/10)
for(const s of stations){
 for(const x of offset(s)<-23?[0,offset(s)]:[0]){
  const drops=[-7.2,-3.6,0,3.6,7.2].map(dx=>{
   const drop={x:x+dx,s,id:pickups.length}
   pickups.push(drop)
   return drop
  })
  zones.push({s,x,drops})
 }
}
// A field belongs to one race, including its AI. No timers or shared state
// survive a rematch. Multiplayer uses the synchronized race clock.
export function pickupField(clock,onTake,request){
 const until=new Float64Array(pickups.length)
 return {
  until,clock,pending:null,
  available(id){return this.pending!==id&&until[id]<=clock()},
  take(b,id,random=Math.random){
   if(!this.available(id)||this.pending!=null)return
   if(request){
    this.pending=id
    request(id)
    return
   }
   const kind=kinds[Math.floor(random()*kinds.length)]
   until[id]=clock()+respawn
   onTake?.(b.seat,id,until[id],kind)
   return kind
  }
 }
}
export function collect(b,random=Math.random){
 if(b.item||b.active||b.v<1||b.finished)return
 for(const z of zones){
  if(Math.abs(delta(z.s,b.s))>1.85||!b.pickups&&b.lastDrop===z.s)continue
  const drop=z.drops.find(d=>Math.abs(d.x-lane(b))<1.7)
  if(drop){
   const kind=b.pickups?b.pickups.take(b,drop.id,random):kinds[Math.floor(random()*kinds.length)]
   if(!kind)return
   b.lastDrop=z.s;b.item=kind;b.spark=.55
   return b.item
  }
 }
}
export function inPulseRange(origin,a){
 return a!==origin&&!a.finished&&Math.abs(delta(a.s,origin.s))<75&&Math.abs(lane(a)-lane(origin))<26
}
export const pulseImmunity=6
export function pulseHit(a){
 if(a.finished)return
 if(a.active==='shield'){a.shieldFlash=.65;return}
 if(a.immunity)return
 a.v*=.65;a.pulsed=powers.wave.duration;a.immunity=pulseImmunity
}
export function applyPulse(origin,a){
 if(inPulseRange(origin,a))pulseHit(a)
}
export function useItem(b,others,onPulse){
 if(!b.item||b.active)return false
 b.active=b.item;b.item=null;b.remaining=powers[b.active].duration
 if(b.active==='shield'){
  if(b.pulsed)b.shieldFlash=.65
  b.pulsed=0
 }
 if(b.active==='solar')b.boost=1
 if(b.active==='wave'){
  if(onPulse)onPulse(b.seat)
  else for(const a of others)applyPulse(b,a)
  b.boost=Math.min(1,b.boost+.45)
 }
 return true
}
export function updateItems(b,others,dt){
 if(b.lastDrop!=null&&Math.abs(delta(b.lastDrop,b.s))>30)b.lastDrop=null
 b.spark=Math.max(0,(b.spark||0)-dt)
 if(b.shieldFlash)b.shieldFlash=Math.max(0,b.shieldFlash-dt)
 if(b.active){
  b.remaining=Math.max(0,b.remaining-dt)
  if(!b.remaining){b.active=null;b.shieldFlash=0}
 }
 // Only free-drive traffic skips drive(), which advances the race timers.
 if(others)for(const a of others)tickPulse(a,dt)
 return collect(b)
}
