// A one-use SDP offer lives in the URL fragment. Only ICE discovery uses
// public STUN. No signaling service, accounts, game server or relay.
const encode=value=>btoa(JSON.stringify(value)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
export function decode(code,type,course){
 if(!code||code.length>16000||!/^[\w-]+$/.test(code))throw Error('Invalid code')
 const [version,world,event,kind,sdp]=JSON.parse(atob(code.replaceAll('-','+').replaceAll('_','/')))
 if(version!==1||world!==course||!Number.isInteger(event)||kind!==type||typeof sdp!=='string'||
    !/^m=application /m.test(sdp)||/^m=(?!application )/m.test(sdp))throw Error('Invalid invite')
 return {event,description:{type,sdp}}
}
async function gather(pc){
 await pc.setLocalDescription(pc.remoteDescription?await pc.createAnswer():await pc.createOffer())
 if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
  const done=()=>{clearTimeout(timer);pc.onicegatheringstatechange=null;resolve()}
  const timer=setTimeout(done,3500)
  pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done()}
 })
 if(!pc.localDescription?.sdp.includes('a=candidate:'))throw Error('No connection candidates')
 return pc.localDescription
}
export function link(world,event,receive,snapshot,lost){
 const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]})
 const control=pc.createDataChannel('race',{negotiated:true,id:0})
 const live=pc.createDataChannel('motion',{negotiated:true,id:1,ordered:false,maxRetransmits:0})
 live.binaryType='arraybuffer'
 let closed=false,ready=false,timer,heartbeat,lastSeen=performance.now()
 function close(){
  if(closed)return
  closed=true;clearTimeout(timer);clearInterval(heartbeat)
  pc.close()
 }
 function fail(){
  if(closed)return
  close();lost()
 }
 function send(data){
  if(!closed&&control.readyState==='open')control.send(JSON.stringify(data))
 }
 function open(){
  if(ready||control.readyState!=='open'||live.readyState!=='open')return
  if(closed)return
  ready=true;clearTimeout(timer);lastSeen=performance.now()
  heartbeat=setInterval(()=>{
   if(performance.now()-lastSeen>15000)return fail()
   send({type:'ping',at:performance.now()})
  },1500)
  receive({type:'connected'})
 }
 pc.onconnectionstatechange=()=>{if(['closed','failed'].includes(pc.connectionState))fail()}
 control.onclose=live.onclose=fail
 control.onopen=live.onopen=open
 control.onmessage=({data})=>{
  if(closed||typeof data!=='string'||data.length>512)return
  let packet
  try{packet=JSON.parse(data)}catch{return}
  if(!packet||typeof packet.type!=='string'||packet.type==='connected')return
  lastSeen=performance.now()
  if(packet.type==='ping')send({type:'pong',at:packet.at,time:lastSeen})
  else receive(packet)
 }
 live.onmessage=({data})=>{if(!closed&&data instanceof ArrayBuffer)snapshot(data)}
 return {send,close,
  move(buffer){if(!closed&&live.readyState==='open'&&live.bufferedAmount<2048)live.send(buffer)},
  async signal(offer){
   if(offer)await pc.setRemoteDescription(offer)
   const {type,sdp}=await gather(pc)
   if(offer&&!ready&&!closed)timer=setTimeout(fail,180000)
   return encode([1,world,event,type,sdp])
  },
  async accept(code){
   const reply=decode(code,'answer',world)
   if(reply.event!==event)throw Error('Wrong event')
   await pc.setRemoteDescription(reply.description)
   if(!ready&&!closed)timer=setTimeout(fail,23000)
  }
 }
}

// Absolute, independently decodable states allow dropping late packets.
const fields=['s','x','v','h','angle','spin','pitch','roll','lift','travel','rpm','lat','impact']
const effects=[null,'rush','grip','shield','wave']
export function pack(car,round,time){
 const data=new Float32Array(fields.length+4)
 data[0]=round;data[1]=time
 data[2]=+!!car.branch+2*!!car.nitro+4*!!car.braking+8*!!car.pulsed
 data[3]=effects.indexOf(car.active)
 for(let i=0;i<fields.length;i++)data[i+4]=car[fields[i]]||0
 return data.buffer
}
export function unpack(buffer,round,previous){
 if(buffer.byteLength!==(fields.length+4)*4)return
 const a=new Float32Array(buffer)
 if(a[0]!==round||a[1]<=previous||!a.every(Number.isFinite))return
 const car={time:a[1],branch:!!(a[2]&1),nitro:!!(a[2]&2),braking:!!(a[2]&4),pulsed:!!(a[2]&8),active:effects[a[3]]||null}
 for(let i=0;i<fields.length;i++)car[fields[i]]=a[i+4]
 if(Math.abs(car.s)>50000||Math.abs(car.x)>15||Math.abs(car.v)>160||Math.abs(car.h)>7||
    car.rpm<0||car.rpm>20000||a.some(n=>Math.abs(n)>1e7))return
 return car
}
