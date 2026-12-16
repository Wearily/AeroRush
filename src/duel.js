import {roomKey,directory,pack,unpack} from './peer.js'
import {world,worlds} from './worlds.js'
import {events,init,L,pathHeading,clamp,wrap,ease,slipstream,lane,delta} from './physics.js'
import {resetRace,driveRival} from './rivals.js'

const now=()=>performance.now()
const field=id=>document.getElementById(id)
const valid=p=>p&&[0,1].includes(p.id)&&Number.isInteger(p.color)&&p.color>=0&&p.color<=0xffffff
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
// Local driving never waits for a network round trip. Predict briefly between
// absolute samples, then hold the last position if the connection stalls.
export function follow(car,sample,elapsed,dt){
 if(!sample)return
 const ahead=clamp(elapsed-sample.time,0,.12)
 const s=sample.s+sample.v*ahead
 const snap=Math.abs(car.s-s)>8||car.branch!==sample.branch
 const mix=snap?1:1-Math.exp(-42*dt)
 car.s+=(s-car.s)*mix
 car.x+=(sample.x-car.x)*mix
 car.h+=wrap(sample.h-car.h)*mix
 for(const key of ['angle','roll','pitch','lift','travel'])car[key]=ease(car[key],sample[key],42,dt)
 for(const key of ['branch','v','rpm','braking','active','pulsed','nitro'])car[key]=sample[key]
 car.spin=sample.spin+sample.v*ahead/.354
}

