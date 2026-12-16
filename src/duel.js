import {link,decode,pack,unpack} from './peer.js'
import {world} from './worlds.js'
import {events,init,L,clamp,wrap,ease,slipstream,lane,delta} from './physics.js'

const now=()=>performance.now()
const field=id=>document.getElementById(id)
const validTime=n=>Number.isFinite(n)&&n>=0&&n<1e10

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

export function duel({button,show,car,begin,exit,result}){
 let peer,host,event,offer,code='',state='pick',notice='',round=0,remote,latency,offset
 let match,sample,nextMove=0,otherTime,ownReady=false,otherReady=false
 function stop(){
  peer?.close();peer=null;match=null;remote=null;offer=null;code='';round=0
  latency=offset=undefined;otherTime=sample=null;ownReady=otherReady=false
 }
 function lobby(next,message=''){
  state=next;notice=message;show()
 }
 function fail(message){
  stop();exit();lobby('error',message)
 }
 function open(invite){
  stop();host=!invite
  if(host)return lobby('pick')
  try{
   const data=decode(invite,'offer',world.id)
   event=data.event;offer=data.description
   if(!events[event])throw Error()
   lobby('invite')
  }catch{fail('This invite is incomplete or for another course. Ask for a new link.')}
 }
 function send(type,data={}){
  peer?.send({type,...data})
 }
 function ready(){
  if(!remote||match||latency==null)return
  if(state!=='ready')lobby('ready')
 }
 function countdown(){
  if(!host||!match.grid||!match.peerGrid||match.at)return
  match.at=now()+3100
  send('go',{round,at:match.at+offset})
 }
 function start(){
  round++
  const e=events[event],rival=init(remote.id,e.start,host?-3.6:3.6)
  rival.lane=rival.x
  match={net:true,host,e,at:0,ai:[rival],count:3,rank:host?1:2,elapsed:0,lap:1,finished:false}
  sample=otherTime=null;nextMove=0;ownReady=otherReady=false
  state='race';begin(match,host?3.6:-3.6,remote)
 }
 function results(){
  if(match?.finished)result(otherTime,ownReady,otherReady)
 }
 function receive(p){
  if(p.type==='connected'){
   const player=car()
   send('hello',{world:world.id,event,id:player.id,color:player.paint.color.getHex()})
   send('ping',{at:now()})
   return
  }
  if(p.type==='hello'&&!remote){
   if(p.world!==world.id||p.event!==event||![0,1].includes(p.id)||!Number.isInteger(p.color)||p.color<0||p.color>0xffffff)
    return fail('Course mismatch. Create a fresh invite.')
   remote={id:p.id,color:p.color};ready()
  }
  if(p.type==='pong'&&validTime(p.at)&&validTime(p.time)){
   const time=now(),rtt=time-p.at
   if(rtt<0||rtt>5000)return
   if(latency==null||rtt<=latency){offset=p.time-(p.at+time)/2}
   latency=latency==null?rtt:latency*.75+rtt*.25
   ready()
   if(field('rtt'))field('rtt').textContent=Math.round(latency)+' ms'
  }
  if(!remote)return
  if(p.type==='start'&&!host&&p.round===round+1&&
     (!match||match.finished&&ownReady&&otherTime!=null))return start()
  if(!match||p.round!==round)return
  if(p.type==='grid'&&host){match.peerGrid=true;countdown()}
  if(p.type==='go'&&!host&&match.grid&&!match.at&&validTime(p.at)&&Math.abs(p.at-now())<8000)match.at=p.at
  if(p.type==='finish'&&validTime(p.time)&&otherTime==null){
   otherTime=p.time;match.ai[0].finished=true;results()
  }
  if(p.type==='again'&&otherTime!=null&&match.finished){otherReady=true;results()}
  if(p.type==='pulse'&&!match.finished&&match.count<=0)match.pulse=true
 }
 async function connect(){
  lobby('wait','Gathering direct connection details…')
  let current
  try{
   current=peer=link(world.id,event,receive,data=>{
    if(!match||match.finished)return
    const update=unpack(data,round,sample?.time??-1)
    if(update&&Math.abs(update.time-match.elapsed)<5)sample=update
   },()=>fail('Connection ended. Both players need a network that allows direct WebRTC. Try a fresh invite or another network.'))
   const token=await current.signal(offer)
   if(peer!==current||remote)return
   const url=new URL(location.pathname,location.origin)
   url.searchParams.set('world',world.id);url.hash='duel='+token
   code=host?url.href:token
   lobby(host?'share':'reply')
  }catch{if(current===peer||!current)fail('No direct connection available. Use a current browser and a network that allows WebRTC and UDP.')}
 }
 async function accept(){
  const value=field('reply').value.trim()
  const current=peer
  try{
   await current.accept(value)
   if(peer===current&&!remote)lobby('wait','Connecting to your friend…')
  }catch{
   if(peer===current)field('duelNote').textContent='Invalid reply. Paste the complete reply code for this invite.'
  }
 }
 function launch(){
  if(!host||!remote||offset==null||match&&!(match.finished&&ownReady&&otherReady))return
  send('start',{round:round+1});start()
 }
 function panel(){
  let html='<h1>Aqua Link</h1>'
  if(state==='pick')return html+'<p>Invite one friend for a direct race. Choose an event, then send your link. Your friend sends one reply code back.</p>'+
   '<p>Share only with someone you trust. Direct connections can reveal IP addresses to each player.</p>'+
   events.map((e,i)=>button('duel-host'+i,e.name+' <span>Invite ›</span>',i?'':'primary')).join('')+button('duel-back','Back to courses')
  if(state==='error')return html+'<p>'+notice+'</p>'+button('duel-back','Back to courses')
  html+='<small>'+events[event].name+'　·　1 vs 1</small>'
  if(state==='invite')html+='<p>You’ve been invited to race on '+world.name+'. Join to generate a reply code for the host.</p><p>Only join someone you trust. A direct connection can reveal your IP address.</p>'+button('duel-join','Join invitation','primary')
  if(state==='share'||state==='reply'){
   html+='<p>'+(host?'1. Send this private link to your friend. Keep this tab open.':'Send this reply code back to the host. Stay here while they connect.')+'</p>'+
    '<textarea readonly id="token" aria-label="Private '+(host?'invite link':'reply code')+'"></textarea>'+button('duel-copy',host?'Copy invite link':'Copy reply code','primary')
   if(host)html+='<p>2. Paste their reply code here.</p><textarea id="reply" spellcheck="false" maxlength="16000" aria-label="Reply code" placeholder="Paste reply code"></textarea>'+button('duel-accept','Connect')
  }
  if(state==='ready')html+='<p>Connected　·　<b id="rtt">'+Math.round(latency)+' ms</b></p><p>Direct duel with drafting and power-ups. Cars pass through one another. The clock keeps running if you open the menu.</p>'+
   (host?button('duel-launch','Start race','primary'):'<p>Waiting for the host to start…</p>')
  return html+'<p id="duelNote" role="status">'+notice+'</p>'+button('duel-back','Cancel')
 }
 function action(a){
  if(a.startsWith('duel-host')){
   event=Number(a.slice(9));if(events[event])connect()
  }else if(a==='duel-join')connect()
  else if(a==='duel-copy'){
   const box=field('token'),note=field('duelNote')
   box.focus();box.select()
   if(navigator.clipboard)navigator.clipboard.writeText(code).then(()=>note.textContent='Copied.').catch(()=>note.textContent='Copy the selected text manually.')
   else note.textContent='Copy the selected text manually.'
  }else if(a==='duel-accept')accept()
  else if(a==='duel-launch')launch()
  else if(a==='duel-again'){ownReady=true;send('again',{round});results()}
  else if(a==='duel-back'){stop();exit()}
 }
 return {open,action,panel,stop,
  bind(){if(field('token'))field('token').value=code},
  get ping(){return Math.round(latency||0)},
  pulse(){send('pulse',{round})},
  rendered(){
   if(match.grid)return
   match.grid=true
   if(host)countdown()
   else send('grid',{round})
  },
  advance(b,dt){
   const r=match,a=r.ai[0]
   r.elapsed=Math.max(0,(now()-r.at)/1000)
   follow(a,sample,r.elapsed,dt)
   slipstream(b,r.ai,dt)
   if(r.pulse){
    r.pulse=false
    if(!b.immunity&&b.active!=='shield'&&Math.abs(delta(a.s,b.s))<75&&Math.abs(lane(a)-lane(b))<26){
     b.v*=.6;b.pulsed=2.8;b.immunity=6
    }
   }
   r.lap=clamp(1+Math.floor((b.s-r.e.start)/L),1,r.e.laps)
   r.rank=otherTime!=null||a.s>b.s?2:1
   if(b.s>=r.e.start+r.e.length){
    r.finished=true;if(otherTime!=null)queueMicrotask(results);send('finish',{round,time:r.elapsed})
   }
   return r.finished
  },
  transmit(b){
   if(!match||match.finished||match.count>0)return
   const tick=now()
   if(tick<nextMove)return
   nextMove=Math.max(nextMove+1000/60,tick+8)
   peer.move(pack(b,round,match.elapsed))
  }
 }
}
