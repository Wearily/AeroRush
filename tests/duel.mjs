import {test} from 'node:test'
import assert from 'node:assert/strict'
import {decode,pack,unpack} from '../src/peer.js'
import {follow} from '../src/duel.js'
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

test('invites are scoped to a course, direction and data-only session',()=>{
 const token=(sdp='m=application 9 UDP/DTLS/SCTP webrtc-datachannel')=>Buffer.from(JSON.stringify([1,'vista',1,'offer',sdp])).toString('base64url')
 assert.equal(decode(token(),'offer','vista').event,1)
 assert.throws(()=>decode(token(),'answer','vista'))
 assert.throws(()=>decode(token(),'offer','peaks'))
 assert.throws(()=>decode(token('m=application 9\nm=audio 9'),'offer','vista'))
 assert.throws(()=>decode('bad token','offer','vista'))
})
