import test from 'node:test'
import assert from 'node:assert/strict'
import {init,drive,collision,events,resetRace,advanceRace,step,L,curvature,position,depth,limit,pads,forks,lane,offset,mod,wrap} from '../src/motion.js'
const run=(b,n,c,wet=0)=>{for(let i=0;i<n;i++)drive(b,c,wet)}
test('right-hand grid, five staggered rivals, no overlaps',()=>{
 for(let e of events){
  let player=init(0,e.start),r=resetRace(e)
  assert.equal(player.x,3.6)
  assert.equal(r.ai.length,5)
  assert.ok(r.ai.every((a,i)=>a.s-player.s===7*(i+1)))
 }
})
for(let id of [0,1])test('acceleration, boost, braking, reverse '+id,()=>{
 let b=init(id)
 run(b,240,{gas:true})
 assert.ok(b.v>18&&b.gear>1)
 run(b,120,{boost:true,gas:true})
 assert.ok(b.v>34&&b.boost<.71)
 run(b,360,{brake:true})
 assert.ok(b.v<0&&b.v>=-15)
})
test('drift, countersteer, release and turbo recharge',()=>{
 let b=init();b.v=32;b.boost=0
 run(b,60,{turn:-1,hand:true,gas:true},.8)
 assert.ok(b.driftGain>0&&b.slide&&b.angle>0&&b.x<3.6&&b.bearing<-.4)
 run(b,180,{brake:true})
 assert.ok(b.boost>0&&Math.abs(b.slip)<.001)
})
test('impact response and barrier containment',()=>{
 let b=init(),a=init();b.v=30;a.s+=3
 collision(b,a)
 assert.ok(b.v<20&&a.v>0&&b.shock>0)
 for(let j=0;j<5000;j++){
  drive(b,{turn:Math.sin(j/199),gas:true,hand:j%437<88},.5)
  assert.ok(Math.abs(b.x)<=limit)
 }
})
test('continuous track with submerged sector and banked turns',()=>{
 assert.equal(depth(0),0);assert.equal(depth(1030),1)
 let q=position(0)
 for(let s=1;s<L;s++){
  let p=position(s)
  assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<1.07)
  q=p
 }
 for(let key of ["x","y","z","h"])assert.ok(Math.abs(position(0)[key]-position(L)[key])<1e-10)
})
test('throttle holds an absolute heading across a bend',()=>{
 const b=init(0,49,2),start=position(b.s,b.x),before=b.bearing
 b.v=32
 run(b,90,{gas:true})
 const p=position(b.s,b.x)
 assert.ok(Math.abs(before-b.bearing)<1e-12&&b.angle===0)
 assert.ok(Math.abs(p.h-before)>.07)
 assert.ok(Math.abs((p.x-start.x)*Math.cos(before)+(p.z-start.z)*Math.sin(before))<.002)
})
test('releasing either steering key stops yaw including on wet pavement',()=>{
 for(let turn of [-1,1]){
  let b=init(0,0,0);b.v=30
  run(b,28,{turn,gas:true},.9)
  let bearing=b.bearing
  run(b,48,{gas:true},.9)
  assert.ok(Math.abs(wrap(b.bearing-bearing))<1e-12&&b.yaw===0)
 }
})
test('crossing the start of a fork does not steer the player',()=>{
 for(let [start] of forks){
  let b=init(0,start-.1,-5);b.v=25
  const initial=b.bearing
  run(b,45,{gas:true})
  assert.ok(Math.abs(initial-b.bearing)<1e-10)
 }
})
test('boost strips only activate on the alternate line',()=>{
 for(let branch of [false,true]){
  let b=init(0,pads[0],0);b.v=30;b.branch=branch;drive(b,{},0)
  assert.equal(b.pad>0,branch)
 }
})
function lap(e,fork=false){
 let b=init(0,e.start),r=resetRace(e),pad=0,hits=0,taps=0
 let c
 for(let i=0;i<32000&&!r.finished;i++){
 if(i%9===0){
 let look=11+Math.abs(b.v)*.33, p=position(b.s,lane(b)),q=position(b.s+look,fork?offset(b.s+look):0)
 let err=wrap(Math.atan2(q.x-p.x,p.z-q.z)-b.bearing)
 let target=Math.min(68,Math.sqrt(32/Math.max(.002,...[10,30,50,70].map(x=>Math.abs(curvature(b.s+x))))))
 c={turn:Math.abs(err)>.029?Math.sign(err):0,gas:b.v<target,brake:b.v>target+4}
 if(c.turn)taps++
 }

 drive(b,c,.16)
 if(b.pad)pad++
 if(b.shock>.3)hits++
 advanceRace(r,b)
 }
 assert.ok(taps>50);if(fork)assert.ok(pad>0)
 return r
}
for(let e of events)test('complete '+e.name+' with digital steering',()=>{
 const r=lap(e)
 assert.ok(r.finished&&r.lap===e.laps&&r.rank>=1&&r.rank<=6)
 assert.ok(r.ai.every(q=>Number.isFinite(q.s)&&Math.abs(q.x)<=limit))
})
test('steer into both alternate lanes and complete the loop',()=>assert.ok(lap(events[3],true).finished))
test('holding throttle alone cannot round the first corner',()=>{
 const b=init()
 run(b,120*65,{gas:true})
 assert.ok(b.s<250&&b.shock>=0&&b.bearing===init().bearing)
})

test('Aqua Vista boost lanes keep pace with clean main-line runs on both surfaces',()=>{
 function time([start,end],alt,speed,wet){
  const b=init(0,start,alt?-3.6:3.6)
  b.v=speed
  let strips=0,t=0
  while(b.s<end&&t<15){
   const ahead=b.s+10+b.v*.32
   const p=position(b.s,lane(b)),q=position(ahead,alt?offset(ahead):0)
   const error=wrap(Math.atan2(q.x-p.x,p.z-q.z)-b.bearing)
   const prior=b.pad
   drive(b,{turn:error*5,gas:true},wet)
   if(!prior&&b.pad)strips++
   assert.ok(!b.rail)
   t+=step
  }
  assert.ok(b.s>=end)
  assert.equal(strips,alt?pads.filter(s=>s>start&&s<end).length:0)
  return t
 }
 for(const fork of forks)for(const wet of [0,1])for(const speed of [40,60,75]){
  const direct=time(fork,false,speed,wet),boost=time(fork,true,speed,wet)
  assert.ok(Math.abs(boost-direct)<.25,`fork ${fork[0]} at ${speed} m/s: ${boost} vs ${direct}`)
 }
})
