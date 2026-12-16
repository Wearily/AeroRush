import * as T from 'three/webgpu'

// Preserve the original vertex buffers, primitive order and sorting bounds.
// Only rewrite the index prefix when a block enters or leaves both views.
function blocks(g,step,padding=.05){
 const index=g.index.array,p=g.attributes.position,v=new T.Vector3(),boxes=[]
 for(let i=0;i<index.length;i+=step){
  const box=new T.Box3()
  for(let j=i;j<Math.min(i+step,index.length);j++)box.expandByPoint(v.fromBufferAttribute(p,index[j]))
  boxes.push(box.expandByScalar(padding))
 }
 return boxes
}

// Bit 0 is the driving camera and bit 1 is the road reflection.
// A mesh can be visible in either pass, both, or neither.
function views(box,main,reflected){
 return (main.intersectsBox(box)?1:0)|(reflected?.intersectsBox(box)?2:0)
}
function batch(o,mainOnly){
 const g=o.geometry,inst=o.isInstancedMesh,step=96*3
 let boxes,write
 if(inst){
  o.computeBoundingSphere()
  const count=o.count
  // Keep the shader's instance buffer capacity fixed, even for one survivor.
  const view=new T.InstancedBufferGeometry()
  view.index=g.index;view.attributes=g.attributes;view.boundingBox=g.boundingBox
  view.boundingSphere=g.boundingSphere;view.instanceCount=o.count
  o.geometry=view
  if(!o.userData.cells&&(count<2||count*(g.index||g.attributes.position).count<3000)){
   o.computeBoundingBox()
   o.count=o.instanceMatrix.count
   return whole(o.boundingBox.clone())
  }
  o.count=o.instanceMatrix.count
  if(!g.boundingBox)g.computeBoundingBox()
  const m=new T.Matrix4()
  boxes=Array.from({length:count},(_,i)=>{
   o.getMatrixAt(i,m)
   return g.boundingBox.clone().applyMatrix4(m).expandByScalar(.05)
  })
  const attrs=[o.instanceMatrix,o.instanceColor].filter(Boolean).map(a=>[a,a.array.slice()])
  write=mask=>{
   for(const [attr,source] of attrs){
    let n=0
    for(let i=0;i<mask.length;i++)if(mask[i]){
     for(let j=0;j<attr.itemSize;j++)attr.array[n++]=source[i*attr.itemSize+j]
    }
    view.instanceCount=n/attr.itemSize
    attr.needsUpdate=true
   }
  }
 }else{
  if(!g.index||g.index.count<3000||o.userData.fixedWorld){
   if(!g.boundingBox)g.computeBoundingBox()
   return whole(g.boundingBox.clone().applyMatrix4(o.matrixWorld))
  }
  boxes=blocks(g,step,o.material.positionNode ? .12 : .05)
  const source=g.index.array.slice()
  const chunks=boxes.map((_,i)=>source.subarray(i*step,(i+1)*step))
  write=mask=>{
   let n=0
   for(let i=0;i<mask.length;i++)if(mask[i]){
    const part=chunks[i]
    g.index.array.set(part,n);n+=part.length
   }
   g.index.needsUpdate=true
   g.setDrawRange(0,n)
  }
 }
 function whole(box){
  box.expandByScalar(.12)
  return (main,reflected)=>{
   o.layers.mask=views(box,main,mainOnly?null:reflected)
  }
 }
 const bounds=new T.Box3()
 for(const box of boxes)bounds.union(box)
 const mask=new Uint8Array(boxes.length).fill(1)
 return (main,reflected)=>{
  for(let parent=o;parent;parent=parent.parent)if(!parent.visible)return
  // Keep the same packed instance ordering across passes, including
  // when the reflection temporarily hides the parent group.
  if(mainOnly&&!inst)reflected=null
  const possible=views(bounds,main,reflected)
  o.layers.mask=0
  if(!possible){
   if(mask.includes(1)){mask.fill(0);write(mask)}
   return
  }
  let changed=false
  const cells=o.userData.cells
  for(let i=0;i<boxes.length;i++){
   const bits=cells&&!cells[i].visible?0:((possible&1)&&main.intersectsBox(boxes[i])?1:0)|
              ((possible&2)&&reflected.intersectsBox(boxes[i])?2:0)
   o.layers.mask|=bits
   const visible=+(bits!==0)
   if(mask[i]!==visible){mask[i]=visible;changed=true}
  }
  if(mainOnly)o.layers.mask&=1
  if(changed)write(mask)
 }
}

