import test from 'node:test'
import assert from 'node:assert/strict'
import {career,levels,rewards} from '../src/career.js'
function store(){
 let data
 return {getItem:()=>data,setItem:(k,v)=>{data=v}}
}
test('new tour starts with one unlocked level and prevents skipping',()=>{
 const run=career(store())
 assert.equal(run.total(),0)
 assert.ok(run.available(0))
 for(const n of [null,-1,1,14,15])assert.ok(!run.available(n))
 assert.throws(()=>run.record(1,{rank:1,elapsed:42}))
})
test('stars and fastest times persist independently across retries',()=>{
 const s=store(),run=career(s)
 run.record(0,{rank:5,elapsed:58})
 assert.equal(run.total(),1)
 assert.ok(run.available(1))
 run.record(0,{rank:3,elapsed:48})
 assert.equal(run.total(),2)
 run.record(0,{rank:1,elapsed:49})
 run.record(0,{rank:6,elapsed:53})
 assert.equal(run.total(),3)
 assert.deepEqual(career(s).best(0),{stars:3,time:48})
})
test('all five chapters, paint thresholds and final completion survive reloads',()=>{
 const s=store()
 assert.equal(new Set(levels.map(l=>l.key)).size,15)
 for(let i=0;i<levels.length;i++){
  const run=career(s)
  assert.equal(run.next(),i)
  run.record(i,{rank:1,elapsed:80})
  assert.equal(run.paints().length,rewards.filter(r=>r.at<=(i+1)*3).length)
 }
 const final=career(s)
 assert.equal(final.total(),45)
 assert.equal(final.next(),15)
 assert.ok(!final.available(15))
 assert.deepEqual(final.paints(),rewards.map(r=>r.color))
})

test('extending a circuit preserves stars without comparing old one-lap best times',()=>{
 const s=store()
 s.setItem('',JSON.stringify({'vista-3':{stars:3,time:42}}))
 const run=career(s)
 assert.equal(run.total(),3)
 assert.equal(run.best(2).time,undefined)
 run.record(0,{rank:1,elapsed:30})
 run.record(1,{rank:1,elapsed:35})
 run.record(2,{rank:4,elapsed:91})
 assert.deepEqual(career(s).best(2),{stars:3,time:91,laps:2})
})
