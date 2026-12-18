import test from 'node:test'
import assert from 'node:assert/strict'
import {drive,events,init,L,step} from '../src/physics.js'
import {driveRival,resetRace} from '../src/rivals.js'
import {applyPulse,powers,useItem,updateItems} from '../src/drops.js'
import {duel} from '../src/duel.js'

test('a pulse interrupts planned turbo and the rival follows identical physics for the whole hit',()=>{
 const e=events[0],bot=resetRace(e,3).ai[0],caster=init(0,L-10)
 Object.assign(bot,{v:58,push:true,planIn:.04,look:18,target:0,speed:80})
 const player={...bot,pickups:null}
 // Keep both cars away from random pickup effects.
 bot.pickups=player.pickups={take:()=>null}
 caster.item='wave'
 useItem(caster,[bot,player])
 assert.equal(bot.v,58*.65)
 for(let i=0;i<300;i++){
  driveRival(bot,e,[bot],step,.1)
  updateItems(player,null,step)
  drive(player,bot.control,.1,step)
  assert.equal(bot.nitro,false)
  assert.equal(bot.v,player.v)
  assert.equal(bot.pulsed,player.pulsed)
  assert.equal(bot.immunity,player.immunity)
 }
 assert.ok(bot.pulsed<1e-10)
 assert.ok(bot.immunity>3)
 const speed=bot.v
 applyPulse(bot,player)
 assert.equal(player.v,speed)
})

test('player and AI apply every personal ability through the same driving model',()=>{
 const e=events[0]
 for(const kind of Object.keys(powers)){
  const bot=resetRace(e,2).ai[0]
  Object.assign(bot,{v:47,boost:.17,item:kind,draft:.8,slip:.19,slide:true})
  const player={...bot}
  useItem(bot,[]);useItem(player,[])
  for(let i=0;i<30;i++){
   driveRival(bot,e,[bot],step,.7)
   updateItems(player,null,step)
   drive(player,bot.control,.7,step)
   for(const key of ['v','boost','yaw','remaining','active','driftGain'])assert.equal(bot[key],player[key],kind+' '+key)
  }
 }
})

