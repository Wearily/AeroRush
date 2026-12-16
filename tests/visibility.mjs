import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {visibility,mirrorRows} from '../src/visibility.js'

test('static instances follow both cameras, preserving color order and buffer capacity',()=>{
 const scene=new T.Scene(),a=new T.PerspectiveCamera(60,1,.1,40),b=a.clone()
 const target=new T.RenderTarget(300,200)
 const mesh=new T.InstancedMesh(new T.SphereGeometry(),new T.MeshBasicMaterial(),3)
 mesh.userData.staticBatch=true
 for(let i=0;i<3;i++){
  mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(i*20,0,-6))
  mesh.setColorAt(i,new T.Color().setRGB(i/2,0,0))
 }
 scene.add(mesh)
 const update=visibility(scene)
 b.position.x=40
 update(a,b,target,false)
 assert.equal(mesh.geometry.instanceCount,2)
 assert.equal(mesh.count,3)
 assert.equal(mesh.instanceColor.getX(1),1)
 assert.equal(mesh.instanceMatrix.array[28],40)
 const version=mesh.instanceMatrix.version
 update(a,b,target,false)
 assert.equal(mesh.instanceMatrix.version,version)
 a.position.x=b.position.x=100
 update(a,b,target,false)
 assert.equal(mesh.geometry.instanceCount,0)
 a.position.x=b.position.x=20
 update(a,b,target,false)
 assert.equal(mesh.geometry.instanceCount,1)
 assert.equal(mesh.instanceColor.getX(0),.5)
 assert.equal(mesh.instanceMatrix.array[12],20)
})

test('index compaction restores previously hidden sections exactly',()=>{
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.1,500)
 const g=new T.PlaneGeometry(240,4,600,1).translate(0,0,-10)
 const mesh=new T.Mesh(g),original=g.index.array.slice()
 mesh.userData.pavement=true
 scene.add(mesh)
 const update=visibility(scene),target=new T.RenderTarget(300,200)
 update(cam,cam,target,false)
 assert.ok(g.drawRange.count>0&&g.drawRange.count<original.length)
 assert.equal(target.scissor.height,200)
 update(cam,cam,target,false)
 assert.ok(target.scissor.height<200)
 cam.position.z=250
 update(cam,cam,target,true)
 assert.equal(g.drawRange.count,original.length)
 assert.deepEqual(g.index.array,original)
 assert.equal(target.scissor.height,200)
})

test('reflection covers elevated pavement and conservatively handles the near plane',()=>{
 const cam=new T.PerspectiveCamera(90,1,.1,100)
 const vp=cam.projectionMatrix,frustum=new T.Frustum().setFromProjectionMatrix(vp)
 const road=new T.Box3(new T.Vector3(-1,1,-10),new T.Vector3(1,3,-5))
 assert.ok(mirrorRows([road],frustum,vp,1000)>=834)
 road.max.z=1
 assert.equal(mirrorRows([road],frustum,vp,1000),1000)
})
