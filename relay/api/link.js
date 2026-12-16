import http from 'node:http'
import {WebSocketServer} from 'ws'

// Only the routing digest and a guest's random route are visible to the relay.
const rooms=new Map()
const server=http.createServer((req,res)=>res.writeHead(200,{'content-type':'text/plain','cache-control':'no-store'}).end('Aqua Link v1'))
const sockets=new WebSocketServer({noServer:true,maxPayload:4608,perMessageDeflate:false})
server.on('upgrade',(req,socket,head)=>{
 const origin=req.headers.origin
 if(req.url.split('?')[0]!=='/api/link'||(origin!=='https://wearily.github.io'&&
    !(process.env.VERCEL!=='1'&&/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)))){
  socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');return
 }
 sockets.handleUpgrade(req,socket,head,ws=>sockets.emit('connection',ws))
})
sockets.on('connection',ws=>{
 let room,id,hash,budget=450,stamp=Date.now()
 const timeout=setTimeout(()=>ws.close(1008),5000)
 ws.on('error',()=>ws.terminate())
 ws.on('message',(data,binary)=>{
  const now=Date.now()
  budget=Math.min(450,budget+(now-stamp)*.45)-1-data.length/512
  stamp=now
  if(budget<0)return ws.close(1008)
  if(!room){
   if(binary||!/^([a-f0-9]{64}) (host|[a-f0-9]{24})$/.test(data.toString()))return ws.close(1008)
   ;[hash,id]=data.toString().split(' ')
   const existing=rooms.get(hash)
   if(id==='host'){
    if(existing)return ws.close(4002)
    room={host:ws,guests:new Map()}
    rooms.set(hash,room)
    ws.send('ready')
   }else{
    if(!existing)return ws.close(4004)
    if(existing.guests.size>=8||existing.guests.has(id))return ws.close(4003)
    room=existing
    room.guests.set(id,ws)
    room.host.send('+'+id)
    ws.send('+'+id)
   }
   clearTimeout(timeout)
   return
  }
  if(!binary||data.length<41)return ws.close(1008)
  const route=data.subarray(0,12).toString('hex')
  if(id!=='host'&&route!==id)return ws.close(1008)
  const target=id==='host'?room.guests.get(route):room.host
  if(target?.readyState===1){
   if(target.bufferedAmount>65536)target.close(1013)
   else target.send(data)
  }
 })
 ws.on('close',()=>{
  clearTimeout(timeout)
  if(!room)return
  if(id==='host'){
   rooms.delete(hash)
   for(const guest of room.guests.values())guest.close(4001)
  }else{
   room.guests.delete(id)
   if(room.host.readyState===1)room.host.send('-'+id)
  }
 })
})
export default server
