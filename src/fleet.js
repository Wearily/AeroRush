import * as T from 'three/webgpu'

// Retain individual physics and poses. Only identical opaque parts share a draw.
// Left wheels need their own winding, since Three flips faces per draw.
export function fleet(scene,cars){
 const groups=new Map()
 for(const {car} of cars)car.traverse(o=>{
  if(!o.isMesh||o.material.transparent||o.material.map||o.instanceColor||o.children.length)return
  const key=[o.geometry.id,o.material.id,o.scale.x<0].join('/')
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push({car,o})
 })
 const draws=[]
 for(const parts of groups.values()){
  if(parts.length<2)continue
  const {o}=parts[0],g=new T.InstancedBufferGeometry()
  g.index=o.geometry.index;g.attributes=o.geometry.attributes
  const mesh=new T.InstancedMesh(g,o.material,parts.reduce((n,{o})=>n+(o.isInstancedMesh?o.count:1),0))
  if(o.scale.x<0)mesh.scale.x=-1
  mesh.frustumCulled=false
  mesh.visible=false
  scene.add(mesh)
  for(const part of parts)part.o.layers.disableAll()
  draws.push({mesh,parts})
 }
 const vp=new T.Matrix4(),m=new T.Matrix4(),a=new T.Frustum(),b=new T.Frustum()
 return (cam,mirror,prepared)=>{
  if(!prepared){
   a.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
   b.setFromProjectionMatrix(vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse))
  }
  const main=prepared?.main??a,reflection=prepared?.reflected??b
  for(const {mesh,parts} of draws){
   let n=0,mask=0
   for(const {car,o} of parts){
    if(!car.visible)continue
    const views=(main.intersectsObject(o)?1:0)|(reflection.intersectsObject(o)?2:0)
    if(!views)continue
    mask|=views
    // A swimming school already contains a local transform per fish.
    // Compose it with the animated parent once for both camera passes.
    if(o.isInstancedMesh){
     for(let j=0;j<o.count;j++){
      o.getMatrixAt(j,m);m.premultiply(o.matrixWorld)
      mesh.setMatrixAt(n++,m)
     }
     continue
    }
    m.copy(o.matrixWorld)
    if(mesh.scale.x<0)for(let i=0;i<16;i+=4)m.elements[i]*=-1
    mesh.setMatrixAt(n++,m)
   }
   mesh.geometry.instanceCount=n
   mesh.layers.mask=mask
   mesh.visible=n>0
   if(n)mesh.instanceMatrix.needsUpdate=true
  }
 }
}
