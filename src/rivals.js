import {branchGrip,pads,cars,init,slipstream,drive,collision,offset,forks,lane,position,pathCurve,wrap,atan2,abs,max,min,mod,delta,clamp,step,L} from './physics.js'
import {updateItems,useItem,pickupField,powers,targetsFor} from './drops.js'

// Apex grip, braking deceleration and straightaway speed. All drivers use
// the player vehicle dynamics, including wet grip and landing loads.
export const difficulties=['Relaxed','Sport','Expert','Ace']
const drivers=[[.98,28,78],[.99,29,81],[1,30,78],[.97,29,82],[1,30,80]]
export function resetRace(e,difficulty=1){
 const ai=[-3.6,3.6,-3.6,3.6,-3.6].map((x,i)=>({
  ...init(i%2,e.start+7+i*7,x),lane:x,pace:[.70,[.76,.81,.83,.86,.89][i],.97,1.025][difficulty],index:i,planIn:0,passTime:0,defendTime:0,holdOff:0,alt:false
 }))
 const race={e,ai,pack:[],elapsed:0,rank:6,finished:false,count:3,lap:1}
 race.pickups=pickupField(()=>race.elapsed)
 for(const a of ai)a.pickups=race.pickups
 return race
}

// Cache curvature every two metres, shared across drivers and laps.
const count=Math.ceil(L/2)
const lines=[false,true].map(alt=>Float32Array.from({length:count},(_,i)=>{
 const s=L*i/count
 return pathCurve(s,alt&&offset(s)<0)
}))
const bend=(a,d)=>lines[+a.alt][Math.round(mod(a.s+d)*count/L)%count]
function plan(a,pack,wet,onAttack){
 const [skill,brake,top]=drivers[a.index],s=a.s,u=mod(s)
 for(const [entry,end] of forks){
  if(u>entry-75&&u<entry)a.alt=(a.index+Math.floor(s/L)+(entry>1000?1:0))%3===0
  if(u>=end&&u<end+60)a.alt=false
 }
 if(offset(s)<-22)a.alt=a.branch
 const distance=clamp(9+a.v*.31,10,34)
 const car=cars[a.id]
 // Taking a speed strip immediately before a hairpin can cost more
 // than it saves. The lime forks have extra grip for their strips.
 let avoid=0
 if(!forks.length)for(const pad of pads){
  const gap=delta(pad,s)
  if(gap< -9||gap>87)continue
  let peak=0
  for(let d=6;d<=92;d+=6){
   const k=bend(a,gap+d)
   if(abs(k)>abs(peak))peak=k
  }
  if(abs(peak)>.015)avoid=Math.sign(peak)
 }
 const traction=car.grip*car.agility*(1-.15*wet)*skill
 // Solve v² * curvature = available lateral acceleration for each
 // corner. Blend the peak with neighbouring samples to take a wider arc.
 // The lime routes cover roughly 16–18% more ground.
 const cruise=top*a.pace*(a.alt?1.16:1)
 const downforce=a.alt?branchGrip(cruise,a.pad):1
 let speed=cruise,straight=true,clear=Infinity
 const forced=max(a.pad,a.active==='rush'?a.remaining:0)
 for(let d=0;d<=168&&(a.finished||s+d<a.finishAt);d+=6){
  const c=bend(a,d)
  const k=max(.001,.57*abs(c)+.215*(abs(bend(a,d-12))+abs(bend(a,d+12))))
  if(k>.011&&d<85)straight=false
  const g=traction*(a.alt&&offset(s+d)<0?downforce:1)*(a.active==='grip'&&a.remaining*a.v>d+18?1.26:1)
  const coeff=.135*g
  const apexSpeed=(coeff+Math.sqrt(coeff*coeff+34*g*k))/k*a.pace
  const run=max(0,d-7)
  const powered=min(run,forced*max(a.v,32))
  const cap=apexSpeed*apexSpeed+2*(brake*run-19*powered)
  if(cap<(a.v+5)**2)clear=min(clear,d)
  speed=min(speed,Math.sqrt(cap))
 }
 const apex=bend(a,distance),approach=bend(a,distance+41),exit=bend(a,distance-32)
 // Use the full track on entry, clip the apex and unwind on exit.
 let line=clamp((apex-.65*approach-.46*exit)*274+apex*58,-5.65,5.65)
 if(a.alt&&offset(s+distance)<0)line*=.43
 if(mod(s)<45)line*=.4
 const recent=lane(a),bias=a.alt?offset(s+distance):0
 let leader=null,gap=Infinity,closing=0,behind=Infinity,attacker=null
 const traffic=a.traffic??=[]
 traffic.length=0
 for(const q of pack){
  if(q===a||q.finished)continue
  const ahead=delta(q.s,s),x=lane(q)-recent
  if(ahead< -32||ahead>52||abs(x)>16)continue
  traffic.push(q)
  if(ahead>0&&ahead<gap&&abs(x)<3.8){
   leader=q;gap=ahead;closing=a.v-q.v
  }
  if(ahead<0&&-ahead<behind&&abs(x)<6.5){
   behind=-ahead;attacker=q
  }
 }
 // Defend the inside once on approach. Give up the move when a car draws level.
 const inside=Math.sign(approach||apex)
 if(attacker&&behind>8&&behind<25&&attacker.v>a.v-.8&&a.holdOff<=0&&
     a.passTime<=0&&abs(approach)>.006&&gap>15){
  a.defendTime=.84;a.holdOff=2.8;a.cover=inside*3.9
 }
 if(behind<6)a.defendTime=0
 if(a.defendTime>0)line=a.cover
 // Stay in the wake until the speed differential makes a pass possible.
 const attackAt=clamp(11+max(0,closing)*1.05+a.draft*5,12,39)
 if(leader&&a.passTime<=0&&gap<attackAt&&a.v>6){
  const x=lane(leader)-bias
  let score=Infinity
  for(const side of [-1,1]){
   const candidate=clamp(x+side*3.65,-6.55,6.55)
   if(abs(candidate-x)<2.6)continue
   let cost=abs(candidate+bias-recent)*.44+abs(candidate-line)*.3
   if(side===inside&&abs(approach)>.007)cost-=2.6
   for(const q of traffic)if(q!==leader&&abs(delta(q.s,s))<17)
    cost+=max(0,4-abs(lane(q)-bias-candidate))*5
   if(cost<score){score=cost;a.passLine=candidate}
  }
  if(score<12){a.passTime=clamp(.61+gap/max(13,closing),.73,1.52);a.defendTime=0}
 }
 if(a.passTime>0)line=a.passLine
 else if(leader&&gap>attackAt&&gap<42&&straight&&closing> -3)line=clamp(lane(leader)-bias,-5,5)
 let best=Infinity,aim=line
 for(const x of [line,-6,-3,0,3,6]){
  let cost=abs(line-x)+.27*abs(x+bias-recent)
  for(const q of traffic){
   const gap=delta(q.s,s),future=gap+(q.v-a.v)*.56
   if(gap< -8||gap>46||future>20)continue
   const separation=abs(x+bias-lane(q)-clamp(q.lat*.23,-1.3,1.3))
   cost+=max(0,3.45-separation)*max(0,1-abs(future)/22)*6
   if(abs(gap)<7&&abs(recent-lane(q))>1&&(recent-lane(q))*(x+bias-lane(q))<0)cost+=40
  }
  if(cost<best){best=cost;aim=x}
 }
 if(avoid&&!a.pad&&a.passTime<=0&&!traffic.some(q=>abs(delta(q.s,s))<10)){
  if(abs(a.x)>3.5)avoid=Math.sign(a.x)
  aim=avoid*5.55
 }
 const attack=a.passTime>0||a.draft>.18
 const blocked=leader&&abs(lane(leader)-recent)<2.42&&gap<max(6.6,closing*.45+5)
 const battle=attack||a.defendTime>0||behind<13
 // Keep enough room to brake even during a slipstream pass.
 if(battle&&clear>75&&straight)speed+=min(4,1.6+a.draft*4)
 if(a.rail&&abs(a.h)>.24)speed=min(speed,34)
 if(blocked)speed=min(speed,max(10,leader.v+(gap-6)*1.6))
 if(a.item&&!a.finished){
  const use=powers[a.item].attack?targetsFor(a.item,a,pack).some(q=>
    !q.immunity&&q.active!=='shield'&&(a.item!=='prism'||q.nitro||q.v>28||a.wait>2)):
   a.item==='solar'?straight&&clear>50:a.item==='current'?!!leader||straight:
   a.item==='orchid'?!straight:a.item==='rush'?clear>80&&speed-a.v>5&&!blocked:a.item==='grip'?!straight:!!leader||behind<35||a.wait>2
  if(use||a.wait>5)useItem(a,pack,onAttack)
 }
 if(!a.finished&&a.finishAt-s<38&&!blocked)speed=89
 a.speed=speed;a.target=aim;a.look=distance
 a.push=!a.finished&&!blocked&&!a.pad&&clear>35&&speed-a.v>3&&
  (battle||a.boost>.32||a.s>a.sprint||a.v<45)
}

