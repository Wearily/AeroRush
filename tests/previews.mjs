import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {worlds} from '../src/worlds.js'
import {eventScene,courseBanner,routeThumb} from '../src/previews.js'

test('each selector has its own scene and a scaled circuit outline',()=>{
 const routes=new Set()
 for(const w of worlds){
  const file='courses/'+w.id+'.webp'
  assert.ok(courseBanner(w).includes(file))
  assert.equal(readFileSync('game/'+file).toString('ascii',8,12),'WEBP')
  const route=routeThumb(w)
  assert.doesNotMatch(route,/NaN|Infinity/)
  routes.add(route)
 }
 assert.equal(routes.size,worlds.length)
})

test('only sprints highlight part of a lap, including those across the line',()=>{
 for(const w of worlds)for(const [,start,length] of w.races){
  const svg=routeThumb(w,start,length)
  if(length>=1)assert.doesNotMatch(svg,/stroke-dasharray/)
  else{
   assert.ok(svg.includes('stroke-dashoffset="'+(-start)+'"'))
   assert.ok(svg.includes('stroke-dasharray="'+length+' '+(1-length)+'"'))
  }
 }
})

test('every multiplayer event has a distinct local scene thumbnail',()=>{
 const scenes=new Set()
 for(const w of worlds)for(let i=0;i<w.races.length+w.linkGP.length;i++){
  const file=eventScene(w,i).match(/src="([^"]+)"/)[1]
  assert.equal(readFileSync('game/'+file).toString('ascii',8,12),'WEBP')
  assert.ok(!scenes.has(file))
  scenes.add(file)
 }
})
