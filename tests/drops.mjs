import test from 'node:test'
import assert from 'node:assert/strict'
import {init,drive,collision,L,step} from '../src/motion.js'
import {collect,useItem,updateItems,powers,zones} from '../src/drops.js'

test('all 13 rows roll a fresh mystery power on contact on either route and every lap',()=>{
 assert.equal(zones.length,13)
 for(const z of zones){
  assert.equal(z.drops.length,5)
  for(const d of z.drops){
   const b=init(0,z.s+2*L,d.x-z.x)
   b.branch=!!z.x;b.v=71
   assert.equal(collect(b,()=>0),"rush")
   assert.equal(collect(b),undefined)
   assert.ok(useItem(b,[]))
   assert.ok(!useItem(b,[]))
   updateItems(b,[],powers.rush.duration+.01)
   assert.ok(!b.item&&!b.active)
   b.s+=40;updateItems(b,[],step)
   b.s=z.s+3*L;assert.equal(collect(b,()=>.999),"wave")
  }
 }
})
test('Reef Pulse reaches across the start line but misses distant traffic',()=>{
 const b=init(0,L-12),a=init(0,26),far=init(0,262)
 a.v=far.v=40;b.item='wave';b.boost=0
 useItem(b,[a,far])
 assert.ok(a.v===26&&a.pulsed===2.5&&b.boost>0)
 assert.equal(far.v,40)
 updateItems(b,[a,far],3)
 assert.equal(a.pulsed,0)
})
test('Bubble Shield prevents a rear-end impact from draining speed',()=>{
 const b=init(),a=init(0,3)
 b.v=45;b.item='shield';useItem(b,[a]);collision(b,a)
 assert.equal(b.v,45);assert.equal(b.shock,0)
})
test('Vista Rush accelerates, Leaf Grip tightens wet turns without steering for you',()=>{
 const run=kind=>{
  const b=init();b.v=48;b.item=kind;useItem(b,[])
  for(let i=0;i<24;i++)drive(b,{gas:true,turn:1},1)
  return b
 }
 const base=run(null)
 assert.ok(run('rush').v>base.v+3)
 const leaf=run('grip')
 assert.ok(leaf.yaw>base.yaw)
 drive(leaf,{},1)
 assert.equal(leaf.yaw,0)
})
test('braking pauses at rest before reverse engages',()=>{
 const b=init()
 b.v=2
 for(let i=0;i<24;i++)drive(b,{brake:true},0)
 assert.equal(b.v,0)
 for(let i=0;i<36;i++)drive(b,{brake:true},0)
 assert.ok(b.v<0)
})

test('the same orb can award each power and only rolls on successful pickup',()=>{
 let rolls=0
 for(const [i,kind] of Object.keys(powers).entries()){
  const b=init(),random=()=>{rolls++;return i/4}
  b.v=30
  assert.equal(collect(b,random),undefined)
  b.s=zones[0].s
  assert.equal(collect(b,random),kind)
  assert.equal(collect(b,random),undefined)
 }
 assert.equal(rolls,4)
})
