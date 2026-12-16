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

test('fish retain their local offsets when animated schools share a draw',()=>{
 const reef=new T.Group(),fish=new T.BoxGeometry(),material=new T.MeshBasicMaterial()
 const schools=[-2,2].map(x=>{
  const car=new T.Group(),school=new T.InstancedMesh(fish,material,2)
  car.position.set(x,1,-20);car.rotation.y=x*.25
  for(let i=0;i<2;i++)school.setMatrixAt(i,new T.Matrix4().makeTranslation(i,0,0))
  car.add(school);reef.add(car)
  return {car}
 })
 const update=fleet(reef,schools),batch=reef.children.at(-1)
 const cam=new T.PerspectiveCamera(65,1,.1,100)
 reef.updateMatrixWorld(true)
 update(cam,cam)
 assert.equal(batch.geometry.instanceCount,4)
 for(let i=0;i<4;i++){
  const parent=schools[i>>1].car,m=new T.Matrix4()
  batch.getMatrixAt(i,m)
  const target=new T.Vector3(i%2,0,0).applyMatrix4(parent.matrixWorld)
  assert.ok(target.distanceTo(new T.Vector3().setFromMatrixPosition(m))<1e-5)
 }
 schools[0].car.position.z=40
 reef.updateMatrixWorld(true)
 update(cam,cam)
 assert.equal(batch.geometry.instanceCount,2)
})
