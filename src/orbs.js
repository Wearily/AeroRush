import * as T from 'three/webgpu'
import {normalWorld,positionWorld,cameraPosition,vec3} from 'three/tsl'
import {zones,powers} from './drops.js'
import {position,delta,PI,TAU,sin,cos,bank} from './motion.js'
import {texture,mesh,group,halo,flat} from './art.js'

function jewel(){
 const color='#008cff'
 return texture(256,256,c=>{
  const circle=r=>{c.beginPath();c.arc(128,128,r,0,TAU)}
  let g=c.createLinearGradient(0,8,0,248)
  for(const [p,v] of [[0,'#ffffff'],[.33,color],[.58,'#002b58'],[.97,color]])g.addColorStop(p,v)
  circle(117);c.fillStyle=g;c.fill();c.strokeStyle='white';c.lineWidth=6;c.stroke()
  g=c.createRadialGradient(128,204,0,128,160,131)
  g.addColorStop(0,'#ffffff');g.addColorStop(.36,'#00e2dd');g.addColorStop(1,color+'14')
  circle(110);c.fillStyle=g;c.fill()
  c.shadowColor='#001749';c.shadowBlur=11;c.shadowOffsetY=4
  c.font='1000 202px Arial';c.textAlign='center';c.lineWidth=8;c.lineJoin='round'
  c.strokeStyle='#084683';c.strokeText('?',128,198)
  c.fillStyle='white';c.fillText('?',128,198);c.shadowBlur=c.shadowOffsetY=0
  g=c.createLinearGradient(0,19,0,131);g.addColorStop(0,'#fffffff0');g.addColorStop(1,'#ffffff10')
  c.beginPath();c.ellipse(128,78,87,52,0,0,TAU);c.fillStyle=g;c.fill()
  c.beginPath();c.ellipse(73,52,21,9,-.55,0,TAU);c.fillStyle='white';c.fill()
 })
}
export function orbs(scene){
 const haloRing=new T.TorusGeometry(.95,.031,5,40,PI*1.68)
 const pearl=flat(0xd4ffff),pad=new T.RingGeometry(.71,.91,36)
 const icon=new T.SpriteMaterial({map:jewel(),transparent:true,depthWrite:false})
 const baseMaterial=flat(0x00ebff,{side:T.DoubleSide})
 const rows=zones.map(({s,drops})=>{
  const row=group(scene)
  const items=drops.map(({x,id})=>{
   const p=position(s,x),base=group(row)
   base.position.set(p.x,p.y,p.z);base.rotation.set(Math.atan((position(s+1,x).y-position(s-1,x).y)/2),-p.h,bank(s),'YXZ')
   const disc=mesh(base,pad,baseMaterial,0,.087,0);disc.rotation.x=-PI/2
   const pivot=group(base)
   halo(pivot,icon,0,0,0,1.79)
   const ring=mesh(pivot,haloRing,pearl)
   return {base,pivot,ring,x,id}
  })
  return {s,row,items}
 })
 const aura=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false})
 const rim=normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs().oneMinus()
 aura.colorNode=vec3(.09,.75,1).add(rim.pow(4))
 aura.opacityNode=rim.pow(2.6).mul(.93).add(.045)
 const bubble=mesh(scene,new T.SphereGeometry(1,36,20),aura)
 bubble.scale.set(1.85,1.51,2.86)
 const trails=[-1,1].map(()=>mesh(scene,new T.CylinderGeometry(.025,.125,1,7),flat(0xffffff,{transparent:true,opacity:.83})))
 const pulse=mesh(scene,new T.TorusGeometry(1,.026,6,72),flat(0xe79aff,{transparent:true}))
 const pop=Array.from({length:13},()=>mesh(scene,new T.SphereGeometry(.062,8,6),pearl))
 return (t,b,car,show)=>{
  for(let {s,row,items} of rows){
   row.visible=show&&Math.abs(delta(s,b.s))<153
   if(row.visible)for(const {base,pivot,ring,x,id} of items){
    base.visible=!b.pickups||b.pickups.available(id)
    if(!base.visible)continue
    pivot.position.y=1.39+.17*sin(3*t+x)
    ring.rotation.set(.45*sin(t+x),.46*cos(t+x),t*2+x)
   }
  }
  bubble.visible=show&&b.active==='shield'
  if(bubble.visible){bubble.position.copy(car.position);bubble.position.y+=.66+b.lift;bubble.quaternion.copy(car.quaternion)}
  pulse.visible=show&&b.active==='wave'
  if(pulse.visible){
   const f=((powers.wave.duration-b.remaining)*1.45)%1
   pulse.position.copy(car.position);pulse.position.y+=.49
   pulse.quaternion.copy(car.quaternion);pulse.rotateX(PI/2)
   pulse.scale.setScalar(1+f*22);pulse.material.opacity=1-f
  }
  trails.forEach((o,i)=>{
   o.visible=show&&!!b.active&&b.active!=='wave'&&b.active!=='shield'
   if(!o.visible)return
   o.material.color.set(powers[b.active].color)
   o.quaternion.copy(car.quaternion);o.position.copy(car.position)
   const length=(b.active==='rush'?3.4:1.65)+sin(t*29)*.4
   o.translateX((i?1:-1)*.84);o.translateY(.24+b.lift);o.translateZ(1.97+length*.5)
   o.rotateX(-PI/2);o.scale.y=length
  })
  pop.forEach((o,i)=>{
   o.visible=show&&b.spark>0
   if(!o.visible)return
   const f=1-b.spark/.55
   o.position.copy(car.position);o.position.x+=cos(i*2.4)*(1+2*f);o.position.z+=sin(i*2.4)*(2+f)
   o.position.y+=.33+f*(2+i%3);o.scale.setScalar(2*(1-f))
  })
 }
}
