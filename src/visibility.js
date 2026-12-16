import * as T from 'three/webgpu'

// Preserve the original vertex buffers, primitive order and sorting bounds.
// Only rewrite the index prefix when a block enters or leaves both views.
function blocks(g,step){
 const index=g.index.array,p=g.attributes.position,v=new T.Vector3(),boxes=[]
 for(let i=0;i<index.length;i+=step){
  const box=new T.Box3()
  for(let j=i;j<Math.min(i+step,index.length);j++)box.expandByPoint(v.fromBufferAttribute(p,index[j]))
  boxes.push(box.expandByScalar(.05))
 }
 return boxes
}

function batch(o){
 const g=o.geometry,inst=o.isInstancedMesh,step=96*3
 let boxes,write
 if(inst){
  if(o.count<2||o.count*(g.index||g.attributes.position).count<3000)return
  o.computeBoundingSphere()
  if(!g.boundingBox)g.computeBoundingBox()
  const m=new T.Matrix4()
  boxes=Array.from({length:o.count},(_,i)=>{
   o.getMatrixAt(i,m)
   return g.boundingBox.clone().applyMatrix4(m).expandByScalar(.05)
  })
  // Keep the shader's instance buffer capacity fixed, even for one survivor.
  const view=new T.InstancedBufferGeometry()
  view.index=g.index;view.attributes=g.attributes;view.boundingBox=g.boundingBox
  view.boundingSphere=g.boundingSphere;view.instanceCount=o.count
  o.geometry=view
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
  if(!g.index||g.index.count<3000)return
  boxes=blocks(g,step)
  const source=g.index.array.slice()
  write=mask=>{
   let n=0
   for(let i=0;i<mask.length;i++)if(mask[i]){
    const part=source.subarray(i*step,(i+1)*step)
    g.index.array.set(part,n);n+=part.length
   }
   g.index.needsUpdate=true
   g.setDrawRange(0,n)
  }
 }
 const bounds=new T.Box3()
 for(const box of boxes)bounds.union(box)
 const mask=new Uint8Array(boxes.length).fill(1)
 return (main,reflected)=>{
  for(let parent=o;parent;parent=parent.parent)if(!parent.visible)return
  if(!main.intersectsBox(bounds)&&!reflected.intersectsBox(bounds)){
   if(mask.includes(1)){mask.fill(0);write(mask)}
   return
  }
  let changed=false
  for(let i=0;i<boxes.length;i++){
   const visible=+(main.intersectsBox(boxes[i])||reflected.intersectsBox(boxes[i]))
   if(mask[i]!==visible){mask[i]=visible;changed=true}
  }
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

export function visibility(scene){
 const batches=[],road=[]
 scene.traverse(o=>{
  if(o.userData.pavement)road.push(...blocks(o.geometry,72))
  if(o.userData.staticBatch||o.userData.pavement){
   const update=batch(o)
   if(update)batches.push(update)
  }
 })
 let width=0,height=0
 const main=new T.Frustum(),reflected=new T.Frustum(),vp=new T.Matrix4()
 return (cam,mirror,target,garage)=>{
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
  for(const update of batches)update(main,reflected)
  return rows<target.height
 }
}
