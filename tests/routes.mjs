import {test} from 'node:test'
import assert from 'node:assert/strict'
import {routes} from '../src/routes.js'

test('fast direct joins never open a fallback connection',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const calls=[]
 const stop=await routes('key',false,{enter:c=>calls.push(c)},async(k,h,events)=>{
  events.enter('direct')
  return ()=>calls.push('done')
 },()=>calls.push('relay'))
 t.mock.timers.tick(20000)
 stop()
 assert.deepEqual(calls,['direct','done'])
})

test('only one route can claim a guest seat, even with a late direct handshake',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const calls=[]
 let direct,relay
 const stop=await routes('key',false,{status(){},enter:c=>calls.push(c)},async(k,h,events)=>{
  direct=events
  return ()=>calls.push('direct closed')
 },async(k,h,events)=>{
  relay=events
  return ()=>calls.push('relay closed')
 })
 t.mock.timers.tick(1500)
 await Promise.resolve()
 relay.enter('relay')
 direct.enter('late')
 direct.error('late')
 stop()
 assert.deepEqual(calls,['direct closed','relay','relay closed'])
})

test('hosts accept both connection types with a single lobby',async()=>{
 let direct,relay
 const calls=[]
 const stop=await routes('key',true,{ready:()=>calls.push('ready'),enter:c=>calls.push(c)},
  async(k,h,events)=>{direct=events;return ()=>{}},
  async(k,h,events)=>{relay=events;return ()=>{}})
 direct.ready();relay.ready()
 relay.enter('guest A');direct.enter('guest B')
 stop()
 assert.deepEqual(calls,['ready','guest A','guest B'])
})
