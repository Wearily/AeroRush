import * as T from 'three/webgpu'
import {positionLocal,uniform,vec3} from 'three/tsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {L,position,offset,delta,curvature,PI,abs} from './physics.js'
import {world} from './worlds.js'
import {V,flat,pbr,texture,mesh,group,face,box,rod} from './art.js'

// A cantilevered spectator terrace, with a shared animated crowd mesh.
export function raceway(scene){
 const hub=group(scene),deck=group(hub),fans=group(hub),signs=group(scene)
 const ivory=pbr(0xf8ffff,.26,.16),navy=pbr(0x075681,.34,.37),light=flat(world.color)
 const strip=flat(0xbfffff)
 let seed=727
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const pt=(s,x,y)=>{const p=position(s,x);return V(p.x,p.y+y,p.z)}
 function bake(parent){
  const batches=new Map()
  for(const obj of parent.children){
   obj.updateMatrix()
   if(!batches.has(obj.material))batches.set(obj.material,[])
   batches.get(obj.material).push(obj.geometry.clone().applyMatrix4(obj.matrix))
  }
  parent.clear()
  for(const [m,list] of batches)mesh(parent,mergeGeometries(list),m)
 }
 const clock=uniform(0),cloth=new T.MeshLambertNodeMaterial({vertexColors:true})
 cloth.positionNode=positionLocal.add(vec3(0,positionLocal.z.mul(2.74).add(clock.mul(5)).sin().mul(.085),0))
 const seats=[],skin=[0xffd19e,0x844032,0xd99366,0xffdfb2],jerseys=[0xff5378,0x18d8ff,0xbdfa25,0xffb51a,0xf1fdff,0x0c68d3]
 const person=new T.SphereGeometry(1,6,4)
 function part(center,w,h,d,color,tilt=0){
  const g=person.clone().scale(w,h,d).rotateZ(tilt).translate(...center.toArray())
  const shade=new T.Color(color),rgb=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)
  for(let i=0;i<rgb.count;i++)rgb.setXYZ(i,shade.r,shade.g,shade.b)
  g.setAttribute('color',rgb);seats.push(g)
 }
 const branding=flat(0xffffff,{map:texture(1024,128,c=>{
  const g=c.createLinearGradient(0,0,0,128)
  for(const [k,v] of [[0,world.color],[.14,'#257baa'],[.53,'#003567'],[1,'#086dac']])g.addColorStop(k,v)
  c.fillStyle=g;c.fillRect(0,0,1024,128);c.fillStyle='white';c.textAlign='center'
  c.font='italic 1000 73px Arial';c.fillText(world.name.toUpperCase(),512,89)
  for(const x of [0,864])for(let j=0;j<4;j++)for(let i=0;i<5;i++)if((i+j)%2)c.fillRect(x+i*32,j*32,32,32)
 })})
 for(const start of [7,21,35]){
  const mid=start+7,h=-position(mid).h
  const build=(m,x,y,w,t,length,angle=0)=>{
   const o=box(deck,m,...pt(mid,x,y).toArray(),w,t,length)
   o.rotation.set(0,h,angle,'YXZ')
  }
  build(navy,-15.9,-1,8,4.8,14)
  for(let j=0;j<5;j++){
   let x=-12.5-j*1.12,y=1.32+j*.61
   build(ivory,x,y-.32,1.19,.63,14)
   for(let k=0;k<16;k++){
    if(random()<.18)continue
    const s=start+.59+.85*k,base=pt(s,x,y),size=.84+random()*.21
    const tone=skin[Math.floor(random()*4)],color=jerseys[Math.floor(random()*6)]
    part(base.clone().add(V(0,.71*size,0)),.22,.62*size,.26,color)
    part(base.clone().add(V(0,1.41*size,0)),.168,.212,.17,tone)
    part(base.clone().add(V(-.03,1.55*size,0)),.18,.122,.18,random()<.5?0x412438:color)
    for(let side of [-1,1]){
     const up=random()>.53
     part(base.clone().add(V(.16,(up?1.29:.91)*size,side*.255)),.078,.37,.078,tone,up?-.4:.56)
    }
   }
  }
  build(navy,-15,6.86,8.97,.26,14.05,-.123)
  build(ivory,-15,7.02,9.08,.18,14.06,-.123)
  build(light,-10.5,6.34,.12,.22,14)
  build(strip,-10.49,6.52,.12,.057,14)
  build(navy,-11.83,1.32,.12,1.51,14)
  face(deck,branding,...pt(mid,-11.74,1.37).toArray(),13.96,1.48,h+PI/2)
  for(let side of [-1,1]){
   const s=mid+side*6.66
   rod(deck,ivory,pt(s,-18,.4),pt(s,-18.85,7.52),.33)
   rod(deck,ivory,pt(s,-18.3,4.52),pt(s,-13,6.55),.19)
  }
 }
 mesh(fans,mergeGeometries(seats),cloth).userData.staticBatch=true
 bake(deck)
 // Braking references mark the strongest turns, on the outside of the bend.
 const boards=[50,100].map(n=>flat(0xffffff,{map:texture(256,128,c=>{
  c.fillStyle='#042f54';c.fillRect(0,0,256,128)
  c.fillStyle='white';c.fillRect(4,4,248,120)
  c.fillStyle=n===50?'#e63417':'#005bb3';c.fillRect(7,7,242,14)
  c.font='italic 1000 101px Arial';c.textAlign='center';c.fillStyle='#073450';c.fillText(n,128,111)
 })}))
 let last=-180
 for(let s=123;s<L-20;s+=6){
  let k=curvature(s)
  if(abs(k)<.016||s-last<140||abs(k)<abs(curvature(s+6))||abs(k)<abs(curvature(s-6)))continue
  last=s
  const side=k>0?-1:1
  for(const [index,d] of [50,100].entries()){
   const a=s-d,x=side*10.64+(side<0?offset(a):0)
   if(a<55)continue
   rod(signs,ivory,pt(a,x,.02),pt(a,x,2.2),.109)
   face(signs,boards[index],...pt(a,x,2.51).toArray(),2.13,1.06,-position(a).h-side*.59)
  }
 }
 bake(signs)
 return (t,b,garage)=>{
  hub.visible=!garage&&abs(delta(b.s,25))<237
  clock.value=t
  fans.visible=abs(delta(b.s,25))<95
 }
}
