import * as T from 'three/webgpu'
import {V,mesh,texture,flat,rand,group,halo,bloom} from './art.js'
import {position,sin,cos,TAU,PI,offset,delta,abs} from './motion.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// One modelled canopy. Reuse the same geometry along the circuit with different rotations.
function bough(){
 const limbs=[],foliage=[],colors=[],indices=[],up=V(0,1,0)
 function stem(a,b,w,end){
  const g=new T.CylinderGeometry(end,w,a.distanceTo(b),6,1,true)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize()))
  g.translate(...a.clone().lerp(b,.5).toArray())
  limbs.push(g)
 }
 function leaf(a,angle,size,brightness){
  const f=V(cos(angle),rand()*.92-.78,sin(angle)).normalize()
  const side=V(-sin(angle),rand()-.5,cos(angle)).normalize()
  const color=new T.Color().setHSL(.19+rand()*.062,.89,brightness)
  for(let i=0;i<5;i++)for(let j=-1;j<=1;j++){
   let u=i*.25,q=sin(PI*u)**.73
   let p=a.clone().addScaledVector(f,size*u).addScaledVector(side,size*.31*q*j)
   p.y+=size*(.14*q-.06*abs(j)*q-.19*u*u)
   let k=foliage.length/3
   foliage.push(p.x,p.y,p.z)
   colors.push(...color.clone().multiplyScalar((1+u*.7)*(j===0?1.33:j===1?.7:.96)).toArray())
   if(i&&j>-1)indices.push(k-4,k-3,k,k-4,k,k-1)
  }
 }
 let root=V(0,-1,0),fork=V(.3,3.72,.15)
 stem(root,fork,.49,.315)
 for(let j=0;j<9;j++){
  let a=(j-4)*.349,d=5.4+rand()*3.9
  let mid=fork.clone().add(V(cos(a)*d*.41,1.65+rand()*.95,sin(a)*d*.48))
  let tip=mid.clone().add(V(cos(a)*d*.6,rand()*1.3-.69,sin(a)*d*.53))
  stem(fork,mid,.193,.12);stem(mid,tip,.12,.026)
  for(let i=0;i<8;i++){
   let base=mid.clone().lerp(tip,i*.132),u=a+(i%2?1:-1)*(.6+rand()*.86)
   let end=base.clone().add(V(1.47*cos(u),rand()*1.35-.77,1.47*sin(u)))
   stem(base,end,.039,.011)
   for(let k=0;k<6;k++){
    const center=base.clone().lerp(end,k*.2)
    for(let g=0;g<5;g++)leaf(center,u+g*2.4,.32+rand()*.49,.107+rand()*.205)
   }
  }
 }
 let geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(foliage,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 const tree=new T.Group()
 mesh(tree,mergeGeometries(limbs),new T.MeshLambertMaterial({color:0x694229}))
 mesh(tree,geo,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:18,specular:0x333b10,emissive:0x172600}))
 return tree
}
export function coast(world){
 const oak=bough(),trees=[],shines=[]
 const glint=texture(128,128,c=>{
  c.translate(64,64);c.globalCompositeOperation='lighter'
  let g=c.createRadialGradient(0,0,0,0,0,64)
  g.addColorStop(0,'white');g.addColorStop(.07,'#ffffdfef');g.addColorStop(.24,'#ffffb241');g.addColorStop(1,'#d5ffff00')
  c.fillStyle=g;c.fillRect(-64,-64,128,128)
  for(let j=0;j<2;j++){
   c.save();c.scale(1,.045);c.fillRect(-64,-64,128,128);c.restore();c.rotate(PI/2)
  }
 })
 const flash=flat(0xffffff,{map:glint,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 for(let s of [7,101,186,231,246,309,485,608,659,1547,1595,1684,1836,1948,1994,2122,2204,2268]){
  let side=[7,101,186,231,309,2122,2268].includes(s)?-1:1
  const p=position(s,side*11.6)
  const tree=oak.clone();world.add(tree)
  tree.rotation.y=-p.h+(side===1?PI:0)
  tree.position.set(p.x,p.y-.3,p.z)
  tree.scale.setScalar(s===7?1.14:.78+rand()*.19)
  trees.push({s,tree})
  if(side<0){
   mesh(world,new T.CylinderGeometry(2.13,2.84,10,12),flat(0x9abbd1),p.x,p.y-5,p.z)
   mesh(world,new T.CylinderGeometry(2.07,2.1,.29,12),flat(0x81ba0c),p.x,p.y+.09,p.z)
  }
 }
 for(let s=4;s<2310;s+=8){
  let q=position(s,(s%24===4?-10:10))
  if(q.y<-.5||offset(s)<0&&s%24===4)continue
  shines.push({p:V(q.x,q.y+1.09,q.z),s})
 }
 for(let j=0;j<110;j++){
  let x=rand()*39-56,z=-rand()*91-8
  shines.push({p:V(x,-1.99,z),s:rand()*100})
 }
 // All glints share one quad, facing the active camera including banking.
 const batch=new T.InstancedMesh(new T.PlaneGeometry(),flash,shines.length)
 const m=new T.Matrix4(),size=V()
 batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
 batch.frustumCulled=false
 world.add(batch)
 return (t,b,cam)=>{
  for(let {s,tree} of trees)tree.visible=abs(delta(s,b.s))<110
  let n=0
  for(const {p,s} of shines){
   if(abs(delta(s,b.s))>=147)continue
   size.setScalar(.05+.92*Math.max(0,sin(s*57.1+t*2.4))**14)
   batch.setMatrixAt(n++,m.compose(p,cam.quaternion,size))
  }
  batch.count=n;batch.visible=n>0
  if(n)batch.instanceMatrix.needsUpdate=true
 }
}
