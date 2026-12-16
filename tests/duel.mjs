import {test} from 'node:test'
import assert from 'node:assert/strict'
import {preconnect,roomKey,invitation,pack,unpack} from '../src/peer.js'
import {duel,follow,grid,seats} from '../src/duel.js'
import {init} from '../src/physics.js'

test('motion packets reject stale, malformed, wrong-round and out-of-bounds states',()=>{
 const car={...init(),s:152.25,v:63.5,branch:true,active:'wave',braking:true}
 const packet=pack(car,2,7)
 assert.equal(packet.byteLength,68)
 const sample=unpack(packet,2,6)
 for(const k of ['s','v','branch','active','braking'])assert.equal(sample[k],car[k])
 assert.equal(unpack(packet,2,7),undefined)
 assert.equal(unpack(packet,3,0),undefined)
 assert.equal(unpack(packet.slice(4),2,0),undefined)
 new Float32Array(packet)[4]=Infinity
 assert.equal(unpack(packet,2,0),undefined)
 assert.equal(unpack(pack({...car,v:555},2,7),2,1),undefined)
})

test('remote prediction stops after 120 ms of missing packets and snaps on branch changes',()=>{
 const car=init(),sample={...car,s:100,v:50,time:1}
 follow(car,sample,1.04,.016)
 assert.equal(car.s,102)
 for(let i=0;i<50;i++)follow(car,sample,6,.016)
 assert.ok(Math.abs(car.s-106)<.001)
 follow(car,{...sample,branch:true,x:-6},1.04,.016)
 assert.equal(car.x,-6)
 assert.equal(car.branch,true)
})

test('short invite pins the map and event without connection data',()=>{
 const key=roomKey()
 assert.equal(key.length,16)
 assert.deepEqual(invitation('#r32'+key),{course:3,event:2,key})
 assert.equal(invitation('#r32'+key+'?'),null)
 assert.equal(invitation('#r0'),null)
})
test('all six seats start on a clear, staggered grid with different AI profiles',()=>{
 const roster=seats()
 roster[0].bot=false
 const cars=grid(roster,{start:0})
 assert.equal(new Set(cars.map(a=>[a.s,a.x].join())).size,6)
 assert.deepEqual(cars.filter(a=>a.bot).map(a=>a.index),[0,1,2,3,4])
})

test('one invite supports six players, full rooms, AI substitution, scoring and rematches',async t=>{
 const old=globalThis.location
 globalThis.location=new URL('https://example.test/game/')
 t.after(()=>{globalThis.location=old})
 let hub
 const users=[]
 function create(){
  const u={html:'',id:users.length}
  users.push(u)
  u.room=duel({
   car:()=>({id:1,paint:{color:{getHex:()=>0x123456}}}),
   pace:()=>2,button:a=>a,
   show:()=>{u.html=u.room.panel()},begin:(r,b)=>{u.r=r;u.b=b},
   result:()=>{},exit:()=>{},
   async connect(key,host,hooks){
    if(host){hub=hooks;hooks.ready();return ()=>{}}
    const client={move:data=>queueMicrotask(()=>hub.motion(other,data.slice(0))),send:p=>queueMicrotask(()=>hub.message(other,structuredClone(p)))}
    const other={offset:0,move:data=>queueMicrotask(()=>hooks.motion(client,data.slice(0))),send:p=>queueMicrotask(()=>hooks.message(client,structuredClone(p))),close(){}}
    hooks.enter(client)
    return ()=>hub.leave(other)
   }
  })
  return u
 }
 const flush=()=>new Promise(r=>setImmediate(r))
 const host=create()
 host.room.open()
 host.room.action('duel-host0')
 const invite=invitation(host.html.match(/#r00[\w-]{16}/)[0])
 for(let i=1;i<7;i++)create().room.open(invite)
 await flush()
 assert.match(users.pop().html,/All six seats/)
 for(const p of users)assert.match(p.html,/6 \/ 6/)
 const before=performance.now()
 host.room.action('duel-launch')
 await flush()
 // No render calls or readiness packets, including for background tabs.
 assert(host.r.at>=before+3000&&host.r.at<=performance.now()+3000)
 for(const p of users){
  assert.equal(p.r.ai.length,5)
  assert.equal(p.r.ai.some(a=>a.bot),false)
 }
 await flush()
 assert(users.every(u=>u.r.at===host.r.at&&u.r.at>0))
 // The host does not call transmit between the two guests.
 const sender=users[1],receiver=users[2]
 for(const p of users)p.r.at=performance.now()-100
 sender.r.count=0
 sender.b.s=42
 sender.room.transmit()
 await flush()
 const remote=receiver.r.ai.find(a=>a.seat===1)
 assert.equal(remote.sample.s,42)
 assert.equal(sender.r.ai.some(a=>a.sample),false)
 users.pop().room.stop()
 await flush()
 for(const p of users)assert.equal(p.r.ai.filter(a=>a.bot).length,1)
 const bot=host.r.ai.find(a=>a.bot)
 for(let i=0;i<80;i++)host.room.advance(host.b,1/120,.2)
 assert(bot.v>0)
 for(const u of users){
  u.b.s=u.r.e.start+u.r.e.length+1
  assert(u.room.advance(u.b,1/120,.2))
 }
 await flush()
 for(const u of users)u.room.action('duel-again')
 await flush()
 assert.match(host.room.results(String),/duel-launch/)
 host.room.action('duel-launch')
 await flush()
 for(const u of users){
  assert.equal(u.r.ai.filter(a=>a.bot).length,1)
  assert.equal(u.r.finished,false)
 }
 host.room.stop()
})


test('invite negotiation starts before the scene loads and hands off one connection',async()=>{
 const trace=[],client={}
 let hooks
 const connect=preconnect('abc',msg=>trace.push(msg),async(key,host,early)=>{
  assert.equal(key,'abc')
  assert.equal(host,false)
  hooks=early
  early.status('negotiating')
  early.enter(client)
  return ()=>trace.push('closed')
 })
 assert.deepEqual(trace,['negotiating','Host found · Loading track…'])
 const close=await connect('abc',false,{
  status:()=>{},enter(c){assert.equal(c,client);trace.push('joined')},
  message(c,p){trace.push(p.type)}
 })
 hooks.message(client,{type:'lobby'})
 close()
 assert.deepEqual(trace.slice(2),['joined','lobby','closed'])
})
