import * as T from 'three/webgpu'
import {world as course,polar} from './worlds.js'
import {V,mesh,group,rand,flat,pbr,oval,rod,halo,bloom} from './art.js'
import {L,PI,TAU,sin,cos,position} from './physics.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Build one flower and reuse it at different scales along the banks.
function blossom(grid){
 const petals=[]
 for(let i=0;i<18;i++){
  const a=i*2.4,len=1-i*.028
  const g=grid(5,7,(u,v)=>{
   const w=(u-.5)*.66*sin(v*PI)**.69*len,r=.05+v*len
   return V(r*cos(a)-w*sin(a),.13+v*(1.2-len)+.15*v*v+.1*sin(v*PI)*(2*u-1)**2,r*sin(a)+w*cos(a))
  })
  const color=[]
  for(let j=0;j<=7;j++)for(let k=0;k<=5;k++){
   const c=new T.Color(0xfff7e6).lerp(new T.Color(0xff2994),(j/7)**1.7)
   color.push(...c.toArray())
  }
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  petals.push(g)
 }
 return mergeGeometries(petals)
}

export function gardens({world,details,grid,pt,combine,copies,template,white,chrome}){
 const trim=flat(polar?0x91fff5:0xffb5ed),accent=flat(polar?0x848dff:0xadff16)
 const glow=bloom(polar?0x46feff:0xff89ff,.84)
 const shell=pbr(polar?0x74bffa:0x73c018,.19,.24)
 const towers=[],caps=[],islands=group(world),spires=[],pads=[],flowers=[],palms=[],rings=[]
 for(const [x,z,r] of course.islands){
  oval(islands,shell,x,-r*.24,z,r,r*.46,r)
  oval(islands,white,x,-1,z,r*1.025,2,r*1.025)
  for(let i=0;i<45;i++){
   const a=i*2.4,d=r*Math.sqrt(i/45)*.9
   const p=V(x+d*sin(a),r*.18*(1-d/r),z+d*cos(a))
   if(polar){
    const h=r*(1.86+rand()*.94)*(1-d/r),w=4+rand()*11
    spires.push([p,w,h,w,a,i%2?0x6cdfff:0x956eff])
   }else if(i%3)palms.push([p,2,2+rand(),2,a])
   else flowers.push([p,17,17,17,a])
  }
  if(!polar){
   for(let j=0;j<3;j++){
    const a=j*2.4,n=4+Math.floor(rand()*5),scale=.78+rand()*.44
    const base=V(x+r*.39*sin(a),r*.12,z+r*.39*cos(a))
    for(let k=0;k<=n;k++){
     const p=base.clone().add(V(0,9*k*scale,0))
     ;(k===n?caps:towers).push([p,scale,scale,scale,a])
    }
   }
   const dome=mesh(islands,new T.SphereGeometry(r*.57,32,16,0,TAU,0,PI/2),flat(0x35dfff,{transparent:true,opacity:.32,depthWrite:false}),x,r*.18,z)
   dome.scale.y=1.39
   for(let j=0;j<8;j++){
    const rib=mesh(islands,new T.TorusGeometry(r*.57,.36,5,36,PI),white,x,r*.18,z)
    rib.scale.y=1.39;rib.rotation.y=j*PI/8
   }
  }
 }
 combine(islands,true)
 const piers=group(world)
 for(let s=0;s<L;s+=20){
  const high=pt(s,0,-.25)
  rod(piers,white,V(high.x,-3,high.z),high,3.3)
  for(const side of [-1,1]){
   const p=pt(s,side*10.32,1.3)
   rod(piers,chrome,pt(s,side*10.32,-1.7),p,.16)
   oval(piers,trim,...p.toArray(),.19,.19,.19)
   if(s%60===0)halo(details,glow,...p.toArray(),2.5)
   const q=pt(s,side*(24+rand()*19));q.y=-2.06
   if(polar){
    const h=6+rand()*35
    spires.push([q,5,h,5,s,side>0?0x478aff:0x88fffc])
   }else{
    const w=3+rand()*6
    pads.push([q,w,.49,w,s,rand()<.5?0x8adb0e:0x08b98a])
    if(rand()>.29)flowers.push([q.clone().add(V(0,.38,0)),w*.85,w,w*.85,s])
   }
  }
 }
 combine(piers,true)
 for(const fraction of (polar?[.028,.235,.453,.62,.843]:[.037,.34,.53,.85])){
  const arches=group(world)
  for(let j=0;j<7;j++){
   const s=L*fraction+j*9,p=pt(s),heading=-position(s).h
   for(const side of [-1,1]){
    const o=mesh(arches,new T.TorusGeometry(12,polar?.36:.46,7,48,PI),side===1?white:trim,...p.toArray())
    o.rotation.set(0,heading,0,'YXZ')
    o.scale.y=1.1+.18*sin(j)
    o.rotation.x=side*.35
   }
   const cap=pt(s,0,12+2*sin(j))
   if(!polar)flowers.push([cap,2.6,2.6,2.6,j])
   else halo(details,glow,...cap.toArray(),6)
  }
  combine(arches,true)
 }
 if(polar){
  // Faceted ice with bright tips and a thin luminous inclusion.
  const crystal=grid(6,6,(u,v)=>{
   const k=Math.round(6*v),a=u*TAU,r=[1,.85,.81,.8,.58,.55,0][k]
   return V(r*sin(a)+v*.33,[0,.21,.28,.31,.79,.86,1][k],r*cos(a))
  })
  const shades=[]
  for(const tint of [0x262963,0x615baa,0xb3e8ff,0x6784d4,0xa5ecff,0xeaffff,0xffffff])
   for(let j=0;j<7;j++)shades.push(...new T.Color(tint).toArray())
  crystal.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  copies(world,crystal,new T.MeshPhongMaterial({flatShading:true,vertexColors:true,side:T.DoubleSide,shininess:54,emissive:0x091942}),spires,118)
  for(let i=0;i<12;i++){
   const a=i*2.4,ring=mesh(world,new T.TorusGeometry(43+i*1.5,.68,7,76),i%2?accent:trim,282+445*sin(a),62+27*sin(5*a),70+445*cos(a))
   ring.rotation.x=1.21;rings.push(ring)
  }
 }else{
  template('Atrium1',towers,world)
  template('Terrace',caps,world)
  template('Palm',palms,world)
  const cloud=new T.TextureLoader().load('data/cloud1.png')
  cloud.colorSpace=T.SRGBColorSpace
  const sky=new T.SpriteMaterial({map:cloud,fog:false,depthWrite:false,transparent:true})
  for(let j=0;j<23;j++)halo(world,sky,272+680*cos(j*2.4),100+65*sin(j),67+680*sin(j*2.4),410,198)
  const reeds=[]
  for(const [p,w] of pads){
   for(let i=0;i<9;i++){
    const a=i*2.4,h=2+rand()*5
    reeds.push([p.clone().add(V(sin(a)*w*.86,h*.5,cos(a)*w*.86)),.12,h,.12,a,i%2?0x57b40c:0xc5e632])
   }
  }
  copies(details,new T.CylinderGeometry(.46,1,1,5),new T.MeshLambertMaterial(),reeds,103)
  copies(world,new T.SphereGeometry(1,16,6),new T.MeshLambertMaterial(),pads,108)
  copies(world,blossom(grid),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x461126}),flowers,108)
 }
 return t=>{for(let i=0;i<rings.length;i++)rings[i].rotation.y=.25*sin(t*.22+i)}
}
