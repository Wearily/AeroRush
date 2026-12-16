// The fragment is a random 96-bit capability. The signaling directory sees
// a derived peer ID. Only send the capability over the encrypted data channel.
export function roomKey(){
 return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12)))).replaceAll('+','-').replaceAll('/','_')
}
export function invitation(hash){
 const m=/^#r(\d)(\d)([\w-]{16})$/.exec(hash)
 return m?{course:+m[1],event:+m[2],key:m[3]}:null
}
// Negotiate an invitation while the scene and car models load. Keep control
// events in order until the game can supply the selected car and lobby UI.
export function preconnect(key,progress,connect=directory){
 let active=null
 const pending=[]
 const early={}
 for(const name of ['status','enter','clock','message','leave','error']){
  early[name]=(...args)=>{
   if(active)return active[name](...args)
   if(name==='status')progress(args[0])
   if(name==='enter')progress('Host found · Loading track…')
   if(pending.length<32||name==='error'||name==='leave')pending.push([name,args])
  }
 }
 early.motion=(...args)=>active?.motion(...args)
 const opening=connect(key,false,early).catch(()=>{
  early.error('Unable to connect. Check your browser and network, then try again.')
  return ()=>{}
 })
 return (id,host,hooks)=>{
  if(active||host||id!==key)return connect(id,host,hooks)
  active=hooks
  for(const [name,args] of pending)hooks[name](...args)
  pending.length=0
  return opening
 }
}

export async function directory(key,host,hooks){
 const {Peer}=await import('peerjs')
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))
 const id='aero2-'+Array.from(new Uint8Array(bytes,0,16),v=>v.toString(16).padStart(2,'0')).join('')
 const peer=new Peer(host?id:'guest-'+roomKey().replaceAll('_','a').replaceAll('-','b'))
 let closed=false,connected=false
 const links=new Set()
 const timer=setTimeout(()=>hooks.error('Connection timed out. Check the invite and your network.'),30000)
 function attach(conn){
  if(!conn||closed)return
  if(links.size>=10){conn.close();return}
  let motion,dead=false,opened=false,seen=performance.now(),best=Infinity
  function close(){
   if(dead)return
   dead=true;links.delete(client);clearInterval(heartbeat)
   conn.close()
   if(!closed&&opened)hooks.leave(client)
   else if(!closed&&!host&&!connected)hooks.error('The connection closed before joining. Check that the host is online and reopen the link.')
  }
  const heartbeat=setInterval(()=>{
   if(performance.now()-seen>20000)return close()
   if(opened)client.send({type:'ping',at:performance.now()})
  },2000)
  const client={close,
   send(packet){if(!closed&&conn.open&&!dead)conn.send(JSON.stringify(packet))},
   move(buffer){
    if(motion?.readyState==='open'&&motion.bufferedAmount<1024)motion.send(buffer)
   }
  }
  links.add(client)
  conn.on('open',()=>{
   if(dead)return
   opened=connected=true;seen=performance.now();clearTimeout(timer)
   // PeerJS negotiates the reliable control channel. Use a second, unordered
   // channel for replaceable snapshots on the same encrypted connection.
   motion=conn.peerConnection.createDataChannel('motion',{negotiated:true,id:42,ordered:false,maxRetransmits:0})
   motion.binaryType='arraybuffer'
   motion.onmessage=({data})=>{if(!dead&&data instanceof ArrayBuffer)hooks.motion(client,data)}
   hooks.enter(client)
   const probe=()=>client.send({type:'ping',at:performance.now()})
   probe()
   // A burst around connection setup avoids relying on a single busy frame
   // or waiting two seconds for the first regular clock correction.
   setTimeout(probe,90);setTimeout(probe,270)
  })
  conn.on('data',data=>{
   if(dead||typeof data!=='string'||data.length>4096)return
   let p
   try{p=JSON.parse(data)}catch{return}
   if(!p||typeof p.type!=='string')return
   seen=performance.now()
   if(p.type==='ping')client.send({type:'pong',at:p.at,time:seen})
   else if(p.type==='pong'){
    const rtt=seen-p.at
    if(!Number.isFinite(rtt)||rtt<0||rtt>5000||!Number.isFinite(p.time))return
    if(rtt<=best){best=rtt;client.offset=p.time-(p.at+seen)/2}
    client.ping=client.ping==null?rtt:.75*client.ping+.25*rtt
    hooks.clock(client)
   }else hooks.message(client,p)
  })
  conn.on('close',close);conn.on('error',close)
 }
 peer.on('open',()=>{
  if(closed)return
  if(host){clearTimeout(timer);hooks.ready()}
  else if(!connected){
   hooks.status('Connecting to the host…')
   setTimeout(()=>{
    if(!closed&&!connected)hooks.status('Still connecting. Check that the host has the room open and your network allows WebRTC.')
   },5000)
   attach(peer.connect(id,{serialization:'raw',reliable:true}))
  }
 })
 peer.on('connection',c=>host?attach(c):c.close())
 peer.on('error',err=>{
  if(closed||connected&&err.type!=='unavailable-id')return
  if(host&&err.type==='webrtc')return
  hooks.error(err.type==='peer-unavailable'?'Room not found. Ask the host for a current link.':'Could not connect to Aqua Link. Check WebRTC access and try again.')
 })
 peer.on('disconnected',()=>{
  if(!closed&&host&&!peer.destroyed)setTimeout(()=>{if(!closed&&peer.disconnected&&!peer.destroyed)peer.reconnect()},1000)
 })
 return ()=>{
  closed=true;clearTimeout(timer)
  for(const c of links)c.close()
  peer.destroy()
 }
}
// Absolute, independently decodable states allow dropping late packets.
const fields=['s','x','v','h','angle','spin','pitch','roll','lift','travel','rpm','lat','impact']
const effects=[null,'rush','grip','shield','wave']
export function pack(car,round,time,frame=new Float32Array(fields.length+4),offset=0){
 const data=frame.subarray(offset,offset+17)
 data[0]=round;data[1]=time
 data[2]=+!!car.branch+2*!!car.nitro+4*!!car.braking+8*!!car.pulsed+16*(car.seat||0)
 data[3]=effects.indexOf(car.active)
 for(let i=0;i<fields.length;i++)data[i+4]=car[fields[i]]||0
 return data.buffer
}
export function unpack(buffer,round,previous,offset=0){
 if(buffer.byteLength%68||offset+68>buffer.byteLength)return
 const a=new Float32Array(buffer,offset,17)
 if(a[0]!==round||a[1]<=previous||!a.every(Number.isFinite))return
 const car={time:a[1],branch:!!(a[2]&1),nitro:!!(a[2]&2),braking:!!(a[2]&4),pulsed:!!(a[2]&8),active:effects[a[3]]||null}
 for(let i=0;i<fields.length;i++)car[fields[i]]=a[i+4]
 if(Math.abs(car.s)>50000||Math.abs(car.x)>15||Math.abs(car.v)>160||Math.abs(car.h)>7||
    car.rpm<0||car.rpm>20000||a.some(n=>Math.abs(n)>1e7))return
 return car
}