test('guest, host and bot pulses hit the same seats even when the guest has stale remote cars',async t=>{
 const original=globalThis.location
 globalThis.location=new URL('https://example.test/')
 t.after(()=>{globalThis.location=original})
 let server
 const flush=()=>new Promise(resolve=>setImmediate(resolve))
 function client(){
  const u={}
  u.room=duel({
   car:()=>({id:0,paint:{color:{getHex:()=>1234}}}),pace:()=>2,
   button:a=>a,exit(){},show(){},result(){},begin:(race,body)=>Object.assign(u,{race,body}),
   async connect(key,host,hooks){
    if(host){server=hooks;hooks.ready();return ()=>{}}
    const peer={offset:0,send:p=>queueMicrotask(()=>hooks.message(remote,structuredClone(p))),move(){},close(){}}
    const remote={send:p=>queueMicrotask(()=>server.message(peer,structuredClone(p))),move(){}}
    hooks.enter(remote)
    return ()=>{}
   }
  })
  t.after(()=>u.room.stop())
  return u
 }
 const host=client(),guest=client()
 host.room.open();host.room.action('duel-start')
 guest.room.open({course:0,event:0,key:host.room.panel().match(/#r00([\w-]{16})/)[1]})
 await flush()
 host.room.action('duel-launch')
 await flush()
 for(const u of [host,guest]){u.race.count=0;u.race.at=performance.now()-100}
 const bot=host.race.ai.find(a=>a.bot),shield=host.race.ai.find(a=>a.bot&&a!==bot)
 const remote=host.race.ai.find(a=>!a.bot)
 function reset(){
  for(const a of [host.body,guest.body,...host.race.ai])Object.assign(a,{v:60,active:null,pulsed:0,immunity:0,disrupted:null,disruption:0,shieldFlash:0})
  Object.assign(shield,{active:'shield',remaining:5})
 }
 reset()
 guest.body.s=10;remote.s=0;bot.s=82
 guest.room.attack(null,'wave')
 await flush()
 assert.equal(guest.body.v,60)
 assert.equal(host.body.v,39)
 assert.equal(bot.v,39)
 assert.equal(shield.v,60)
 reset()
 bot.s=30
 guest.race.ai.forEach(a=>a.s=500)
 host.room.attack(null,'wave')
 await flush()
 assert.equal(guest.body.v,39)
 assert.equal(bot.v,39)
 assert.equal(host.body.v,60)
 assert.equal(shield.v,60)
 reset()
 Object.assign(bot,{item:'wave',wait:1,planIn:0})
 host.room.advance(host.body,step,.2)
 await flush()
 assert.equal(bot.active,'wave')
 assert.equal(guest.body.v,39)
 assert.equal(host.body.v,39)
 assert.ok(bot.v>59&&shield.v>59)
 assert.equal(remote.v,60)
 reset()
 host.body.active=guest.body.active='shield'
 host.body.remaining=guest.body.remaining=5
 Object.assign(bot,{item:'wave',wait:6,planIn:0})
 host.room.advance(host.body,step,.2)
 await flush()
 for(const car of [host.body,guest.body,shield]){
  assert.ok(car.shieldFlash>0)
  assert.ok(!car.pulsed)
  assert.ok(car.v>=59)
 }
 reset()
 Object.assign(host.body,{s:100,x:0})
 Object.assign(remote,{s:80,x:0})
 Object.assign(guest.body,{s:80,x:0,item:'prism'})
 for(const a of host.race.ai)if(a.bot)a.s=270
 useItem(guest.body,[],guest.room.attack)
 await flush()
 assert.equal(host.body.disrupted,'prism')
 host.body.item='wake'
 useItem(host.body,[],host.room.attack)
 await flush()
 assert.equal(guest.body.disrupted,'wake')
 assert.equal(guest.body.v,51)
 reset()
 Object.assign(guest.body,{active:'shield',remaining:5})
 Object.assign(bot,{s:94,x:0,item:'wake',wait:1,planIn:0})
 host.room.advance(host.body,step,.2)
 await flush()
 assert.equal(bot.active,'wake')
 assert.ok(guest.body.shieldFlash>0&&!guest.body.disrupted)
})

test('Bubble Shield blocks hostile hits for its lifetime and then expires',()=>{
 const car=init(),caster=init(1,22)
 Object.assign(car,{v:64,item:'shield'})
 useItem(car,[])
 for(let i=0;i<7;i++){
  applyPulse(caster,car)
  assert.ok(car.shieldFlash>0)
  assert.equal(car.v,64)
  assert.equal(car.pulsed,0)
  assert.ok(!car.immunity)
  updateItems(car,null,1)
  assert.equal(car.shieldFlash,0)
 }
 assert.equal(car.active,null)
 applyPulse(caster,car)
 assert.equal(car.v,64*.65)
 assert.equal(car.pulsed,2.5)
})

test('raising a shield clears pulse drag without granting a speed boost',()=>{
 const car=init(),caster=init(1,22)
 car.v=68
 applyPulse(caster,car)
 const after=car.v
 car.item='shield'
 useItem(car,[])
 assert.equal(car.v,after)
 assert.equal(car.pulsed,0)
 assert.ok(car.shieldFlash>0)
 const clean={...car,active:null}
 for(const b of [car,clean])drive(b,{gas:true},0)
 assert.equal(car.v,clean.v)
})

test('multiplayer sends shield flashes separately from slowdowns without larger packets',async()=>{
 const {pack,unpack}=await import('../src/peer.js')
 const {follow}=await import('../src/duel.js')
 const car=init(),remote=init()
 for(const kind of Object.keys(powers)){
  car.active=kind
  car.shieldFlash=kind==='shield'?.5:0
  car.pulsed=kind==='shield'?0:1
  const data=pack(car,1,2)
  assert.equal(data.byteLength,68)
  follow(remote,unpack(data,1,0),2.03,step)
  assert.equal(remote.active,kind)
  assert.equal(remote.pulsed,kind!=='shield')
  assert.equal(remote.shieldFlash,kind==='shield')
 }
})
