// A route is public to the relay. The invite and racing data stay inside
// AES-GCM frames. Distinct authenticated directions prevent reflected frames.
const encoder=new TextEncoder(),decoder=new TextDecoder()
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')
const random=()=>crypto.getRandomValues(new Uint8Array(12))
export async function socketRoom(key,host,hooks,url){
 const hash=async purpose=>new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(purpose+key)))
 const room=hex(await hash('aero-room-1/'))
 const secret=await crypto.subtle.importKey('raw',await hash('aero-frame-1/'),'AES-GCM',false,['encrypt','decrypt'])
 const identity=host?'host':hex(random()),peers=new Map()
 let socket,closed=false,retry,failures=0,ready=false,last=0
 function link(id){
  const route=Uint8Array.from(id.match(/../g),v=>parseInt(v,16))
  const aad=direction=>new Uint8Array([...route,+direction])
  const out=aad(host),incoming=aad(!host)
  let online=false,dead=false,entered=false,best=Infinity,seen=performance.now()
  let seq=0,received=0,control=Promise.resolve(),read=Promise.resolve(),expiry,moveAt=0
  const unacked=new Map(),latest=new Map()
  let flushTimer
  function flush(){
   flushTimer=null
   if(!online||dead||socket.bufferedAmount>4096){latest.clear();return}
   // Coalesce forwarded updates by seat. Never queue a backlog of old poses.
   const bytes=new Uint8Array(1+latest.size*68)
   let n=1
   for(const sample of latest.values()){bytes.set(sample,n);n+=68}
   latest.clear()
   moveAt=performance.now()+(host?24:16)
   transmit(bytes).catch(close)
  }
  async function transmit(bytes){
   const s=socket
   if(!online||s.readyState!==1)return
   const iv=random()
   const payload=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:out},secret,bytes)
   if(s!==socket||s.readyState!==1||!online)return
   const packet=new Uint8Array(payload.byteLength+24)
   packet.set(route);packet.set(iv,12);packet.set(new Uint8Array(payload),24)
   s.send(packet)
  }
  function send(packet){
   control=control.then(()=>transmit(encoder.encode(JSON.stringify(packet)))).catch(close)
  }
  function ping(){send({ping:performance.now()})}
  function close(){
   if(dead)return
   dead=true;online=false;clearTimeout(expiry);clearTimeout(flushTimer);peers.delete(id)
   if(entered&&!closed)hooks.leave(client)
  }
  function down(){
   if(dead||!online)return
   online=false
   expiry=setTimeout(close,12000)
  }
  function up(){
   clearTimeout(expiry);online=true;seen=performance.now()
   ping()
   for(const packet of unacked.values())send(packet)
  }
  async function receive(data){
   let bytes
   try{
    bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(12,24),additionalData:incoming},secret,data.slice(24))
   }catch{return}
   if(dead||!online)return
   seen=performance.now()
   if(new Uint8Array(bytes)[0]===0){
    if(entered)hooks.motion(client,bytes.slice(1))
    return
   }
   let packet
   try{packet=JSON.parse(decoder.decode(bytes))}catch{return}
   if(!packet)return
   if(!entered){
    entered=true;ready=true;hooks.enter(client)
    if(dead)return
   }
   if(Number.isFinite(packet.ping))send({pong:packet.ping,at:seen})
   else if(Number.isFinite(packet.pong)&&Number.isFinite(packet.at)){
    const rtt=seen-packet.pong
    if(rtt<0||rtt>5000)return
    if(rtt<=best){best=rtt;client.offset=packet.at+rtt/2-seen}
    client.ping=client.ping==null?rtt:client.ping*.75+rtt*.25
    hooks.clock(client)
   }else if(Number.isInteger(packet.ack))unacked.delete(packet.ack)
   else if(Number.isInteger(packet.seq)&&packet.seq<=received+1&&typeof packet.body?.type==='string'){
    send({ack:packet.seq})
    if(packet.seq>received){received=packet.seq;hooks.message(client,packet.body)}
   }
  }
  const client={close,relay:true,
   send(body){
    if(dead)return
    if(unacked.size>=64)return close()
    const packet={seq:++seq,body}
    unacked.set(seq,packet);send(packet)
   },
   move(buffer){
    if(!online||dead||buffer.byteLength%68||buffer.byteLength>408)return
    const data=new Float32Array(buffer)
    for(let i=0;i<data.length;i+=17)latest.set(data[i+2]>>4,new Uint8Array(buffer,i*4,68))
    if(flushTimer)return
    const wait=moveAt-performance.now()
    if(wait>0)flushTimer=setTimeout(flush,wait)
    else flush()
   }
  }
  return {up,down,close,receive:data=>{read=read.then(()=>receive(data)).catch(close)},
   heartbeat(){
    if(!online)return
    if(performance.now()-seen>10000)return close()
    ping()
   }}
 }
 function connect(){
  if(closed)return
  const ws=socket=new WebSocket(url)
  ws.binaryType='arraybuffer'
  // A failed upgrade also fires close, which owns the retry timer.
  ws.onerror=()=>{}
  last=performance.now()
  ws.onopen=()=>ws.send(room+' '+identity)
  ws.onmessage=({data})=>{
   if(closed||ws!==socket)return
   last=performance.now()
   if(data instanceof ArrayBuffer){
    if(data.byteLength>40&&data.byteLength<=4608)peers.get(hex(new Uint8Array(data,0,12)))?.receive(data)
   }else if(data==='ready'&&host){
    failures=0
    if(!ready){ready=true;hooks.ready()}
   }else if(/^[+-][0-9a-f]{24}$/.test(data)){
    const id=data.slice(1)
    if(!host&&id!==identity)return
    if(data[0]==='-')return peers.get(id)?.down()
    failures=0
    if(!peers.has(id))peers.set(id,link(id))
    peers.get(id).up()
   }
  }
  ws.onclose=()=>{
   if(closed||ws!==socket)return
   for(const c of peers.values())c.down()
   retry=setTimeout(connect,Math.min(1800,250*++failures)+Math.random()*150)
  }
 }
 connect()
 const timer=setInterval(()=>{
  if(socket.readyState===0&&performance.now()-last>4000)socket.close()
  for(const c of peers.values())c.heartbeat()
 },2000)
 return ()=>{
  closed=true;clearTimeout(retry);clearInterval(timer)
  for(const c of peers.values())c.close()
  socket.close()
 }
}