export function duel({button,show,car,begin,exit,result,pace,connect=directory}){
 let stopNetwork,generation=0,state,notice='',host,key,event,code,roster,me,server
 const clients=new Map()
 let match,cars,round,nextMove,times,ready,loaded,lag
 function stop(){
  generation++;stopNetwork?.();stopNetwork=null
  clients.clear();server=match=null;round=0;lag=0;code=''
 }
 function lobby(next,message=''){
  state=next;notice=message;show()
 }
 function fail(message){stop();exit();lobby('error',message)}
 function open(invite){
  stop()
  if(!invite)return lobby('pick')
  if(!events[invite.event]||worlds[invite.course]!==world)return fail('This link is invalid. Ask for a new invitation.')
  join(false,invite.event,invite.key)
 }
 function profile(){
  const player=car()
  return {id:player.id,color:player.paint.color.getHex(),bot:false}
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
  for(const [seat,c] of clients)c.send({type:'lobby',roster,seat})
  lobby('room')
 }
 function canStart(){
  return host&&Array.from(clients.values()).every(c=>c.offset!=null)
 }
 function report(){
  if(match?.finished)result()
 }
 function done(){
  return roster.every((r,i)=>r.bot||times[i]!=null)
 }
 function countdown(){
  if(!host||match.at||!loaded.has(0)||!canStart())return
  for(const seat of clients.keys())if(!loaded.has(seat))return
  match.at=now()+3100
  for(const c of clients.values())c.send({type:'go',round,at:match.at+c.offset})
 }
 function start(){
  round++;state='race'
  times=Array(6).fill(null);ready=new Set();loaded=new Set();nextMove=0
  const e=events[event]
  cars=grid(roster,e,pace())
  match={net:true,host,e,at:0,ai:cars.filter(a=>a.seat!==me),count:3,rank:me+1,elapsed:0,lap:1,finished:false}
  begin(match,cars[me],roster)
 }
 function launch(){
  if(!canStart()||match&&(!done()||!roster.every((r,i)=>r.bot||ready.has(i))))return
  send('start')
  start()
 }
 function score(seat,time){
  if(times[seat]!=null||!Number.isFinite(time)||time<0||time>1e6)return
  times[seat]=time;cars[seat].finished=true
  if(host)send('score',{seat,time})
  else if(seat===me)send('finish',{time})
  report()
 }
 function again(seat){
  if(!done())return
  ready.add(seat)
  if(host)send('ready',{seats:[...ready]})
  else send('again')
  report()
 }
 function pulse(seat){
  if(times[seat]!=null||!match.at||match.count>0)return
  const origin=cars[seat]
  if(host)send('wave',{seat})
  for(const a of cars){
   if(a===origin||a.seat!==me&&!(host&&a.bot)||a.finished||a.immunity||a.active==='shield')continue
   if(Math.abs(delta(a.s,origin.s))<75&&Math.abs(lane(a)-lane(origin))<26){
    a.v*=.6;a.pulsed=2.8;a.immunity=6
   }
  }
 }
 function replace(seat){
  roster[seat]={...roster[seat],bot:true}
  const a=cars[seat]
  a.bot=true;a.sample=null;a.planIn=0;a.active=null;a.pulsed=0
  a.bearing=pathHeading(a.s,a.branch)+a.h
  if(host){send('replace',{seat});countdown()}
  report()
 }
 function leave(c){
  if(!host)return fail('The host left or the connection was lost. Ask for a new link.')
  if(clients.get(c.seat)!==c)return
  clients.delete(c.seat)
  if(match)replace(c.seat)
  else {roster[c.seat]=seats()[c.seat];sync()}
 }
 function accept(c,p){
  if(c.seat!=null||p.key!==key||p.course!==world.id||p.event!==event||!valid(p))return
  const seat=roster.findIndex(r=>r.bot)
  if(match||seat===-1){
   c.send({type:'reject',full:!match})
   setTimeout(()=>c.close(),1000);return
  }
  c.seat=seat;clients.set(seat,c)
  roster[seat]={id:p.id,color:p.color,bot:false}
  sync()
 }
 function message(c,p){
  if(host){
   if(p.type==='join')return accept(c,p)
   if(clients.get(c.seat)!==c||!match||p.round!==round)return
   if(p.type==='grid'){loaded.add(c.seat);countdown()}
   if(p.type==='finish')score(c.seat,p.time)
   if(p.type==='again')again(c.seat)
   if(p.type==='pulse')pulse(c.seat)
   return
  }
  if(c!==server)return
  if(p.type==='reject')return fail(p.full?'All six seats are taken.':'This race has already started.')
  if(p.type==='lobby'&&!match&&Array.isArray(p.roster)&&p.roster.length===6&&
     p.roster.every(r=>valid(r)&&typeof r.bot==='boolean')&&Number.isInteger(p.seat)&&p.seat>=1&&p.seat<6){
   me=p.seat;roster=p.roster;return lobby('room')
  }
  if(p.round!==round)return
  if(p.type==='start'&&(state==='room'||match&&ready.has(me)))return start()
  if(!match)return
  if(p.type==='go'&&match.grid&&!match.at&&Number.isFinite(p.at)&&Math.abs(p.at-now())<9000)match.at=p.at
  if(p.type==='ready'&&Array.isArray(p.seats)){ready=new Set(p.seats);report()}
  if(!Number.isInteger(p.seat)||!cars[p.seat])return
  if(p.type==='score')score(p.seat,p.time)
  if(p.type==='wave')pulse(p.seat)
  if(p.type==='replace'&&p.seat!==me)replace(p.seat)
 }
 function motion(c,data){
  if(!match||!match.at)return
  const time=(now()-match.at)/1000
  function apply(seat,buffer){
   const a=cars[seat]
   if(!a||seat===me||a.finished)return
   const sample=unpack(buffer,round,a.sample?.time??-1)
   if(sample&&Math.abs(sample.time-time)<5)a.sample=sample
  }
  if(host){
   if(clients.get(c.seat)===c)apply(c.seat,data)
  }else if(c===server&&data.byteLength===6*68){
   for(let i=0;i<6;i++)apply(i,data.slice(i*68,(i+1)*68))
  }
 }
 async function join(create,index,token){
  host=create;me=host?0:-1;event=index;key=token
  const ticket=++generation
  roster=seats();roster[0]=profile()
  code=location.origin+location.pathname+'#r'+worlds.indexOf(world)+event+key
  lobby('wait',host?'Creating room…':'Joining the grid…')
  const hooks={
   ready:()=>lobby('room'),
   enter(c){
    if(host){setTimeout(()=>{if(c.seat==null)c.close()},12000);return}
    server=c;c.send({type:'join',key,course:world.id,event,...profile()})
   },
   clock(c){
    lag=host?Math.round(Math.max(0,...Array.from(clients.values(),x=>x.ping||0))):Math.round(c.ping)
    if(host&&state==='room'&&field('duelStart'))field('duelStart').disabled=!canStart()
    if(host&&match&&!match.at)countdown()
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
  const seat=roster[i],name=seat.bot?'AI '+i:i===0?'Host':'Driver '+(i+1)
  return '<div class="seat"><i style="background:#'+seat.color.toString(16).padStart(6,'0')+'"></i>'+name+(i===me?' · You':'')+'<b>'+tail+'</b></div>'
 }
 function panel(){
  const title='<h1>Aqua Link</h1>'
  if(state==='pick')return title+'<p>Invite up to five friends with one link. AI drivers fill open seats. Keep the host tab open during the race.</p>'+
   events.map((e,i)=>button('duel-host'+i,e.name+' <span>Host ›</span>',i?'':'primary')).join('')+button('duel-back','Back to courses')
  if(state!=='room')return title+'<p role="status">'+notice+'</p>'+button('duel-back',state==='error'?'Back to courses':'Cancel')
  const count=roster.filter(r=>!r.bot).length
  return title+'<small>'+events[event].name+' · '+count+' / 6 players</small>'+
   '<p>Share only with trusted friends. Direct connections can reveal IP addresses.</p>'+
   '<div class="invite"><input id="token" readonly aria-label="Room link" value="'+code+'">'+button('duel-copy','Copy link','primary')+'</div>'+
   roster.map((r,i)=>row(i,r.bot?'Open · AI':r.id?'Pelago':'Cirrus')).join('')+
   (host?'<button id="duelStart" class="primary" data-act="duel-launch" '+(canStart()?'':'disabled')+'>Start race'+(count<6?' · '+(6-count)+' AI':'')+'</button>':'<p>Waiting for the host to start…</p>')+button('duel-back','Leave room')
 }
 function results(clock){
  const order=cars.map(a=>a.seat).sort((a,b)=>(times[a]??Infinity)-(times[b]??Infinity)||cars[b].s-cars[a].s||a-b)
  const place=order.indexOf(me)+1
  let html='<h1>'+['','Victory!','Second','Third','Fourth','Fifth','Sixth'][place]+'</h1>'+
   order.map(i=>row(i,times[i]==null?'Racing':clock(times[i])+(ready.has(i)?' ✓':''))).join('')
  if(done()){
   if(!ready.has(me))html+=button('duel-again','Ready for rematch','primary')
   else if(host&&roster.every((r,i)=>r.bot||ready.has(i)))html+=button('duel-launch','Start rematch','primary')
   else html+='<p>Waiting for the next race…</p>'
  }
  return html+button('duel-back','Leave race')
 }
 function action(a){
  if(a.startsWith('duel-host')){
   const i=Number(a.slice(9));if(events[i])join(true,i,roomKey())
  }else if(a==='duel-copy'){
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
   if(a.seat===me||a.finished)continue
   if(host&&a.bot){
    const before=a.active
    slipstream(a,cars,dt)
    driveRival(a,match.e,cars,dt,wet)
    if(a.active==='wave'&&before!=='wave')send('wave',{seat:a.seat})
    if(a.finished)score(a.seat,time)
   }else follow(a,a.sample,time,dt)
  }
 }
 return {open,action,panel,results,stop,
  get ping(){return lag},
  pulse(){if(host)pulse(me);else send('pulse')},
  rendered(){
   match.grid=true;loaded.add(me)
   if(host)countdown()
   else send('grid')
  },
  advance(b,dt,wet){
   const r=match
   cars[me]=b;b.seat=me
   r.elapsed=Math.max(0,(now()-r.at)/1000)
   update(dt,wet,r.elapsed)
   slipstream(b,r.ai,dt)
   r.lap=clamp(1+Math.floor((b.s-r.e.start)/L),1,r.e.laps)
   r.rank=1+r.ai.filter(a=>a.finished||a.s>b.s||a.s===b.s&&a.seat<me).length
   if(b.s>=r.e.start+r.e.length){
    score(me,r.elapsed)
    r.finished=true
    // The cinematic moves its own copies. Keep the network pack intact.
    cars[me]={...b}
    r.ai=r.ai.map(a=>({...a}))
   }
   return r.finished
  },
  after(dt,wet){
   if(host&&!times.every(t=>t!=null))update(dt,wet,(now()-match.at)/1000)
  },
  transmit(){
   if(!match.at||match.count>0||!host&&match.finished)return
   const tick=now()
   if(tick<nextMove)return
   nextMove=Math.max(nextMove+1000/60,tick+8)
   const time=(tick-match.at)/1000
   if(!host)return server.move(pack(cars[me],round,time))
   if(!clients.size)return
   const frame=new Uint8Array(6*68)
   for(const a of cars){
    const src=a.sample&&!a.bot?a.sample:a
    frame.set(new Uint8Array(pack(src,round,src.time??time)),68*a.seat)
   }
   for(const c of clients.values())c.move(frame.buffer)
  }
 }
}