// Upper bound on the highest pavement sample in clip space. Test the
// supporting corner of each box against y - h*w, without dividing by w
// near the camera. Boxes crossing the eye may conservatively use full height.
export function mirrorRows(road,frustum,matrix,height){
 const e=matrix.elements
 let h=0
 for(const box of road){
  const {min,max}=box
  if(!frustum.intersectsBox(box))continue
  while(h<1){
   const a=e[1]-h*e[3],b=e[5]-h*e[7],c=e[9]-h*e[11]
   if(a*(a>0?max:min).x+b*(b>0?max:min).y+c*(c>0?max:min).z+e[13]-h*e[15]<=0)break
   h+=1/32
  }
  if(h===1)return height
 }
 // Asphalt UV jitter <= .5 * .051 * 1.33, plus filtering and pixel rounding.
 return Math.min(height,Math.ceil(height*(.534+h*.5))+4)
}

// The ocean and the tunnel ceiling are opaque, double-sided horizontal
// planes. Only reject bounds entirely across the water and inside its edges.
// A camera close enough to clip the plane must still see both sides.
export class WaterView extends T.Frustum{
 setWater(camera,plane){
  this.side=0
  if(!plane?.visible)return
  const {x,y,z}=plane.position,{width,height}=plane.geometry.parameters,p=camera.position
  this.left=x-width/2+.5;this.right=x+width/2-.5
  this.back=z-height/2+.5;this.front=z+height/2-.5
  if(p.x<this.left||p.x>this.right||p.z<this.back||p.z>this.front||Math.abs(p.y-y)<camera.near*2)return
  this.side=Math.sign(p.y-y)
  this.y=y
 }
 intersectsBox(box){
  if(this.side&&box.min.x>this.left&&box.max.x<this.right&&box.min.z>this.back&&box.max.z<this.front&&
    (this.side>0?box.max.y<this.y-.1:box.min.y>this.y+.1))return false
  return super.intersectsBox(box)
 }
 intersectsSphere(sphere){
  const {center:p,radius:r}=sphere
  if(this.side&&(p.y-this.y)*this.side+r<-.1&&p.x-r>this.left&&p.x+r<this.right&&p.z-r>this.back&&p.z+r<this.front)return false
  return super.intersectsSphere(sphere)
 }
}
export function visibility(scene,excluded=[],water){
 scene.updateMatrixWorld(true)
 const batches=[],road=[]
 scene.traverse(o=>{
  if(o.layers.mask)o.layers.enable(1)
  if(o.userData.pavement)road.push(...blocks(o.geometry,72))
  if(o.userData.staticBatch||o.userData.pavement||o.userData.fixedWorld){
   let mainOnly=false
   for(let p=o;p;p=p.parent)if(excluded.includes(p))mainOnly=true
   const update=batch(o,mainOnly)
   o.userData.fixedWorld=true
   if(update)batches.push(update)
  }
 })
 let width=0,height=0
 const main=new WaterView(),reflected=new WaterView(),vp=new T.Matrix4()
 return (cam,mirror,target,garage)=>{
  if(mirror!==cam)mirror.layers.set(1)
  cam.updateMatrixWorld();mirror.updateMatrixWorld()
  main.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  // Initialize the entire target on allocation and after each resize.
  const resized=width!==target.width||height!==target.height
  width=target.width;height=target.height
  const rows=resized||garage||!road.length?target.height:mirrorRows(road,main,vp,target.height)
  target.scissor.set(0,0,target.width,rows)
  vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  // Crop only the culling volume. The real projection and sample grid stay fixed.
  const f=rows/target.height,e=vp.elements
  for(let i=1;i<16;i+=4)e[i]=(e[i]-(1-f)*e[i+2])/f
  reflected.setFromProjectionMatrix(vp)
  if(water){
   main.setWater(cam,water.ceiling.visible?water.ceiling:water.sea)
   // The sea belongs to the main-only road surface.
   reflected.setWater(mirror,water.ceiling)
   water.main=main;water.reflected=reflected
  }
  for(const update of batches)update(main,reflected)
  return rows<target.height
 }
}
