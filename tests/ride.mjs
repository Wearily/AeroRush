import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {init,step,resetRace,events,L,position,offset,pathHeading,grade,bank,suspension} from '../src/motion.js'
import {beginFinish,rollOut,shot,filmFinish} from '../src/finish.js'

test('incline and bank blend smoothly around the entire circuit including outer boost lanes',()=>{
 for(let s=0;s<L;s+=.25){
  assert.ok(Math.abs(bank(s)-bank(s+.25))<.0005)
  for(let x of [-8,8])for(let alt of [false,true]){
   const slope=u=>grade(u,x+(alt?offset(u):0))
   assert.ok(Math.abs(slope(s+.25)-slope(s))<.0015)
  }
 }
})
test('suspension follows the road at cruising speed and unloads over a fast crest',()=>{
 for(let v of [32,75,89]){
  let b=init(0,660),peak=0,travel=0
  b.v=v
  for(;b.s<1050;b.s+=v*step){
   b.bearing=position(b.s).h
   suspension(b,step)
   peak=Math.max(peak,b.lift);travel=Math.max(travel,Math.abs(b.travel))
   assert.ok(Math.abs(b.bodyPitch-b.cameraPitch)<.09)
  }
  assert.ok(travel>.01&&travel<=.085)
  assert.ok(v===32?peak===0:peak>.04&&peak<.7)
  assert.equal(b.lift,0)
  assert.ok(Math.abs(b.travel)<.001)
 }
})
test('results drive only after the finish and keep the recorded outcome',()=>{
 for(const e of events){
  const r=resetRace(e),s=e.start+e.length,b=init(0,s)
  b.branch=offset(s)<0;b.bearing=pathHeading(s,b.branch)
  b.v=54;b.score=35;b.chain=14.4;r.rank=2;r.elapsed=90
  rollOut(r,b,step)
  assert.equal(b.s,s)
  r.finished=true;beginFinish(r,b)
  const start=r.ai[0].s
  for(let i=0;i<60*120;i++)rollOut(r,b,step)
  assert.deepEqual(r.result,{rank:2,elapsed:90,score:49})
  assert.equal(r.elapsed,90)
  assert.ok(r.ai[0].s>start&&b.s>s+1000&&b.spin>1000&&Number.isFinite(b.bearing))
 }
})
test('five moving camera angles cycle with the car clear of the results panel',()=>{
 const b=init(),p=position(b.s,b.x)
 for(let [w,h] of [[390,844],[880,715],[1440,810]]){
  globalThis.innerWidth=w;globalThis.innerHeight=h
  const cam=new PerspectiveCamera(54,w/h,.085,1700)
  const phone=w<700,panel={top:h*.57,width:phone?w*.94:w*.4,right:w*.43}
  let cuts=0,prev
  for(let i=0;i<900;i++){
   const reel=i/30,az=shot(reel,w/h,phone).az
   if(Math.abs(az-prev)>1)cuts++
   prev=az
   filmFinish(cam,b,p,{reel},panel)
   cam.updateMatrixWorld()
   const q=new Vector3(p.x,p.y+.72,p.z).project(cam)
   assert.ok(Math.abs(q.x)<1&&Math.abs(q.y)<1&&q.z<1)
   assert.ok(phone?q.y>.25:q.x>.25)
  }
  assert.ok(cuts>=5)
 }
 delete globalThis.innerWidth;delete globalThis.innerHeight
})
