import test from 'node:test'
import assert from 'node:assert/strict'
import {init,drive,collision,L,step} from '../src/motion.js'
import {collect,useItem,updateItems,powers,zones,pickupField,respawn} from '../src/drops.js'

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
  const b=init(),random=()=>{rolls++;return i/Object.keys(powers).length}
  b.v=30
  assert.equal(collect(b,random),undefined)
  b.s=zones[0].s
  assert.equal(collect(b,random),kind)
  assert.equal(collect(b,random),undefined)
 }
 assert.equal(rolls,Object.keys(powers).length)
})

test('only the grabbed orb disappears, with one clock shared by the whole grid',()=>{
 let now=4
 const field=pickupField(()=>now),row=zones[0]
 const drivers=row.drops.map(d=>({...init(0,row.s,d.x),v:28,pickups:field}))
 const follower={...drivers[1]}
 assert(collect(drivers[1]))
 assert.deepEqual(row.drops.map(d=>field.available(d.id)),[true,false,true,true,true])
 assert.equal(collect(follower),undefined)
 now+=respawn-.001
 assert.equal(collect(follower),undefined)
 now=4+respawn
 assert(field.available(row.drops[1].id))
 assert(collect(follower))
 assert(pickupField(()=>0).available(row.drops[1].id))
})

test('Solar Cell fills the tank and only charges nitro after expiry',()=>{
 const b=init()
 b.v=30;b.boost=0;b.item='solar'
 useItem(b,[])
 drive(b,{gas:1,boost:true},0)
 assert(b.nitro&&b.boost===1)
 updateItems(b,[],powers.solar.duration+.01)
 drive(b,{gas:1,boost:true},0)
 assert(b.boost<1)
})

test('Orchid Drift doubles scoring and charges boost faster while sliding',()=>{
 const b={...init(),v:44,slip:.31,slide:true,boost:0},normal={...b}
 b.item='orchid';useItem(b,[])
 for(const d of [b,normal])drive(d,{gas:1,hand:true,turn:1},0)
 assert(b.chain>=normal.chain*2&&normal.chain>0)
 assert(b.boost>normal.boost)
})

test('Sky Current extends the slipstream and provides extra pull',async()=>{
 const {slipstream}=await import('../src/motion.js')
 const b={...init(),v:45},normal={...b},leader={...b,s:66}
 b.item='current';useItem(b,[])
 for(const d of [b,normal]){
  slipstream(d,[leader],1)
  drive(d,{gas:1},0)
 }
 assert(b.draft>0&&normal.draft===0&&b.v>normal.v)
})
