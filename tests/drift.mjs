import test from 'node:test'
import assert from 'node:assert/strict'
import {init,drive,step,wrap} from '../src/physics.js'

for(const id of [0,1]){
 test('drift follows steering from the first tap and countersteer catches progressively '+id,()=>{
  for(const turn of [-1,1])for(const wet of [0,1])for(const speed of [32,62]){
   const car=init(id,0,0),start=car.bearing
   car.v=speed
   let path=0
   for(let i=0;i<48;i++){
    drive(car,{turn,gas:true,hand:true},wet)
    path=wrap(car.bearing-start-car.slip)
    assert.ok(path*turn>=0)
   }
   assert.ok(car.slide)
   const peak=Math.abs(car.slip)
   for(let i=0;i<30;i++){
    drive(car,{turn:-turn,gas:true},wet)
    const next=wrap(car.bearing-start-car.slip)
    assert.ok(Math.abs(next-path)/step<1.85)
    path=next
   }
   assert.ok(Math.abs(car.slip)<peak*.42)
   assert.ok(!car.rail)
  }
 })
 test('neutral release restores traction without changing heading '+id,()=>{
  const car=init(id,0,0)
  car.v=34;car.boost=0
  for(let i=0;i<36;i++)drive(car,{turn:1,hand:true,gas:true},.5)
  assert.ok(car.slide)
  const angle=car.bearing
  for(let i=0;i<96;i++)drive(car,{},.5)
  assert.ok(!car.slide&&Math.abs(car.slip)<.01)
  assert.ok(Math.abs(angle-car.bearing)<1e-9)
  assert.ok(car.boost>0&&car.driftGain>0)
 })
}

test('a brief neutral steering gap keeps a slide controllable without steering for the driver',()=>{
 for(const id of [0,1])for(const wet of [0,1]){
  const car=init(id,0,0)
  car.v=45
  for(let i=0;i<38;i++)drive(car,{gas:true,turn:1,hand:true},wet)
  const peak=car.slip,heading=car.bearing
  for(let i=0;i<10;i++)drive(car,{gas:true,turn:0,hand:true},wet)
  assert.equal(car.bearing,heading)
  assert.ok(car.slide&&car.slip>peak*.73&&car.slip<peak)
  for(let i=0;i<30;i++)drive(car,{gas:true,turn:-1},wet)
  assert.ok(Math.abs(car.slip)<peak*.42)
  assert.equal(car.driftGrace,0)
 }
})
