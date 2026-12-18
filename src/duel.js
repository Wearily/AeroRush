import {circuit} from './circuit.js'
import {routeThumb,eventScene,worldPicker} from './previews.js'
import {coast} from './finish.js'
import {targetsFor,hit,pulseImmunity,pickupField,pickups,powers} from './drops.js'
import {roomKey,directory,pack,unpack} from './peer.js'
import {world,worlds} from './worlds.js'
import {events as baseEvents,init,L,pathHeading,clamp,wrap,ease,slipstream,lane,delta,collision} from './physics.js'
import {clock as bestTime} from './records.js'
import {resetRace,driveRival,difficulties} from './rivals.js'

// Append host options so existing short links retain their event indices.
export const linkEvents=baseEvents.concat(world.linkGP.map(([name,laps])=>({name,laps,start:0,length:laps*L})))
const schedules=new Map([[world,linkEvents]])
function schedule(w){
 if(!schedules.has(w)){
  const length=circuit(w).getLength()
  schedules.set(w,w.races.concat(w.linkGP.map(([name,n])=>[name,0,n])).map(([name,start,n])=>({name,start:start*length,length:n*length,laps:Math.ceil(n)})))
 }
 return schedules.get(w)
}
function distance(e){
 return (e.laps>1?e.laps+' laps':'Sprint')+' · '+(e.length/1000).toFixed(2)+' km'
}

const now=()=>performance.now()
const field=id=>globalThis.document?.getElementById(id)
const valid=p=>p&&[0,1].includes(p.id)&&Number.isInteger(p.color)&&p.color>=0&&p.color<=0xffffff
export function driverName(value){
 return typeof value==='string'?Array.from(value.normalize('NFC').replace(/[\p{Cc}\p{Cf}<>]/gu,'').replace(/\s+/gu,' ').trim()).slice(0,16).join(''):''
}
// Local storage remembers the driver across visits. Restricted browsers
// may still allow tab storage when persistent storage is unavailable.
function cachedDriver(fallback){
 for(const area of ['localStorage','sessionStorage']){
  try{
   const storage=globalThis[area]
   if(storage)return driverName(storage.getItem('aeroDriver'))
  }catch{}
 }
 return fallback
}
function saveDriver(name){
 for(const area of ['localStorage','sessionStorage']){
  try{
   const storage=globalThis[area]
   if(name)storage?.setItem('aeroDriver',name)
   else storage?.removeItem('aeroDriver')
  }catch{}
 }
}
const htmlName=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;')
const colors=[0xf4faff,0x0065f6,0x9aff00,0xff2a38,0xc592fd,0xb7d1e9]
export function seats(){
 return colors.map((color,i)=>({id:i?1-i%2:0,color,bot:true}))
}
export function grid(roster,e,pace=2){
 const bots=resetRace(e,pace).ai
 return roster.map(({id,bot},i)=>{
  const s=e.start-7*Math.floor(i/2),x=i%2?-3.6:3.6
  return {...bots[Math.max(i-1,0)],...init(id,s,x),bot,seat:i,lane:x}
 })
}
// Advance between packets and ease only the error. Keep the local car and
// collision simulation on the current tick without a playback buffer.
export function follow(car,sample,elapsed,dt){
 if(!sample)return
 const age=Math.max(0,elapsed-sample.time)
 // Coast through jitter, then taper to a stop during a prolonged outage.
 const ahead=Math.min(age,.2)+.1*(1-Math.exp(-Math.max(0,age-.2)*10))
 const rate=sample.rate??sample.v,side=sample.side??sample.lat
 const s=sample.s+rate*ahead,x=sample.x+clamp(side,-14,14)*Math.min(ahead,.12)
 const snap=Math.abs(car.s-s)>32||car.branch!==sample.branch
 const speed=Math.exp(-Math.max(0,age-.2)*10)
 const ds=rate*dt*speed,dx=age<.12?side*dt:0
 const mix=1-Math.exp(-13*dt)
 car.s=snap?s:car.s+ds+clamp((s-car.s-ds)*mix,-24*dt,24*dt)
 car.x=snap?sample.x:car.x+dx+clamp((x-car.x-dx)*mix,-12*dt,12*dt)
 car.h+=wrap(sample.h-car.h)*(snap?1:1-Math.exp(-24*dt))
 for(const key of ['angle','roll','pitch','lift','travel'])car[key]=ease(car[key],sample[key],30,dt)
 for(const key of ['branch','v','lat','impact','rpm','braking','active','pulsed','shieldFlash','disrupted','disruption','nitro'])car[key]=sample[key]
 car.spin=sample.spin+sample.v*ahead/.354
}

