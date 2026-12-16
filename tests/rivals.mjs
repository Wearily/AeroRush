import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {init,resetRace,advanceRace,events,step} from '../src/motion.js'
import {worlds} from '../src/worlds.js'
import {useItem} from '../src/drops.js'

for(const world of worlds)test('all five rivals complete every event in '+world.name,()=>{
 execFileSync(process.execPath,[fileURLToPath(new URL('./circuit-run.js',import.meta.url)),world.id])
})
test('pace changes target speed without teleporting the grid',()=>{
 const r=resetRace(events[0],0),fast=resetRace(events[0],2)
 for(const race of [r,fast])advanceRace(race,init(),step)
 for(let i=0;i<5;i++){
  assert.ok(fast.ai[i].speed>r.ai[i].speed)
  assert.ok(Math.abs(fast.ai[i].s-r.ai[i].s)<.01)
 }
})
test('a rival steers around a slower car and returns to the racing line',()=>{
 const r=resetRace(events[0]),b=init(0,33,-3.6)
 r.ai.length=1
 const a=r.ai[0]
 a.v=29
 let steered=false
 for(let i=0;i<240;i++){
  advanceRace(r,b,step)
  steered||=Math.abs(a.steer)>.1
  assert.equal(b.shock,0)
 }
 assert.ok(steered&&a.s>b.s&&a.passTime<=0)
})
test('a shield and the pulse cooldown block repeat hits',()=>{
 const b=init(),q=init()
 b.v=40
 for(const shield of [true,false,false]){
  b.active=shield?'shield':null
  q.active=null;q.item='wave';useItem(q,[b])
  assert.equal(b.v,shield?40:24)
 }
})

test('Ace accelerates out of a bend and commits to boost on open pavement',()=>{
 const r=resetRace(events[0],3)
 const car=r.ai[0]
 r.ai.length=1
 car.v=20
 advanceRace(r,init(0,-90),step,.1)
 assert.ok(car.speed>car.v)
 assert.equal(car.nitro,true)
 assert.ok(car.boost<1)
})
test('Expert and Ace race hard through the finish line',()=>{
 for(const pace of [2,3]){
  const r=resetRace({start:0,length:42,laps:1},pace)
  r.ai.length=1
  const car=r.ai[0]
  car.v=52
  advanceRace(r,init(0,-90),step,.6)
  assert.ok(car.speed>=80&&car.control.gas&&!car.braking)
 }
})
