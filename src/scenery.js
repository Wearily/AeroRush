import * as T from 'three/webgpu'
import {texture as sample,positionWorld,uv,vec2,vec3,mix} from 'three/tsl'
import {PI,TAU,L,sin,cos,position,curvature,min} from './motion.js'
import {V,rand,pick,flat,pbr,texture,mesh,group,oval,rod,box,face,halo,bloom,stamp} from './art.js'
import {dusk} from './worlds.js'

export function landscape({world,details,assets,grid,pt,combine,copies,template,white,chrome,grain,time}){
 const aqua=flat(0x57ffff),lime=flat(dusk?0xff64da:0xcfff23),gold=flat(0xffdd77)
 const stone=new T.MeshLambertMaterial({color:dusk?0x544582:0x7a8e93,side:T.DoubleSide,map:texture(512,512,c=>{
  c.fillStyle='#d6e4ed';c.fillRect(0,0,512,512)
  for(let j=0;j<15000;j++){c.fillStyle=pick(['#153f5522','#48611529','#f7fffd33']);c.fillRect(512*rand(),512*rand(),rand()*10,rand()*36)}
 })})
 const deck=group(world),arches=[],rotors=[],balloons=[],boats=[],palms=[],trees=[],spruces=[],flowers=[]
 const lawn=new T.MeshLambertNodeMaterial({map:texture(512,512,c=>{
  c.fillStyle=dusk?'#148180':'#7dc80c';c.fillRect(0,0,512,512)
  for(let i=0;i<47000;i++){
   c.fillStyle=pick(['#0b602533','#d6ff673d','#e9ffbd49','#24671955'])
   c.fillRect(512*rand(),512*rand(),1+rand()*3,rand()*10)
  }
 }),side:T.DoubleSide})
 lawn.map.wrapS=lawn.map.wrapT=T.RepeatWrapping;lawn.map.repeat.set(3,10)
 // The elevated deck has a continuous underside, supports and illuminated side bands.
 for(let side of [-1,1]){
  for(let j=0;j<12;j++){
   const ribbon=(lo,hi,x)=>grid(1,130,(u,v)=>pt((j+v)*L/12,side*x,lo+u*(hi-lo)))
   mesh(deck,ribbon(-1.64,0,10),white)
   mesh(deck,ribbon(-.46,-.26,10.04),dusk?lime:aqua)
  }
 }
 for(let s=0;s<L;s+=32){
  let a=pt(s),h=a.y+4
  mesh(deck,new T.CylinderGeometry(2.24,1.37,h,10),chrome,a.x,a.y-h/2-1,a.z)
  rod(deck,white,pt(s,-9,-1.33),pt(s,9,-1.33),1.45)
 }
 combine(deck,true)
 // Small patches follow only one bank at a time, leaving views across the water.
 for(let j=0;j<24;j++){
  if((dusk?[0,2,6,8,10,12,14,15,18,20,21]:[2,6,9,12,13,15,18,23]).includes(j))continue
  const start=L*j/24,len=L/24,side=j===0?1:curvature(start+len/2)>0?-1:1
  function land(u,v){
   let s=start+v*len,d=u*23
   let p=pt(s,side*(10.05+d)),edge=min(1,min(v,1-v)*10)
   p.y+=edge*(.025+d*(dusk?.12:.46+.16*cos(s*.089))+.44*sin(.29*d)*sin(.24*s))-(1-edge)*3
   return p
  }
  mesh(world,grid(16,44,land),lawn)
  mesh(world,grid(1,44,(u,v)=>{let a=land(1,v);a.y-=u*90;return a}),stone)
  for(let i=0;i<16;i++){
   const u=.24+rand()*.68,v=.09+.82*rand(),a=land(u,v)
   if(dusk){
    const scale=.74+rand()*.68
    if(i%2===0)palms.push([a,scale,scale,scale,rand()*6])
   }else{
    const h=4+rand()*10
    if(i===4&&j%3!==1){
     const k=.56+rand()*.3
     stamp(world,assets.getObjectByName('Mast'),a.toArray(),k)
     rotors.push(stamp(world,assets.getObjectByName('Rotor'),a.clone().add(V(0,38*k,1.44*k)).toArray(),k))
     continue
    }
    trees.push([a.clone().add(V(0,h*.24,0)),.23,h*.59,.23])
    const tint=pick([0x8fe880,0xd9ff6e,0x9afe9d,0xcdff98])
    const span=h*(.83+.29*rand())
    spruces.push([a,span,h,span,i+rand(),tint])
   }
  }
  for(let i=0;i<150;i++){
   let a=land(rand()*.32,.1+rand()*.8)
   a.y+=.22;flowers.push([a,.49,.54,.49,i,pick([0xffffff,0xffde46,0xff82ca])])
  }
 }
 const flower=texture(96,96,c=>{
  c.translate(48,48)
  c.fillStyle='#589626';c.fillRect(-2,0,4,48)
  for(let j=0;j<9;j++){
   c.rotate(TAU/9);c.fillStyle='white';c.beginPath();c.ellipse(0,19,8,17,0,0,TAU);c.fill()
  }
  c.fillStyle='#ffa500';c.beginPath();c.arc(0,0,11,0,TAU);c.fill()
 })
 copies(details,new T.PlaneGeometry(),flat(0xffffff,{map:flower,side:T.DoubleSide,alphaTest:.45}),flowers,110)
 const glow=bloom(dusk?0xff73f5:0xc5ffff,.62)
 // Sculpted archways signal bridge entrances.
 for(const portion of dusk?[.024,.25,.413,.595,.844]:[.045,.28,.52,.764]){
  const ribs=group(world),s=portion*L
  for(let i=0;i<6;i++){
   const at=(u,v)=>pt(s+i*9+v+5*sin(u*PI),11.4*cos(PI*u),(13+4*cos(i*.8))*sin(u*PI))
   for(let k=0;k<2;k++){
    const points=Array.from({length:25},(_,j)=>at(j/24,k*.52))
    mesh(ribs,new T.TubeGeometry(new T.CatmullRomCurve3(points),36,k?.135:.46,7),k?(i%2?lime:aqua):white)
   }
   for(let side of [0,1])halo(world,glow,...at(.08+side*.84,0).toArray(),3)
  }
  combine(ribs,true)
 }
 if(!dusk){
  copies(world,new T.CylinderGeometry(.55,1,1,7),pbr(0x5c442c),trees,135)
  // Seven offset whorls of boughs. The tips are separate in depth,
  // with the same triangle budget as the three former cone sections.
  const needles=texture(256,256,c=>{
   for(let j=0;j<970;j++){
    const x=rand(),y=rand(),width=18+rand()*34
    c.fillStyle=pick(['#deff73','#94ce38','#1e7927','#79be1a','#418211'])
    const cx=128+(x-.5)*(37+185*y),cy=y*202
    c.beginPath();c.moveTo(cx,cy);c.lineTo(cx-width*.36,cy+rand()*34)
    c.lineTo(cx+width*.36,cy+rand()*34);c.fill()
   }
  })
  const boughs=new T.BufferGeometry(),xyz=[],texcoords=[],indices=[]
  for(let k=0;k<7;k++)for(let j=0;j<7;j++){
   const a=j*TAU/7+k*2.4,u=k/6,r=(.295-.214*u)*(1+.115*sin(13*a)),y=.57+.52*u
   const i=xyz.length/3
   for(const v of [0,1])for(const side of [-1,1]){
    const w=side*r*(v?.63:.11),d=r*v
    xyz.push(cos(a)*d-sin(a)*w,y-v*(.388-.133*u+.04*sin(a*11)),sin(a)*d+cos(a)*w)
    texcoords.push((side+1)/2,1-v)
   }
   indices.push(i,i+1,i+2,i+1,i+3,i+2)
  }
  boughs.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  boughs.setAttribute('uv',new T.Float32BufferAttribute(texcoords,2))
  boughs.setIndex(indices);boughs.computeVertexNormals()
  copies(world,boughs,new T.MeshLambertMaterial({map:needles,side:T.DoubleSide,alphaTest:.35,emissive:0x0a2608}),spruces,120)
  const shade=texture(1536,1536,c=>{
   c.fillStyle='white';c.fillRect(0,0,1536,1536)
   c.scale(1.5,1.5);c.translate(256,384)
   for(const [p,,h] of spruces){
    const x=p.x+.27*h,y=p.z-.27*h,r=h*.69
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,'#323232');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
   }
  })
  shade.flipY=false;shade.colorSpace=T.NoColorSpace
  lawn.colorNode=sample(lawn.map).rgb.mul(sample(shade,positionWorld.xz.add(vec2(256,384)).div(1024)).r)
  // Ridgeline with a snow boundary that follows the exposed faces.
  const hazes=[0,1,2].map(i=>{
   const map=new T.TextureLoader().load('data/cloud'+i+'.png')
   map.colorSpace=T.SRGBColorSpace
   return new T.SpriteMaterial({map,fog:false,transparent:true,depthWrite:false,opacity:.89})
  })
  for(let i=0;i<34;i++)halo(world,hazes[i%3],290+585*sin(i*2.4),76+rand()*135,94+588*cos(i*2.4),320,133)
  const rock=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  for(let j=0;j<16;j++){
   const origin=j/16*TAU
   const ridge=grid(38,21,(u,v)=>{
    const a=origin+u*TAU/16,h=163+70*sin(13*a)+29*cos(37*a)+15*sin(77*a)+4*cos(231*a)
    const r=540+315*v+53*sin(7*a)+18*cos(52*a+v)+4*rand()
    return V(306+r*cos(a),-12+v**1.45*h+rand()*6,108+r*sin(a))
   })
   const rgb=[],p=ridge.attributes.position
   for(let i=0;i<p.count;i++){
    const h=p.getY(i),snow=h+14*sin(i*.61)>119
    rgb.push(...new T.Color(snow?0xf4fcff:h>57?0x688fad:0x209178).toArray())
   }
   ridge.setAttribute('color',new T.Float32BufferAttribute(rgb,3));mesh(world,ridge,rock)
  }
  const waterfall=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  const flow=sample(grain,uv().mul(vec2(.19,.017)).add(vec2(0,time.mul(.026)))).r
  waterfall.colorNode=mix(vec3(.017,.49,.81),vec3(1,1.3,1.4),flow.pow(1.35).add(uv().y.oneMinus().pow(5)))
  for(const [x,z,r,h] of [[-70,-188,46,39],[175,-163,49,72],[484,107,64,98],[253,359,58,75],[748,50,74,120],[-145,348,92,85]]){
   const cliff=group(world)
   mesh(cliff,new T.CylinderGeometry(r*.79,r,h+5,26),stone,x,h/2-2.5,z)
   oval(cliff,lawn,x,h,z,r*.84,6,r*.84)
   for(let k=0;k<6;k++){
    const a=(k+.5)*TAU/6,px=x+r*.8*cos(a),pz=z+r*.8*sin(a)
    oval(cliff,stone,px,h*.31,pz,r*.23,h*.72,r*.21)
    oval(cliff,lawn,px,h,pz,r*.26,4,r*.24)
    for(let i=0;i<9;i++)oval(cliff,lawn,px+rand()*15-7,h+3,pz+rand()*16-8,3,rand()*6+1,4)
   }
   for(let k=0;k<6;k++){
    const a=k*TAU/6
    mesh(cliff,grid(12,19,(u,v)=>{
     const d=r*(1.02-.214*v),t=a+(u-.5)*.69
     return V(x+d*cos(t),v*(h+6)-3,z+d*sin(t))
    }),waterfall)
   }
   combine(cliff,true)
  }
  for(let i=0;i<18;i++){
   const x=i<3?[-18,20,67][i]:280+rand()*830-415,z=i<3?-266-i*38:80+rand()*830-415
   const y=i<3?40+i*8:97+rand()*56
   const b=group(world),tint=pbr(pick([0xf82166,0xffa21a,0x00bcfc,0xacf20f,0x945af7]),.29,.22)
   for(let j=0;j<16;j++)mesh(b,grid(4,15,(u,v)=>{
    let r=(.58+.42*v)*12*sin(.21+v*(PI-.21))*(1+.045*sin(u*PI)),a=TAU*(j+u)/16
    return V(r*cos(a),-12.9+23*v,r*sin(a))
   }),j%2?white:tint)
   box(b,chrome,0,-15,0,3.2,2.4,3.2)
   for(let side of [-1,1])for(let d of [-1,1])rod(b,white,V(side,-14,d),V(side*2,-11,d*2),.12)
   combine(b);b.position.set(x,y,z);balloons.push([b,y])
  }
 }else{
  template('Palm',palms,world)
  // The harbour skyline uses lit window grids with varying occupancy.
  const windows=texture(512,1024,c=>{
   c.fillStyle='#16216a';c.fillRect(0,0,512,1024)
   for(let y=0;y<1024;y+=18)for(let x=0;x<512;x+=12){
    c.fillStyle=pick(['#372c79','#ffb48b','#c5f8ff','#3a3888','#3271aa','#353477','#b680e3'])
    c.fillRect(x+1,y+3,10,11)
   }
  })
  const facade=flat(0xffffff,{map:windows})
  for(const [x,z,r] of [[-112,-282,87],[240,-82,92],[383,-422,121],[815,-91,88],[236,196,84],[-205,209,114],[535,573,111]]){
   const block=group(world)
   oval(block,stone,x,-3,z,r,9,r)
   for(let j=0;j<22;j++){
    let a=j*2.4,d=r*.84*Math.sqrt(j/22),px=x+d*cos(a),pz=z+d*sin(a),h=(52+rand()*95)*(1-.68*d/r),w=7+rand()*8
    const tint=[aqua,lime,gold][j%3]
    mesh(block,new T.CylinderGeometry(w*.82,w,h,16),facade,px,h/2,pz)
    for(let k of [.33,.68,1])mesh(block,new T.CylinderGeometry(w*(1.02-.18*k),w*(1.02-.18*k),.81,16),tint,px,h*k,pz)
    if(j%3===0)rod(block,tint,V(px,h,pz),V(px,h+12,pz),.38)
   }
   combine(block,true)
  }
  for(const [x,z,rot] of [[58,-157,-.36],[551,234,2.12]]){
   const base=group(world);base.position.set(x,0,z);base.rotation.y=rot
   const wheel=group(base);wheel.position.y=37
   for(let side of [-1,1]){
    rod(base,white,V(0,37,0),V(side*14,0,3),1.54)
    mesh(wheel,new T.TorusGeometry(32,.43,7,96),side===1?lime:aqua,0,0,side*1.6)
   }
   oval(base,chrome,0,-1,0,24,4,21);oval(wheel,gold,0,0,0,3,3,3)
   for(let i=0;i<30;i++){
    let a=i*TAU/30,p=V(32*cos(a),32*sin(a),0)
    rod(wheel,i%3?aqua:gold,V(),p,.142)
    oval(wheel,[lime,gold,aqua][i%3],...p.toArray(),1.67,1.67,2.36)
   }
   combine(wheel);arches.push(wheel)
  }
  const docks=group(world)
  for(const [x,z] of [[-69,-45],[154,-164],[331,20],[570,-66],[596,154],[334,310],[124,177]]){
   box(docks,white,x,-1.69,z,4.5,2,64)
   for(let i=0;i<5;i++){
    const a=stamp(world,assets.getObjectByName('Catamaran'),[x+14,-2.26,z-26+i*13],1.5,-PI/2)
    boats.push(a)
    rod(docks,i%2?lime:aqua,V(x,.5,z-26+i*13),V(x,5,z-26+i*13),.29)
   }
  }
  combine(docks,true)
  const lamps=group(world)
  for(let s=0;s<L;s+=15){
   const side=s%30?1:-1,p=pt(s,side*10.5,6.1)
   rod(lamps,chrome,pt(s,side*10.5),p,.18)
   rod(lamps,side>0?lime:aqua,p,pt(s,side*8,6.13),.25)
   halo(details,glow,...p.toArray(),3.6)
  }
  combine(lamps,true)
 }
 return t=>{
  rotors.forEach((o,i)=>o.rotation.z=t*.53+i)
  balloons.forEach(([o,y],i)=>{o.position.y=y+4*sin(i+t*.29);o.rotation.z=.084*sin(t*.46+i)})
  arches.forEach(o=>o.rotation.z=t*.095)
  boats.forEach((o,i)=>{o.position.y=-2.16+.16*sin(t+i);o.rotation.z=.07*sin(1.5*t+i)})
 }
}
