import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {fleet} from '../src/fleet.js'
import {visibility} from '../src/visibility.js'

test('rival wheels share draws while preserving handedness, pose, visibility and individual lamps',()=>{
 const scene=new T.Scene(),g=new T.BoxGeometry(),rim=new T.MeshBasicMaterial()
 const light=new T.MeshBasicMaterial({transparent:true})
 const cars=[-2,2].map(x=>{
  const car=new T.Group()
  car.position.set(x,0,-10)
  scene.add(car)
  for(const side of [-1,1]){
   const wheel=new T.Mesh(g,rim)
   wheel.position.x=side*.9;wheel.scale.x=side
   wheel.rotation.y=x*.1
   car.add(wheel)
  }
  car.add(new T.Mesh(g,light))
  return {car}
 })
 const update=fleet(scene,cars),prepare=visibility(scene)
 const cam=new T.PerspectiveCamera(70,1,.1,200),mirror=cam.clone()
 mirror.rotation.y=Math.PI
 prepare(cam,mirror,new T.RenderTarget(128,128),false)
 update(cam,mirror)
 const batches=scene.children.filter(o=>o.isInstancedMesh)
 assert.equal(batches.length,2)
 for(const [i,batch] of batches.entries()){
  assert.equal(batch.geometry.instanceCount,2)
  assert.equal(batch.layers.mask,1)
  for(const [j,{car}] of cars.entries()){
   const matrix=new T.Matrix4()
   batch.getMatrixAt(j,matrix)
   assert.ok(matrix.determinant()>0)
   matrix.premultiply(batch.matrixWorld)
   assert.ok(matrix.elements.every((n,k)=>Math.abs(n-car.children[i].matrixWorld.elements[k])<1e-5))
   assert.equal(car.children[i].layers.mask,0)
   assert.equal(car.children[2].layers.mask,3)
  }
 }
 cars[0].car.visible=false
 update(cam,mirror)
 assert.equal(batches[0].geometry.instanceCount,1)
 cars[1].car.visible=false
 update(cam,mirror)
 assert.equal(batches[0].visible,false)
})
