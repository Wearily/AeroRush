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
  pop.forEach((o,i)=>{
   o.visible=show&&b.spark>0
   if(!o.visible)return
   const f=1-b.spark/.55
   o.position.copy(car.position);o.position.x+=cos(i*2.4)*(1+2*f);o.position.z+=sin(i*2.4)*(2+f)
   o.position.y+=.33+f*(2+i%3);o.scale.setScalar(2*(1-f))
  })
 }
}

// The same lightweight effect rig follows every car, including extra online
// models. Share all geometry and the bubble shader across the grid.
export function vehicleEffects(){
 const shell=new T.SphereGeometry(1,40,24)
 const ring=new T.TorusGeometry(1,.026,6,72)
 const diamond=new T.RingGeometry(.86,1,4)
 const crest=new T.RingGeometry(.92,1,36,1,PI/2-1.12,2.24)
 const jet=new T.CylinderGeometry(.025,.125,1,7)
 const aura=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false})
 const rim=normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs().oneMinus()
 const glint=normalWorld.dot(vec3(-.45,.81,.37)).max(0).pow(52)
 const edge=rim.pow(2.2)
 aura.colorNode=vec3(.018,.56,1).add(edge.mul(vec3(.88,.8,.45))).add(glint)
 aura.opacityNode=edge.mul(.94).add(.09).add(glint.mul(.64)).min(1)
 const flash=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 flash.colorNode=vec3(.42,1,1)
 flash.opacityNode=rim.pow(1.6).mul(.85).add(.035)
 return car=>{
  const root=group(car)
  root.visible=false
  const bubble=mesh(root,shell,aura,0,.68,0)
  const hit=mesh(root,shell,flash,0,.68,0)
  const pulse=mesh(root,ring,flat(0xdf8bff,{transparent:true,depthWrite:false}),0,.46,0)
  pulse.rotation.x=PI/2
  // Reuse the same two travelling fronts for the forward prism and aft wake.
  const fronts=[0,1].map(()=>mesh(root,crest,flat(0xffffff,{transparent:true,depthWrite:false,side:T.DoubleSide})))
  const paint=flat(0xffffff,{transparent:true,opacity:.86,depthWrite:false})
  const trails=[-1,1].map(side=>{
   const o=mesh(root,jet,paint,side*.84,.24,0)
   o.rotation.x=-PI/2
   return o
  })
  let last,started
  return (t,b,show)=>{
   const kind=show&&!b.finished&&b.active
   root.visible=!!kind
   if(last!==kind||t<started){last=kind;started=t}
   if(!kind)return
   root.position.y=b.lift+b.travel
   bubble.visible=kind==='shield'
   hit.visible=bubble.visible&&!!b.shieldFlash
   if(bubble.visible){
    bubble.scale.set(1.86,1.55,2.9).multiplyScalar(1+.015*sin(t*5))
    if(hit.visible)hit.scale.copy(bubble.scale).multiplyScalar(1.06+.03*sin(t*30))
   }
   pulse.visible=kind==='wave'
   if(pulse.visible){
    const f=((t-started)*1.45)%1
    pulse.scale.setScalar(1+f*22);pulse.material.opacity=1-f
   }
   const prism=kind==='prism',directional=prism||kind==='wake'
   for(let i=0;i<fronts.length;i++){
    const o=fronts[i]
    o.visible=directional
    if(!directional)continue
    const f=((t-started)*1.7+i*.5)%1
    o.geometry=prism?diamond:crest
    o.material.color.set(i?powers[kind].color:prism?'#ffbddf':'#bcffff')
    o.material.opacity=.92*(1-f*f)
    if(prism){
     o.rotation.set(0,0,f*PI)
     o.position.set(0,1.15,-2.1-f*18)
     o.scale.setScalar(.42+f*1.34)
    }else{
     o.rotation.set(PI/2,0,0)
     o.position.set(0,.16+.15*sin(f*PI),1.7+f*3)
     o.scale.set(1.3+f*6,.55+f*4,1)
    }
   }
   const boost=!directional&&!pulse.visible&&!bubble.visible
   for(const o of trails)o.visible=boost
   if(boost){
    const length=(kind==='rush'?3.4:1.85)+sin(t*29)*.4
    paint.color.set(powers[kind].color)
    for(const o of trails){o.position.z=1.97+length*.5;o.scale.y=length}
   }
  }
 }
}