export function duel({button,show,car,begin,exit,result,pace,previewBest,preview,picked,moveRoom,paints=()=>colors,customize,connect=directory}){
 const events=linkEvents
 let stopNetwork,generation=0,state,notice='',host,key,event,code,roster,me,server
 const clients=new Map()
 let choosing,selected=0,transfer,moveTimer,preferred,expected=0
 let retryInvite,nickname='',rejoined=false

 let match,cars,previous,round,nextMove,times,ready,lag,joinTimer
 function stop(){
  clearTimeout(joinTimer);clearTimeout(moveTimer);choosing=transfer=null
  generation++;stopNetwork?.();stopNetwork=null
  clients.clear();server=match=null;round=0;lag=0;code=''
 }
 function lobby(next,message=''){
  if(next!=='wait')clearTimeout(joinTimer)
  state=next;notice=message;show()
  if(next==='room')preview?.(event,me,roster)
 }
 function fail(message){stop();exit();lobby('error',message)}
 function open(invite,handoff,initial=world){
  stop();retryInvite=null;rejoined=false
  expected=handoff?.expected||0
  preferred=handoff?.seat
  nickname=handoff?driverName(handoff.name):cachedDriver(nickname)
  if(!invite){
   choosing=initial;selected=0
   return lobby('pick')
  }
  if(!events[invite.event]||worlds[invite.course]!==world)return fail('This link is invalid. Ask for a new invitation.')
  if(preferred===0)return join(true,invite.event,invite.key)
  retryInvite=invite
  join(false,invite.event,invite.key)
 }
 function profile(){
  const player=car()
  return {id:player.id,color:player.paint.color.getHex(),bot:false,name:nickname}
 }
 function nameFor(i){
  return roster[i].bot?'AI '+i:driverName(roster[i].name)||(i===0?'Host':'Driver '+(i+1))
 }
 function renamed(seat,value){
  if(!roster[seat]||roster[seat].bot)return
  roster[seat].name=driverName(value)
  const label=field('driver'+seat)
  if(label)label.textContent=nameFor(seat)
  if(host)send('name',{seat,name:roster[seat].name})
 }
 function rename(value){
  const name=driverName(value)
  if(name===nickname)return
  nickname=name
  saveDriver(name)
  if(state!=='room'&&state!=='wait')return
  if(me>=0)renamed(me,name)
  if(!host&&server)send('name',{name})
 }
 function selection(seat,p){
  if(match||!valid(p)||!roster[seat]||roster[seat].bot)return
  roster[seat].id=p.id;roster[seat].color=p.color
  if(host&&state==='room')sync()
 }
 function choose(id,color){
  if(match||!customize||!['room','wait'].includes(state))return
  customize(id,color)
  const p=profile()
  if(me>=0)selection(me,p)
  if(!host&&server)send('customize',p)
  if(!host||state==='wait')show()
 }
 function broadcast(p){
  for(const c of clients.values())c.send(p)
 }
 function send(type,info={}){
  const p={type,round,...info}
  if(host)broadcast(p)
  else server.send(p)
 }
 function sync(){
  for(const [seat,c] of clients)c.send({type:'lobby',roster,seat,round,version:7})
  lobby('room')
 }
 function canStart(){
  return host&&Array.from(clients.values()).every(c=>c.offset!=null)
 }
 function report(){
  if(match?.finished&&!choosing&&!transfer)result()
 }
 function starters(){
  let n=1
  for(const seat of clients.keys())if(ready.has(seat))n++
  return n
 }
 // The countdown itself gives browsers time to draw. A throttled background
 // tab must never hold the other five drivers at the line.
 function start(at,difficulty){
  round++;state='race'
  times=Array(6).fill(null);ready=new Set();nextMove=0
  const e=events[event]
  cars=grid(roster,e,difficulty)
  previous=cars.map(a=>({s:a.s,x:lane(a)}))
  match={net:true,host,e,at,difficulty,eventIndex:event,ai:cars.filter(a=>a.seat!==me),count:3,rank:me+1,elapsed:0,lap:1,finished:false}
  const race=match,clock=()=>Math.max(0,(now()-race.at)/1000)
  const notify=(seat,id,until,kind)=>send('taken',{seat,id,until,kind})
  match.pickups=pickupField(clock,host?notify:null,host?null:id=>send('claim',{id,at:clock()}))
  for(const a of cars)a.pickups=match.pickups
  begin(match,cars[me],roster)
 }
 function launch(){
  if(!canStart()||match&&!match.finished)return
  // Preserve connections and selections for guests sitting out this round.
  // AI controls their seats until they opt back in for a subsequent race.
  if(match)for(const seat of clients.keys())roster[seat].bot=!ready.has(seat)
  const at=now()+3000,difficulty=pace()
  for(const [seat,c] of clients){
   if(roster[seat].bot)c.send({type:'standby',round})
   else c.send({type:'start',round,at:at+c.offset,roster,difficulty})
  }
  start(at,difficulty)
 }
 function score(seat,time,pose){
  if(times[seat]!=null||!Number.isFinite(time)||time<0||time>1e6)return
  const a=cars[seat]
  // Send the crossing reliably. The last motion datagram can be lost or late.
  if(pose&&[pose.x,pose.v,pose.h].every(Number.isFinite)){
   a.s=match.e.start+match.e.length
   a.x=clamp(pose.x,-8.85,8.85);a.v=clamp(pose.v,0,160)
   a.h=wrap(pose.h);a.branch=!!pose.branch
  }
  times[seat]=time;a.finished=true
  a.active=a.disrupted=null;a.disruption=0;a.braking=a.nitro=false;a.pulsed=a.shieldFlash=0
  const crossing={time,pose:{x:a.x,v:a.v,h:a.h,branch:a.branch}}
  if(host)send('score',{seat,...crossing})
  else if(seat===me)send('finish',crossing)
  report()
 }
 function again(seat){
  if(state==='standby'){
   if(seat===me&&!ready.has(me)){ready.add(me);send('again');show()}
   return
  }
  if(!match||!roster[seat].bot&&times[seat]==null)return
  ready.add(seat)
  if(host)send('ready',{seats:[...ready]})
  else send('again')
  report()
 }
 // Resolve the range once at the host. Each driver owns its own shields,
 // cooldowns and velocity, never the interpolated copy on another machine.
 function fire(seat,kind,pose){
  if(!Object.hasOwn(powers,kind)||!powers[kind].attack)return
  if(times[seat]!=null||now()<match.at)return
  const source=cars[seat],last=source.sample||source
  // The reliable activation can arrive before the latest motion packet.
  const origin=pose&&Number.isFinite(pose.s)&&Number.isFinite(pose.x)&&
   Math.abs(pose.s-last.s)<24&&Math.abs(pose.x)<=15&&pose.branch===last.branch&&
   Math.abs(pose.x-last.x)<6?pose:source
  let targets=0
  for(const a of targetsFor(kind,origin,cars,source)){
   targets|=1<<a.seat
   if(a.seat===me||a.bot)hit(kind,a)
  }
  send('hit',{seat,kind,targets})
 }
 function replace(seat){
  roster[seat]={...roster[seat],bot:true}
  const a=cars[seat]
  if(a.bot)return
  // Motion packets carry flags, so estimate remaining time from the first
  // packet of each effect instead of erasing or restarting it on takeover.
  if(host&&a.sample&&!a.finished){
   const at=Math.max(a.sample.time,(now()-match.at)/1000)
   a.v=a.sample.v
   a.pulsed=a.sample.pulsed?Math.max(0,a.hitAt+powers.wave.duration-at):0
   a.disruption=Math.max(0,a.sample.disruption-(at-a.sample.time))
   a.disrupted=a.disruption?a.sample.disrupted:null
   a.immunity=Math.max(0,(a.immuneUntil??0)-at)
   a.remaining=a.sample.active?Math.max(0,a.activeUntil-at):0
   a.active=a.remaining?a.sample.active:null
  }
  a.bot=true;a.sample=null;a.planIn=0
  a.bearing=pathHeading(a.s,a.branch)+a.h
  if(host)send('replace',{seat})
  report()
 }
 function leave(c){
  if(!host){
   if(transfer)return depart()
   if(!match&&retryInvite&&!rejoined){
    stop();rejoined=true
    return join(false,retryInvite.event,retryInvite.key)
   }
   return fail('The host left or the connection was lost. Ask for a new link.')
  }
  if(clients.get(c.seat)!==c)return
  clients.delete(c.seat);ready?.delete(c.seat)
  if(transfer){if([...clients.values()].every(client=>client.moving))depart();return}
  if(match)replace(c.seat)
  else {roster[c.seat]=seats()[c.seat];sync()}
 }
 function accept(c,p){
  if(p.key!==key||p.course!==world.id||p.event!==event||!valid(p))return
  // A repeated seat request only needs its original confirmation.
  if(c.seat!=null){
   if(!match&&clients.get(c.seat)===c)c.send({type:'lobby',roster,seat:c.seat,round,version:7})
   return
  }
  if(p.version!==7){
   c.send({type:'reject',refresh:true})
   setTimeout(()=>c.close(),1000);return
  }
  const seat=Number.isInteger(p.preferred)&&p.preferred>0&&roster[p.preferred]?.bot?p.preferred:roster.findIndex(r=>r.bot)
  if(match||seat===-1){
   c.send({type:'reject',full:!match})
   setTimeout(()=>c.close(),1000);return
  }
  c.seat=seat;clients.set(seat,c)
  roster[seat]={id:p.id,color:p.color,bot:false,name:driverName(p.name)}
  sync()
 }
 // The host serializes contenders for a specific orb, including its own AI.
 // Allow for a few frames of skew between the control and motion channels.
 function claim(c,p){
  const field=match.pickups,a=cars[c.seat],drop=pickups[p.id]
  if(!Number.isInteger(p.id)||!drop)return
  const time=field.clock(),sample=a.sample??a
  const slack=12+Math.min(24,Math.abs(sample.v)*.23)
  if(!a.finished&&time>0&&Number.isFinite(p.at)&&Math.abs(p.at-time)<2&&
     Math.abs(delta(drop.s,sample.s))<slack&&Math.abs(lane(sample)-drop.x)<6&&
     field.take(a,p.id))return
  c.send({type:'denied',round,id:p.id,until:field.until[p.id]})
 }
 function pickupResult(p){
  if(!Number.isInteger(p.id)||!pickups[p.id]||!Number.isFinite(p.until))return
  const field=match.pickups
  field.until[p.id]=Math.max(field.until[p.id],p.until)
  if(field.pending!==p.id||p.type==='taken'&&p.seat!==me)return
  field.pending=null
  const b=cars[me]
  if(p.type==='taken'&&!b.finished&&!b.item&&!b.active&&Object.hasOwn(powers,p.kind)){
   b.item=p.kind;b.spark=.55;b.lastDrop=pickups[p.id].s
   picked?.()
  }
 }
 // Reuse the current channels within a world. A different world needs
 // a page load, so only send the destination over the reliable channel.
 function regroup(index){
  event=index;match=null;choosing=null;ready=new Set()
  code=location.origin+location.pathname+'#r'+worlds.indexOf(world)+event+key
  if(retryInvite)retryInvite.event=index
  exit()
  if(host){
   for(const seat of clients.keys())roster[seat].bot=false
   sync()
  }else lobby('wait','Updating the grid…')
 }
 function depart(){
  if(!transfer)return
  const next=transfer,identity={seat:me,name:nickname,expected:host?expected:0}
  stop()
  moveRoom(next,host,identity)
 }
 function change(index){
  if(!choosing||!schedule(choosing)[index]||transfer)return
  const course=worlds.indexOf(choosing)
  if(choosing===world){
   send('course',{course,event:index})
   return regroup(index)
  }
  expected=clients.size+1
  transfer={course,event:index,key:roomKey()}
  choosing=null
  send('course',transfer)
  result()
  // Give slow tabs time to receive the move before closing the old host.
  moveTimer=setTimeout(depart,clients.size?1800:0)
 }
 function message(c,p){
  if(host){
   if(transfer){
    if(clients.get(c.seat)===c&&p.type==='moving'&&p.round===round){
     c.moving=true
     if([...clients.values()].every(client=>client.moving))depart()
    }
    return
   }
   if(p.type==='join')return accept(c,p)
   if(p.type==='customize'&&clients.get(c.seat)===c)return selection(c.seat,p)
   if(p.type==='name'&&clients.get(c.seat)===c&&!match)return renamed(c.seat,p.name)
   if(clients.get(c.seat)!==c||!match||p.round!==round)return
   if(roster[c.seat].bot&&p.type!=='again')return
   if(p.type==='claim')return claim(c,p)
   if(p.type==='finish')score(c.seat,p.time,p.pose)
   if(p.type==='again')again(c.seat)
   if(p.type==='fire')fire(c.seat,p.kind,p.pose)
   return
  }
  if(c!==server)return
  if(p.refresh||p.type==='lobby'&&p.version!==7)return fail('Game versions differ. Both players should refresh and create a new room.')
  if(p.type==='reject')return fail(p.full?'All six seats are taken.':'This race has already started.')
  if(p.type==='lobby'&&!match&&Array.isArray(p.roster)&&p.roster.length===6&&
     p.roster.every(r=>valid(r)&&typeof r.bot==='boolean')&&Number.isInteger(p.seat)&&p.seat>=1&&p.seat<6){
   if(Number.isInteger(p.round))round=p.round
   me=p.seat;roster=p.roster;return lobby('room')
  }
  if(p.type==='name'&&!match&&Number.isInteger(p.seat))return renamed(p.seat,p.name)
  if(p.round!==round)return
  if(p.type==='course'&&(match||state==='standby')&&Number.isInteger(p.course)&&worlds[p.course]&&Number.isInteger(p.event)&&schedule(worlds[p.course])[p.event]){
   if(worlds[p.course]===world)return regroup(p.event)
   if(typeof p.key!=='string'||!/^[-\w]{16}$/.test(p.key))return
   transfer={course:p.course,event:p.event,key:p.key}
   send('moving')
   // Let the host claim the new room before guests start dialing.
   moveTimer=setTimeout(depart,250)
   return
  }
  if(p.type==='standby'&&(match||state==='standby')){
   if(match)exit()
   match=null;round++;ready=new Set()
   return lobby('standby')
  }
  if(p.type==='start'&&(state==='room'||ready?.has(me))){
   if(!Number.isFinite(p.at)||p.at>now()+8000)return fail('Clock sync failed. Rejoin a fresh room.')
   if(!Array.isArray(p.roster)||p.roster.length!==6||!p.roster.every(r=>valid(r)&&typeof r.bot==='boolean')||p.roster[me].bot)return
   roster=p.roster
   return start(p.at,Number.isInteger(p.difficulty)&&difficulties[p.difficulty]?p.difficulty:pace())
  }
  if(!match)return
  if(p.type==='taken'||p.type==='denied')return pickupResult(p)
  if(p.type==='ready'&&Array.isArray(p.seats)){
   const requested=ready.has(me)
   ready=new Set(p.seats)
   if(requested)ready.add(me)
   report()
  }
  if(!Number.isInteger(p.seat)||!cars[p.seat])return
  if(p.type==='score')score(p.seat,p.time,p.pose)
  if(p.type==='hit'&&p.seat!==me&&Number.isInteger(p.targets)&&(p.targets&(1<<me))&&
     Object.hasOwn(powers,p.kind)&&powers[p.kind].attack)hit(p.kind,cars[me])
  if(p.type==='replace'&&p.seat!==me)replace(p.seat)
 }
 function motion(c,data){
  if(!match)return
  const time=(now()-match.at)/1000
  function apply(seat,offset){
   const a=cars[seat]
   if(!a||seat===me||a.finished)return false
   const sample=unpack(data,round,a.sample?.time??-1,offset)
   if(!sample||Math.abs(sample.time-time)>=5)return false
   const prev=a.sample,span=prev&&sample.time-prev.time
   if(host){
    if(sample.pulsed&&!prev?.pulsed){
     a.hitAt=sample.time;a.immuneUntil=sample.time+pulseImmunity
    }
    if(sample.disrupted&&!prev?.disrupted)a.immuneUntil=sample.time+3
    if(sample.active&&prev?.active!==sample.active)a.activeUntil=sample.time+powers[sample.active].duration
   }
   if(prev&&prev.branch===sample.branch&&span>.004&&span<.25){
    // Road progress differs from wheel speed in bends and on forks.
    sample.rate=sample.v+clamp((sample.s-prev.s)/span-sample.v,-9,9)*.7
    sample.side=clamp((sample.x-prev.x)/span,-14,14)
   }
   a.sample=sample
   return true
  }
  if(host){
   // Authenticate the seat using the transport. Forward immediately, even
   // when the host is between animation frames or drawing a heavy scene.
   if(clients.get(c.seat)!==c||roster[c.seat].bot||data.byteLength!==68||!apply(c.seat,0))return
   const fields=new Float32Array(data)
   fields[2]=(fields[2]&15)|(c.seat<<4)
   for(const other of clients.values())if(other!==c&&!roster[other.seat].bot)other.move(data)
  }else if(c===server&&data.byteLength<=408&&data.byteLength%68===0){
   const fields=new Float32Array(data)
   for(let offset=0;offset<data.byteLength;offset+=68)apply(fields[offset/4+2]>>4,offset)
  }
 }
 async function join(create,index,token){
  host=create;me=host?0:-1;event=index;key=token
  const ticket=++generation
  roster=seats();roster[0]=profile()
  code=location.origin+location.pathname+'#r'+worlds.indexOf(world)+event+key
  lobby('wait',host?'Creating room…':rejoined?'Reconnecting to the room…':'Finding the host…')
  function status(text){
   if(state!=='wait')return
   notice=text
   const node=field('linkStatus')
   if(node)node.textContent=text
  }
  const hooks={
   status,
   ready:()=>lobby('room'),
   enter(c){
    if(host){setTimeout(()=>{if(c.seat==null)c.close()},60000);return}
    status('Connected · Waiting for a seat…')
    server=c
    const delays=[800,1800,3500]
    function claim(attempt){
     if(generation!==ticket||state!=='wait'||server!==c)return
     if(attempt===delays.length)return leave(c)
     joinTimer=setTimeout(()=>claim(attempt+1),delays[attempt])
     c.send({type:'join',version:7,key,course:world.id,event,preferred,...profile()})
    }
    claim(0)
   },
   clock(c){
    lag=host?Math.round(Math.max(0,...Array.from(clients.values(),x=>x.ping||0))):Math.round(c.ping)
    if(!host&&state==='room'&&field('linkRoute'))field('linkRoute').textContent=routeLabel()
    if(host&&state==='room'&&field('duelStart'))field('duelStart').disabled=!canStart()
   },leave,message,motion,error:fail
  }
  for(const [name,fn] of Object.entries(hooks))hooks[name]=(...args)=>{if(generation===ticket)fn(...args)}
  try{
   const close=await connect(key,host,hooks)
   if(ticket!==generation)close()
   else stopNetwork=close
  }catch{hooks.error('Unable to connect. Check your browser and network, then try again.')}
 }
 function row(i,tail){
  const seat=roster[i]
  return '<div class="seat"><i style="background:#'+seat.color.toString(16).padStart(6,'0')+'"></i><bdi id="driver'+i+'">'+htmlName(nameFor(i))+'</bdi>'+(i===me?' · You':'')+'<b>'+tail+'</b></div>'
 }
 function garage(){
  const {id,color}=profile()
  const cars=['Cirrus GT','Pelago V8–S'].map((name,i)=>
   '<button data-act="duel-car'+i+'" aria-pressed="'+(id===i)+'">'+name+'</button>').join('')
  const swatches=paints().map((hex,i)=>{
   const rgb='#'+hex.toString(16).padStart(6,'0')
   return '<button aria-label="Paint '+rgb+'" aria-pressed="'+(hex===color)+'" data-act="duel-paint'+i+'" style="--paint:'+rgb+'"></button>'
  }).join('')
  return '<div class="duelCars">'+cars+'</div><div class="duelPaint" role="group" aria-label="Paint">'+swatches+'</div>'
 }
 function routeLabel(){
  return (server?.relay?'Relay':'Direct')+(lag?' · '+lag+' ms':'')
 }
 function picker(){
  const first=state==='pick',list=schedule(choosing)
  const circuitEvent=list.find(e=>e.laps>1),lap=circuitEvent.length/circuitEvent.laps
  const route=e=>routeThumb(choosing,e.start/lap,e.length/lap)
  const active=list[selected],best=previewBest?.(choosing,selected)
  return '<h1>'+(first?'Aqua Link':'Change course')+'</h1>'+worldPicker(worlds,choosing,'duel-world')+
   '<div class="courseBanner" aria-live="polite" style="--accent:'+choosing.color+'">'+eventScene(choosing,selected)+route(active)+'<b>'+active.name+'<small>'+distance(active)+'</small>'+(best==null?'':'<small>'+difficulties[pace()]+' best · '+bestTime(best)+'</small>')+'</b></div>'+
   list.map((e,i)=>button('duel-select'+i,eventScene(choosing,i)+route(e)+'<b>'+e.name+'<em>'+distance(e)+'</em></b>'+(selected===i?'<i aria-hidden="true">✓</i>':''),'linkEvent',selected===i)).join('')+
   '<p>'+(first?'Start opens the lobby. Invite up to five friends before racing.':'Start ends this round and moves everyone to the new lobby.')+'</p>'+
   '<div class="pickActions">'+button(first?'duel-back':'duel-cancel','Back')+button('duel-start','Start　›','primary')+'</div>'
 }
 function panel(){
  const title='<h1>Aqua Link</h1>'
  if(state==='standby')return title+'<p>The host started a rematch. AI is driving in your place this round.</p>'+
   (ready.has(me)?'<p>Ready for the next race. Waiting for the host…</p>':button('duel-again','Join next race','primary'))+button('duel-back','Leave room')
  if(state==='pick')return picker()
  const input='<label class="invite">Driver name<input id="driverName" maxlength="16" placeholder="Your name" autocomplete="nickname" value="'+htmlName(nickname)+'"></label>'
  if(state!=='room')return title+input+(state==='wait'?garage():'')+'<p id="linkStatus" role="status">'+notice+'</p>'+(state==='error'&&retryInvite?button('duel-retry','Retry invite','primary'):'')+button('duel-back',state==='error'?'Back to courses':'Cancel')
  const count=roster.filter(r=>!r.bot).length
  if(count>=expected)expected=0
  return title+'<small>'+events[event].name+' · '+distance(events[event])+'</small><div class="seatCount">'+count+' / 6 players</div>'+
   (host&&expected>count?'<p>Rejoining · '+count+' / '+expected+' drivers. Starting now gives open seats to AI.</p>':'')+
   input+garage()+'<p>Share only with trusted friends. Direct connections can reveal IP addresses.</p>'+
   (!host?'<div class="route" id="linkRoute">'+routeLabel()+'</div>':'')+
   '<div class="invite"><input id="token" readonly aria-label="Room link" value="'+code+'">'+button('duel-copy','Copy link','primary')+'</div>'+
   roster.map((r,i)=>row(i,r.bot?'Open · AI':r.id?'Pelago':'Cirrus')).join('')+
   (host?'<button id="duelStart" class="primary" data-act="duel-launch" '+(canStart()?'':'disabled')+'>Start race'+(count<6?' · '+(6-count)+' AI':'')+'</button>':'<p>Waiting for the host to start…</p>')+button('duel-back','Leave room')
 }
 function results(clock,personal=''){
  if(transfer)return '<h1>Changing course…</h1>'
  if(choosing)return picker()
  const order=cars.map(a=>a.seat).sort((a,b)=>(times[a]??Infinity)-(times[b]??Infinity)||(times[a]==null?cars[b].s-cars[a].s:0)||a-b)
  const place=order.indexOf(me)+1
  let html='<h1>'+['','Victory!','Second','Third','Fourth','Fifth','Sixth'][place]+'</h1>'+personal+
   order.map(i=>row(i,times[i]==null?'Racing':clock(times[i])+(ready.has(i)?' ✓':''))).join('')
  if(host){
   const n=starters()
   html+='<p>'+n+' / '+(clients.size+1)+' drivers joining · '+(6-n)+' AI</p>'
   if(n<=clients.size)html+='<p>Drivers who aren’t ready will sit out this round.</p>'
   html+=button('duel-launch','Start rematch','primary')+button('duel-change','Change course　›')
  }else if(!ready.has(me))html+=button('duel-again','Ready for rematch','primary')
  else html+='<p>Waiting for the host to start…</p>'
  return html+button('duel-back','Leave race')
 }
 function action(a){
  if(transfer)return
  if(a==='duel-change'&&host&&match?.finished){
   choosing=world;selected=event
   return result()
  }
  if(choosing){
   const first=state==='pick',refresh=first?show:result
   if(a==='duel-cancel'||a==='duel-back'){
    choosing=null
    if(!first)return result()
    stop();return exit()
   }
   if(/^duel-world[0-9]$/.test(a)&&worlds[+a.slice(-1)]){
    const next=worlds[+a.slice(-1)]
    if(next!==choosing){choosing=next;selected=0}
    return refresh()
   }
   if(/^duel-select[0-9]$/.test(a)&&schedule(choosing)[+a.slice(-1)]){
    selected=+a.slice(-1)
    return refresh()
   }
   if(a!=='duel-start')return
   if(!first)return change(selected)
   const target=choosing
   choosing=null
   if(target!==world)return moveRoom({course:worlds.indexOf(target),event:selected,key:roomKey()},true,{seat:0,name:nickname})
   return join(true,selected,roomKey())
  }
  if(/^duel-car[01]$/.test(a))return choose(+a.slice(-1))
  if(/^duel-paint[0-9]+$/.test(a)){
   const color=paints()[Number(a.slice(10))]
   if(color!=null)return choose(car().id,color)
   return
  }
  if(a==='duel-retry'&&retryInvite)return open(retryInvite)
  if(a==='duel-copy'){
   const box=field('token'),copy=field('menu').querySelector('[data-act="duel-copy"]')
   box.focus();box.select()
   if(navigator.clipboard)navigator.clipboard.writeText(code).then(()=>copy.textContent='Copied!').catch(()=>copy.textContent='Copy text')
  }else if(a==='duel-launch')launch()
  else if(a==='duel-again')again(me)
  else if(a==='duel-back'){stop();exit()}
 }
 // Only the host simulates rivals. Once the host finishes it continues
 // driving the AI for guests, independently of the local results camera.
 function update(dt,wet,time){
  for(const a of cars){
   if(a.seat===me)continue
   if(a.finished){coast(a,dt);continue}
   if(host&&a.bot){
    slipstream(a,cars,dt)
    driveRival(a,match.e,cars,dt,wet,fire)
    if(a.finished)score(a.seat,time)
   }else follow(a,a.sample,time,dt)
  }
  // Resolve in seat order on each peer. The player and host-owned AI publish
  // their own responses in the next snapshot. No input waits on a round trip.
  for(let pass=0;pass<3;pass++){
   let contact=false
   for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
    const a=cars[i],b=cars[j]
    if(a.finished||b.finished)continue
    const hit=pass===0?collision(a,b,delta(previous[i].s,previous[j].s),previous[i].x-previous[j].x):collision(a,b)
    if(hit)contact=true
   }
   if(!contact)break
  }
  for(const a of cars){
   previous[a.seat].s=a.s
   previous[a.seat].x=lane(a)
  }
 }
 return {open,action,panel,results,stop,rename,nameFor,
  get choosing(){return choosing},
  get connecting(){return state==='wait'},
  get ping(){return lag},
  attack(_,kind){
   if(host)return fire(me,kind)
   const {s,x,branch}=cars[me]
   send('fire',{kind,pose:{s,x,branch}})
  },
  advance(b,dt,wet){
   const r=match
   if(!r)return false
   cars[me]=b;b.seat=me
   r.elapsed=Math.max(0,(now()-r.at)/1000)
   // A crossing counts before contact, including a push across on the last step.
   const line=r.e.start+r.e.length
   if(b.s>=line)score(me,r.elapsed)
   update(dt,wet,r.elapsed)
   slipstream(b,r.ai,dt)
   r.lap=clamp(1+Math.floor((b.s-r.e.start)/L),1,r.e.laps)
   r.rank=1+r.ai.filter(a=>a.finished||a.s>b.s||a.s===b.s&&a.seat<me).length
   if(!b.finished&&b.s>=line)score(me,r.elapsed)
   r.finished=!!b.finished
   return r.finished
  },
  after(dt,wet){
   if(match)update(dt,wet,(now()-match.at)/1000)
  },
  transmit(){
   if(!match?.at||match.count>0||match.finished&&(!host||!cars.some(a=>a.bot&&!a.finished)))return
   const tick=now()
   if(tick+.75<nextMove)return
   // Send at display cadence up to 120 Hz. A small tolerance avoids
   // skipping alternate frames when a 120 Hz display jitters slightly.
   nextMove=Math.max(nextMove+1000/120,tick+5)
   const time=(tick-match.at)/1000
   if(!host)return server.move(pack(cars[me],round,time))
   if(!clients.size)return
   // Guest positions have already been sent directly from motion().
   const count=1+cars.filter(a=>a.bot).length
   if(count===6)return
   const frame=new Float32Array(count*17)
   let offset=0
   for(const a of cars)if(a.seat===me||a.bot){
    pack(a,round,time,frame,offset)
    offset+=17
   }
   for(const c of clients.values())if(!roster[c.seat].bot)c.move(frame.buffer)
  }
 }
}
