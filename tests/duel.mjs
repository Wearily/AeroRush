import {collect,zones} from '../src/drops.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {directory,preconnect,roomKey,invitation,pack,unpack} from '../src/peer.js'
import {linkEvents,driverName,duel,follow,grid,seats} from '../src/duel.js'
import {beginFinish,rollOut} from '../src/finish.js'
import {worlds} from '../src/worlds.js'
import {init,collision,delta,L} from '../src/physics.js'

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

test('remote prediction coasts briefly, stops during outages and resets at forks',()=>{
 const car=init(),sample={...car,s:100,v:50,time:1}
 follow(car,sample,1.04,.016)
 assert.equal(car.s,102)
 for(let i=0;i<100;i++)follow(car,sample,6,.016)
 assert.ok(Math.abs(car.s-115)<.001)
 follow(car,{...sample,branch:true,x:-6},1.04,.016)
 assert.equal(car.x,-6)
 assert.equal(car.branch,true)
})

test('every multiplayer GP fits a short invite and the picker shows total distance',()=>{
 for(const [course,w] of worlds.entries()){
  assert.equal(w.linkGP.length,2)
  const laps=new Set(w.races.map(r=>r[2]))
  for(const [i,[name,length]] of w.linkGP.entries()){
   assert.ok(name&&length>=2&&!laps.has(length))
   laps.add(length)
   const event=w.races.length+i,key=roomKey()
   assert.deepEqual(invitation('#r'+course+event+key),{course,event,key})
  }
 }
 const room=duel({button:(a,text)=>text,show(){}})
 room.open()
 const panel=room.panel()
 for(const e of linkEvents)assert.ok(panel.includes(e.name)&&panel.includes((e.length/1000).toFixed(2)+' km'))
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

test('late motion cannot swap the order of cars across a bumper or door',()=>{
 const a=init(0,L+6,0),b=init(1,0,0)
 a.v=75;b.v=20
 collision(a,b,-5,0)
 assert(delta(b.s,a.s)>=4.5&&a.v<75&&b.v>20)
 a.s=b.s;a.x=3;a.lat=5
 collision(a,b,0,-2.5)
 assert(b.x-a.x>=2.12&&a.impact<0&&b.impact>0)
 // A clean pass with room to spare.
 a.s=b.s+6;a.x=5;b.x=0
 collision(a,b,-5,5)
 assert.equal(a.s,b.s+6)
})

test('one invite supports six players, full rooms, AI substitution, scoring and rematches',async t=>{
 const old=globalThis.location
 globalThis.location=new URL('https://example.test/game/')
 t.after(()=>{globalThis.location=old})
 let hub
 const users=[]
 function create(){
  const u={html:'',id:users.length,model:1,paint:0x123456}
  users.push(u)
  u.room=duel({
   car:()=>({id:u.model,paint:{color:{getHex:()=>u.paint}}}),
   customize(id,color){u.model=id;u.paint=color??u.paint},
   pace:()=>u.id===0?2:1,button:a=>a,moveRoom:(dest,host)=>{u.moved={dest,host}},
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
 host.room.action('duel-select5')
 assert.equal(hub,undefined)
 assert.match(host.html,/Reef Endurance GP/)
 host.room.action('duel-start')
 const invite=invitation(host.html.match(/#r05[\w-]{16}/)[0])
 for(let i=1;i<7;i++)create().room.open(invite)
 await flush()
 assert.match(users.pop().html,/All six seats/)
 for(const p of users){
  assert.match(p.html,/6 \/ 6/)
  assert.ok(p.html.includes('4 laps · '+(4*L/1000).toFixed(2)+' km'))
 }
 host.room.action('duel-car0')
 users[1].room.action('duel-car0')
 users[1].room.action('duel-paint2')
 await flush()
 host.room.rename('Aqua')
 users[1].room.rename('  Blue & Sky  ')
 await flush()
 for(const p of users){
  assert.equal(p.room.nameFor(0),'Aqua')
  assert.equal(p.room.nameFor(1),'Blue & Sky')
  assert.match(p.room.panel(),/Blue &amp; Sky/)
  assert.match(p.room.panel(),/background:#9aff00/)
  assert.equal((p.room.panel().match(/<b>Cirrus/g)||[]).length,2)
 }
 const before=performance.now()
 host.room.action('duel-launch')
 await flush()
 // No render calls or readiness packets, including for background tabs.
 assert(host.r.at>=before+3000&&host.r.at<=performance.now()+3000)
 for(const p of users){
  assert.equal(p.r.difficulty,2)
  assert.equal(p.r.e.length,4*L)
  assert.equal(p.r.ai.length,5)
  assert.equal([p.b,...p.r.ai].find(a=>a.seat===1).id,0)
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
 assert.equal(sender.r.ai.some(a=>a.sample),false)
 const racers=users.slice(3,5)
 for(const p of racers){
  Object.assign(p.b,{s:58,x:0,v:35})
  p.r.count=0;p.room.transmit()
 }
 await flush()
 const orb=zones[0].drops[2]
 for(const p of racers)collect(p.b)
 await flush()
 assert.equal(racers.filter(p=>p.b.item).length,1)
 for(const p of users){
  assert(!p.r.pickups.available(orb.id))
  assert(p.r.pickups.available(orb.id+1))
  assert.equal(p.r.pickups.pending,null)
 }
 const remote=receiver.r.ai.find(a=>a.seat===1)
 assert.equal(remote.sample.s,42)
 // Guest-to-guest rear end, using only the relayed motion packet.
 receiver.b.s=39;receiver.b.x=sender.b.x;receiver.b.v=55
 receiver.room.advance(receiver.b,1/120,.2)
 assert(remote.s-receiver.b.s>=4.5&&receiver.b.v<55)
 const leaving=users.at(-1)
 leaving.r.count=0
 Object.assign(leaving.b,{active:'grip',pulsed:2.5,v:28})
 leaving.room.transmit()
 await flush()
 users.pop().room.stop()
 await flush()
 for(const p of users)assert.equal(p.r.ai.filter(a=>a.bot).length,1)
 const bot=host.r.ai.find(a=>a.bot)
 assert.equal(bot.active,'grip')
 assert.ok(bot.remaining>0&&bot.remaining<=6)
 assert.ok(bot.pulsed>0&&bot.pulsed<=2.5&&bot.immunity>bot.pulsed)
 assert.equal(bot.v,28)
 for(let i=0;i<80;i++)host.room.advance(host.b,1/120,.2)
 assert(bot.v>0)
 bot.s=120;host.b.s=114;host.b.x=bot.x;host.b.v=60
 host.room.advance(host.b,1/120,.2)
 host.b.s=bot.s-3
 host.room.advance(host.b,1/120,.2)
 assert(bot.s-host.b.s>=4.5&&host.b.v<60)
 const line=host.r.e.start+host.r.e.length
 // Lose the final motion packet. The reliable score seeds the rollout.
 sender.b.s=line+.1;sender.b.v=60
 assert(sender.room.advance(sender.b,1/120,.2))
 beginFinish(sender.r,sender.b)
 const result=sender.r.result
 await flush()
 assert(remote.finished&&remote.s>=line)
 bot.s=line+.1
 for(let i=0;i<60;i++){
  host.room.advance(host.b,1/120,.2)
  receiver.room.advance(receiver.b,1/120,.2)
  sender.room.after(1/120,.2)
  rollOut(sender.r,sender.b,1/120)
 }
 assert(bot.s>line+5&&remote.s>line+15&&sender.b.s>line+15)
 assert.equal(sender.r.result,result)
 await flush()
 const watched=sender.r.ai.find(a=>a.bot)
 assert(watched.finished)
 for(const u of users.filter(u=>u!==sender)){
  u.b.s=u.r.e.start+u.r.e.length+1
  assert(u.room.advance(u.b,1/120,.2))
 }
 await flush()
 const standings=sender.room.results(String)
 for(let i=0;i<120;i++)sender.room.after(1/120,.2)
 assert(watched.s>line+10)
 assert.equal(sender.room.results(String),standings)
 for(const u of users)u.room.action('duel-again')
 await flush()
 assert.match(host.room.results(String),/duel-launch/)
 host.room.action('duel-launch')
 await flush()
 for(const u of users){
  assert.equal(u.r.ai.filter(a=>a.bot).length,1)
  assert.equal(u.r.finished,false)
  assert(u.r.pickups.available(orb.id))
 }
 // A finished host can launch with one ready guest, even with racers on track.
 const finish=u=>{u.b.s=line+1;assert(u.room.advance(u.b,1/120,.2))}
 finish(sender);finish(receiver);finish(host)
 await flush()
 sender.room.action('duel-again')
 await flush()
 assert.match(host.room.results(String),/2 \/ 5 drivers joining/)
 host.room.action('duel-launch')
 await flush()
 assert.equal(host.r.ai.filter(a=>a.bot).length,4)
 assert.equal(sender.r.ai.filter(a=>a.bot).length,4)
 assert.match(receiver.room.panel(),/Join next race|duel-again/)
 assert.match(users[3].room.panel(),/AI is driving/)
 receiver.room.action('duel-again')
 await flush()
 finish(host)
 host.room.action('duel-launch')
 await flush()
 assert.equal(receiver.r.ai.filter(a=>a.bot).length,4)
 assert.equal(receiver.r.finished,false)
 assert(host.r.ai.find(a=>a.seat===1).bot)
 assert(!host.r.ai.find(a=>a.seat===2).bot)
 finish(host)
 await flush()
 assert.match(host.room.results(String),/duel-change/)
 assert.doesNotMatch(sender.room.results(String),/duel-change/)
 host.room.action('duel-change')
 host.room.action('duel-world2')
 assert.match(host.room.results(String),/Sunset<br>Marina/)
 host.room.action('duel-cancel')
 assert.ok(!host.room.choosing)
 host.room.action('duel-change')
 host.room.action('duel-select3')
 assert.ok(host.room.choosing)
 assert.equal(host.moved,undefined)
 host.room.action('duel-start')
 await flush()
 for(const u of users){
  assert.match(u.room.panel(),/Island Loop · 2 laps/)
  assert.equal(u.room.nameFor(1),'Blue & Sky')
 }
 host.room.action('duel-launch')
 await flush()
 for(const u of users){
  assert.equal(u.r.e.laps,2)
  assert.equal(u.r.ai.filter(a=>a.bot).length,1)
 }
 host.b.s=L+1
 assert.equal(host.room.advance(host.b,1/120,.2),false)
 assert.equal(host.r.lap,2)
 finish(host)
 host.room.action('duel-change')
 host.room.action('duel-world1')
 host.room.action('duel-select4')
 assert.ok(host.room.choosing)
 assert.equal(host.moved,undefined)
 host.room.action('duel-start')
 await flush()
 await new Promise(resolve=>setTimeout(resolve,300))
 assert.equal(host.moved.dest.course,1)
 assert.equal(host.moved.dest.event,4)
 for(const u of users){
  assert.equal(u.moved.host,u===host)
  assert.deepEqual(u.moved.dest,host.moved.dest)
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

test('room nicknames are short plain text',()=>{
 assert.equal(driverName(' <b> Re\u202eef </b> '),'b Reef /b')
 assert.equal(driverName('1234567890123456789'),'1234567890123456')
 assert.equal(driverName(9),'')
})

test('a failed invite starts a fresh peer and ignores stale callbacks',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const trace=[],peers=[]
 const close=await directory('invite',false,{
  status:()=>{},error:assert.fail,enter:c=>trace.push(c)
 },async(key,host,hooks)=>{
  peers.push(hooks)
  return ()=>trace.push('closed')
 })
 peers[0].error('offline')
 t.mock.timers.tick(1000)
 await Promise.resolve()
 peers[0].enter('late')
 peers[1].enter('new')
 close()
 t.mock.timers.tick(40000)
 assert.deepEqual(trace,['closed','new','closed'])
 assert.equal(peers.length,2)
})

test('lost seat requests retry on the same link and lobby disconnects recover once',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const old=globalThis.location
 globalThis.location=new URL('https://example.test/game/')
 t.after(()=>{globalThis.location=old})
 const peers=[],sent=[]
 const room=duel({button:a=>a,car:()=>({id:1,paint:{color:{getHex:()=>0}}}),
  show(){},exit(){},async connect(key,host,hooks){
   const c={send:p=>sent.push(p)}
   peers.push({c,hooks});hooks.enter(c)
   return ()=>{}
  }})
 room.open({course:0,event:0,key:'abcdefghijklmnop'})
 assert.equal(sent.length,1)
 t.mock.timers.tick(810)
 assert.equal(sent.length,2)
 const {hooks,c}=peers[0]
 const roster=seats()
 roster[0].bot=roster[1].bot=false
 hooks.message(c,{type:'lobby',version:7,roster,seat:1})
 t.mock.timers.tick(5000)
 assert(!room.connecting)
 assert.equal(sent.length,2)
 hooks.leave(c)
 assert.equal(peers.length,2)
 assert(room.connecting)
 hooks.message(c,{type:'lobby',version:7,roster,seat:1})
 assert(room.connecting)
 peers[1].hooks.leave(peers[1].c)
 assert.match(room.panel(),/duel-retry/)
 assert.equal(peers.length,2)
 room.stop()
})

test('variable packet delays and short blackouts do not freeze or jump a moving rival',()=>{
 const car=init(0,0,0)
 let sample
 for(let frame=0;frame<600;frame++){
  const t=frame/60,at=t-[.05,.083,.1,.12,.05,.13,.06,.04][frame%8]
  if(!sample||at>sample.time&&frame%120<107){
   sample={...init(0,at*65,3*Math.sin(at*2)),time:at,v:65,lat:6*Math.cos(at*2)}
  }
  const before=car.s
  follow(car,sample,t,1/120)
  follow(car,sample,t,1/120)
  if(frame>30){
   assert.ok(car.s-before>.1&&car.s-before<1.5)
   assert.ok(Math.abs(car.x-3*Math.sin(2*t))<1.5)
  }
 }
})

test('a saved driver name prefills host and invite forms and can be cleared',t=>{
 const values=new Map()
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}
 for(const [key,value] of Object.entries({localStorage:storage,location:new URL('https://example.test/')})){
  const original=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{configurable:true,value})
  t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key])
 }
 const create=()=>duel({button:a=>a,show(){},car:()=>({id:0,paint:{color:{getHex:()=>1}}}),connect:async()=>()=>{}})
 const invite={course:0,event:1,key:'abcdefghijklmnop'}
 const first=create()
 first.open(invite)
 first.rename(' Reef & Wave ')
 first.stop()
 const host=create()
 host.open()
 host.action('duel-start')
 assert.match(host.panel(),/value="Reef &amp; Wave"/)
 host.stop()
 const guest=create()
 guest.open(invite)
 assert.match(guest.panel(),/value="Reef &amp; Wave"/)
 guest.rename('')
 guest.stop()
 assert.equal(values.has('aeroDriver'),false)
 const fresh=create()
 fresh.open(invite)
 assert.match(fresh.panel(),/autocomplete="nickname" value=""/)
 fresh.stop()
})