function steer(a,dt,wet){
 const ahead=a.s+a.look
 const p=position(a.s,lane(a)),q=position(ahead,(a.alt?offset(ahead):0)+a.target)
 const error=wrap(atan2(q.x-p.x,p.z-q.z)-a.bearing)
 const car=cars[a.id]
 const yaw=max(.4,min(1.62,(34+.27*a.v)*car.grip*(1-.15*wet)/max(1,a.v))*car.agility)
 const turn=clamp(error*max(2.6,2.2*a.v/a.look)/yaw,-1,1)
 const control=a.control??={}
 control.turn=turn;control.gas=a.v<a.speed;control.brake=a.v>a.speed+1.7
 // Save turbo for recovery. Check every tick, including a hit between plans.
 control.boost=a.push&&!a.pulsed&&a.disrupted!=='prism'&&a.v>6
 drive(a,control,wet,dt)
}
// Both solo rivals and room bots use the same tactical planner and controls.
export function driveRival(a,e,pack,dt,wet,onAttack){
 a.planIn-=dt;a.passTime-=dt;a.defendTime-=dt;a.holdOff-=dt;a.finishAt=e.start+e.length;a.sprint=a.finishAt-185
 if(updateItems(a,null,dt))a.wait=0
 if(a.item)a.wait+=dt
 if(a.planIn<=0){plan(a,pack,wet,onAttack);a.planIn=.075}
 steer(a,dt,wet)
 if(a.s>=a.finishAt)a.finished=true
}
export function advanceRace(r,b,dt=step,wet=.16){
 r.elapsed+=dt
 const pack=r.pack
 pack.length=0
 for(const a of r.ai)pack.push(a)
 pack.push(b)
 for(const car of pack)slipstream(car,pack,dt)
 for(const a of r.ai){
  driveRival(a,r.e,pack,dt,wet)
  collision(b,a)
 }
 for(let i=0;i<r.ai.length;i++)for(let j=i+1;j<r.ai.length;j++){
  const a=r.ai[i],q=r.ai[j]
  if(abs(delta(a.s,q.s))<4.5&&abs(lane(a)-lane(q))<2.12)collision(a,q)
 }
 r.rank=1+r.ai.filter(a=>a.finished||a.s>b.s).length
 r.lap=clamp(1+Math.floor((b.s-r.e.start)/L),1,r.e.laps)
 return r.finished=b.s>=r.e.start+r.e.length
}
