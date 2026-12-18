import test from 'node:test'
import assert from 'node:assert/strict'
import {drive,init,events,L,slipstream,step} from '../src/physics.js'
import {driveRival,resetRace} from '../src/rivals.js'
import {hit,useItem,targetsFor,powers} from '../src/drops.js'
import {pack,unpack} from '../src/peer.js'

test('Prism Lock selects only the closest car ahead across the lap line and preserves nitro',()=>{
 const car=init(0,L-8),a=init(1,6),b=init(1,24),behind=init(0,L-11)
 const finished=Object.assign(init(1,0),{finished:true})
 const field=[behind,car,finished,b,a]
 Object.assign(a,{v:50,boost:.5,nitro:true})
 car.item='prism'
 useItem(car,field)
 assert.equal(a.disrupted,'prism')
 assert.equal(a.nitro,false)
 assert.ok(![behind,car,finished,b].some(q=>q.disrupted))
 drive(a,{gas:true,boost:true},0)
 assert.ok(!a.nitro&&a.boost>=.5)
 for(let i=0;i<270;i++)drive(a,{gas:true,boost:true},0)
 assert.ok(a.nitro&&!a.disrupted)
 assert.deepEqual(targetsFor('prism',car,[init(1,105),behind]),[])
})

test('Lagoon Wake breaks drafting only for close pursuers in the wake',()=>{
 const car=init(0,10,0),a=init(1,L-1,2),b=init(1,4,-4)
 const field=[car,a,b,init(1,12,0),init(1,2,8),init(1,L-33)]
 for(const q of field)Object.assign(q,{v:60,draft:1,tow:1})
 car.item='wake'
 useItem(car,field)
 for(const q of [a,b]){
  assert.equal(q.v,51)
  slipstream(q,field,step)
  assert.equal(q.draft,0)
  assert.equal(q.tow,0)
  hit('wake',q)
  assert.equal(q.v,51)
 }
 for(const q of [car,...field.slice(3)])assert.equal(q.v,60)
 for(let i=0;i<245;i++)drive(a,{gas:true},.1)
 assert.ok(!a.disrupted)
 a.h=0;car.s=a.s+10;car.x=a.x
 slipstream(a,[car],step)
 assert.ok(a.draft>0)
})

for(const kind of ['wake','prism']){
 test(kind+' is blocked and cleansed by Bubble Shield',()=>{
  const car=Object.assign(init(),{item:'shield',v:60,boost:1})
  useItem(car,[])
  hit(kind,car)
  assert.ok(!car.disrupted&&car.shieldFlash)
  assert.equal(car.v,60)
  const late=init()
  hit(kind,late)
  late.item='shield'
  useItem(late,[])
  assert.ok(late.shieldFlash&&!late.disrupted)
 })
 test('AI waits for a vulnerable '+kind+' target and uses the player effect',()=>{
  const bot=resetRace(events[0],2).ai[0],other=init(0,bot.s+(kind==='wake'?-12:12),0)
  Object.assign(bot,{item:kind,wait:0,v:39})
  Object.assign(other,{active:'shield',v:42})
  driveRival(bot,events[0],[bot,other],step,0)
  assert.equal(bot.item,kind)
  other.active=null
  bot.planIn=0
  driveRival(bot,events[0],[bot,other],step,0)
  assert.equal(other.disrupted,kind)
  assert.equal(other.disruption,powers[kind].duration)
  assert.equal(bot.active,kind)
  assert.equal(bot.item,null)
 })
 test(kind+' status and simultaneous power fit the existing motion packet',()=>{
  const car=Object.assign(init(),{active:'orchid'})
  hit(kind,car)
  const packet=pack(car,1,3)
  const remote=unpack(packet,1,0)
  assert.equal(packet.byteLength,68)
  assert.equal(remote.active,'orchid')
  assert.equal(remote.disrupted,kind)
  assert.ok(Math.abs(remote.disruption-car.disruption)<.011)
 })
}
