import test from 'node:test'
import assert from 'node:assert/strict'
import {init,drive,step} from '../src/motion.js'

function slide(boost=.2,active){
 return Object.assign(init(0,120,2),{v:44,slip:.31,slide:true,boost,active})
}

test('the drift display counts deposited turbo including Orchid and caps at remaining capacity',()=>{
 for(const [active,rate] of [[undefined,.37],['orchid',.84]]){
  const b=slide(.2,active)
  for(let i=0;i<5;i++) drive(b,{gas:true},0)
  assert.ok(b.driftCharging)
  assert.ok(Math.abs(b.driftGain-5*step*rate)<1e-9)
 }
 const b=slide(.999)
 drive(b,{},0)
 assert.ok(Math.abs(b.driftGain-.001)<1e-9)
 drive(b,{},0)
 assert.equal(b.driftCharging,false)
})
test('solar refill, spending turbo and straight driving never add to drift charge',()=>{
 for(const b of [slide(.4,'solar'),slide(),Object.assign(slide(),{slide:false,draft:1})]){
  drive(b,{gas:true,boost:b.slide&&!b.active},0)
  assert.equal(b.driftGain,0)
  assert.equal(b.driftCharging,false)
 }
})
test('drift total holds after straightening and starts fresh on the next slide',()=>{
 const b=slide()
 drive(b,{},0)
 const earned=b.driftGain
 for(let i=0;i<80;i++){
  b.slide=false
  drive(b,{},0)
 }
 assert.ok(b.driftAge>.52&&b.driftAge<.95)
 assert.equal(b.driftGain,earned)
 b.slide=true
 drive(b,{},0)
 assert.ok(Math.abs(b.driftGain-step*.37)<1e-9)
})
