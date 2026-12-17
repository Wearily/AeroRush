// Each world has its own course geometry selected at module initialization.
import assert from 'node:assert/strict'
globalThis.location={search:'?world='+process.argv[2]}
let seed=1531
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const {init,step,L,position,grade,curvature,advanceRace,resetRace,events,limit,offset}=await import('../src/motion.js')
const {zones}=await import('../src/drops.js')
const {world}=await import('../src/worlds.js')
assert.equal(world.id,process.argv[2])
assert.equal(events.length,world.races.length)
for(const key of ['x','y','z','h'])assert.ok(Math.abs(position(0)[key]-position(L)[key])<1e-10)
for(let s=0;s<L;s++){
 assert.ok(Math.abs(grade(s))<.25)
 assert.ok(Math.abs(curvature(s))<.055)
}
assert.ok(zones.every(z=>z.s>0&&z.s<L))
for(const e of events){
 const r=resetRace(e,1),b=init(0,e.start,-7)
 const active=new Set()
 let overtakes=0,order=r.ai.map(a=>a.index)
 for(let i=0;i<120*230&&!r.ai.every(a=>a.finished);i++){
  advanceRace(r,b,step,.48)
  if(i%12===0){
   for(const a of r.ai){
    assert.ok(Number.isFinite(a.bearing)&&Number.isFinite(a.v))
    // Until the divider begins, the inner edge extends to the midpoint
    // between the two centerlines. The outside rail never moves.
    const split=offset(a.s),inward=a.branch?a.x:-a.x
    const inside=split>=-20.8?Math.max(limit,-split/2):limit
    assert.ok(inward>=-limit-.001&&inward<=inside+.001)
    if(a.active)active.add(a.index)
   }
   const next=[...r.ai].sort((a,b)=>a.s-b.s).map(a=>a.index)
   if(order.some((v,i)=>v!==next[i]))overtakes++
   order=next
  }
 }
 assert.ok(active.size>=4,e.name+' item use')
 assert.ok(r.ai.every(a=>a.finished),e.name+' completion')
 console.log(e.name,r.elapsed.toFixed(2),active.size,'item users',overtakes,'order changes')
}
