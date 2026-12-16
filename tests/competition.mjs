import test from 'node:test'
import assert from 'node:assert/strict'
import {advanceRace,collision,drive,events,init,L,resetRace,slipstream,step,curvature} from '../src/motion.js'

test('draft builds across the finish seam and releases without turning the player',()=>{
 const a=init(0,L-10),b=init(0,7)
 a.v=b.v=39
 for(let i=0;i<120;i++)slipstream(a,[b,a],step)
 assert.ok(a.draft>.9)
 a.boost=.2
 const normal={...a,draft:0}
 drive(a,{gas:true},0)
 drive(normal,{gas:true},0)
 assert.ok(a.v>normal.v&&a.boost>normal.boost)
 assert.equal(a.bearing,normal.bearing)
 b.x=-7
 for(let i=0;i<360;i++)slipstream(a,[b],step)
 assert.ok(a.draft<.02)
})
test('stopped, finished and opposing cars provide no slipstream',()=>{
 const b=init(),a=init(0,15)
 b.v=35
 for(const q of [a,{...a,v:34,finished:true},{...a,v:38,h:Math.PI}]){
  slipstream(b,[q],step)
  assert.equal(b.tow,0)
 }
})
test('a defender covers a corner once and leaves room alongside',()=>{
 let s=0
 while(s<L&&Math.abs(curvature(s+60))<.009)s+=1
 assert.ok(s<L)
 const r=resetRace(events[0]),a=init(0,s,0),player=init(0,s-12,1)
 r.ai.length=1;Object.assign(r.ai[0],a,{v:36});player.v=41
 advanceRace(r,player,step)
 const ai=r.ai[0]
 assert.ok(ai.defendTime>0&&ai.holdOff>2)
 player.s=ai.s-2;player.x=ai.x+3
 ai.planIn=0
 advanceRace(r,player,step)
 assert.equal(ai.defendTime,0)
 assert.ok(ai.holdOff>0)
})
test('rear contact shares momentum in either argument order',()=>{
 const lead=init(1,4),behind=init(0,0)
 lead.v=30;behind.v=44
 const first={...lead},second={...behind}
 collision(lead,behind);collision(second,first)
 assert.ok(lead.v>30&&behind.v<44)
 assert.ok(Math.abs(lead.v-first.v)<1e-8&&Math.abs(behind.v-second.v)<1e-8)
 assert.ok(lead.s-behind.s>=4.5)
})
test('brake and throttle accept partial gamepad inputs',()=>{
 for(const key of ['gas','brake']){
  const b=init();b.v=24
  const a={...b},c={...b}
  for(let i=0;i<16;i++){
   drive(a,{},0);drive(b,{[key]:.42},0);drive(c,{[key]:true},0)
  }
  assert.ok(b.v>Math.min(a.v,c.v)&&b.v<Math.max(a.v,c.v))
 }
})
