import test from 'node:test'
import assert from 'node:assert/strict'
import {records,clock,bestCard} from '../src/records.js'
import {worlds} from '../src/worlds.js'

function disk(){
 const data=new Map()
 return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
}
test('every event, difficulty and mode has its own persistent record',()=>{
 const store=disk(),book=records(store),cases=[]
 for(const course of worlds)for(const net of [false,true]){
  const count=course.races.length+(net?course.linkGP.length:0)
  for(let i=0;i<count;i++)for(let pace=0;pace<4;pace++){
   const args=[course,i,pace,net],seconds=42+cases.length
   assert.equal(book.best(...args),null)
   book.finish(...args,seconds)
   cases.push({args,seconds})
  }
 }
 const reload=records(store)
 for(const {args,seconds} of cases)assert.equal(reload.best(...args),seconds)
})
test('only a faster displayed time replaces a record',()=>{
 const store=disk(),book=records(store),args=[worlds[3],2,2,false]
 const card=time=>bestCard(book.finish(...args,time),'Expert')
 assert.match(card(83.5),/New personal best/)
 assert.match(card(83.501),/Matched personal best/)
 assert.match(card(85),/1.50 s behind/)
 assert.equal(records(store).best(...args),83.5)
 assert.match(card(82.4),/1.10 s faster/)
 assert.equal(records(store).best(...args),82.4)
 assert.equal(clock(59.999),'1:00.00')
})
test('invalid times and unavailable storage cannot replace a faster time',()=>{
 const book=records(undefined),args=[worlds[0],0,0,true]
 for(const t of [0,-1,Infinity,NaN])assert.equal(book.finish(...args,t),null)
 assert.equal(book.finish(...args,72).saved,false)
 assert.match(bestCard(book.finish(...args,73),'Relaxed'),/Session only/)
 assert.equal(book.best(...args),72)
})
