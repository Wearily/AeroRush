import {fleet} from './fleet.js'
import {gardens} from './soundings.js'
import {vista,dusk,lotus,polar} from './worlds.js'
import {landscape} from './scenery.js'
import {coast} from './coast.js'
import * as T from 'three/webgpu'
import {normalWorld,texture as sample,vec2,vec3,uniform,positionWorld,cameraPosition,screenUV,uv,mix,smoothstep,float} from 'three/tsl'
import {sin,cos,PI,TAU,L,pads,forks,offset,abs,min,max,hypot,depth,mod,position,curvature,level,delta,clamp} from './motion.js'
import {V,rand,pick,flat,pbr,texture,woven,paved,mesh,group,oval,rod,box,face,halo,bloom,palette,stamp} from './art.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const pt=(s,x=0,y=0)=>{let p=position(s,x);return V(p.x,p.y+y,p.z)}
function grid(n,k,fn){
 let ar=[],uv=[],idx=[]
 for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
  let a=ar.length/3;ar.push(...fn(i/n,j/k).toArray());uv.push(i/n,j/k)
  if(i*j)idx.push(a-n-2,a-n-1,a,a-n-2,a,a-1)
 }
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(ar,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals()
 return g
}
const dummy=new T.Object3D()
// Keep spatial neighbours together so Three can reject off-camera batches
// independently for the main camera and the reflected view.
function cells(list,size){
 const sets=new Map()
 for(const entry of list){
  const p=entry[0],id=Math.floor(p.x/size)+','+Math.floor(p.z/size)
  if(!sets.has(id))sets.set(id,[])
  sets.get(id).push(entry)
 }
 return sets.values()
}
function copies(parent,g,m,list,size){
 if(size){
  for(const batch of cells(list,size))copies(parent,g,m,batch)
  return
 }
 if(list.length===1&&!list[0][5]){
  const [[a,w,h,d,r=0]]=list
  const o=mesh(parent,g,m,...a.toArray());o.scale.set(w,h,d);o.rotation.y=r;o.userData.fixedWorld=!parent.userData.moving;return o
 }
 // Three embeds small instance array lengths in its shader source. Share
 // the same compiled programs across differently populated scenery cells.
 const n=list.length
 const capacity=parent.userData.moving||n<=1||n>1000?n:Math.min(1000,2**Math.ceil(Math.log2(n)))
 let o=new T.InstancedMesh(g,m,capacity)
 o.count=n
 list.forEach(([a,w,h,d,r=0,col],i)=>{
  dummy.position.copy(a);dummy.rotation.set(0,r,0);dummy.scale.set(w,h,d);dummy.updateMatrix()
  o.setMatrixAt(i,dummy.matrix)
  if(col)o.setColorAt(i,new T.Color(col))
 })
 o.userData.staticBatch=!parent.userData.moving
 parent.add(o);return o
}
function combine(parent,staticBatch=false){
 let map=new Map()
 for(let o of parent.children){
  o.updateMatrix()
  if(!map.has(o.material))map.set(o.material,[])
  let g=o.geometry.clone().applyMatrix4(o.matrix)
  map.get(o.material).push(g)
 }
 parent.clear()
 for(let [m,list] of map)mesh(parent,mergeGeometries(list),m).userData.staticBatch=staticBatch
}
export function scape(scene,assets,distant){
 const time=uniform(0),wet=uniform(.6),deep=uniform(0),grain=woven()
 const skyMat=new T.MeshBasicNodeMaterial({side:T.BackSide,fog:false,depthWrite:false})
 let dir=positionWorld.sub(cameraPosition).normalize()
 const st=dir.xz.div(dir.y.max(.015).add(.16)).mul(.007).add(cameraPosition.xz.mul(.000008)).add(time.mul(.000049))
 let cover=float(0),shade=float(0)
 for(let j=0;j<6;j++){
  let s=st.mul(1+j*.041)
  let density=sample(grain,s).r.mul(.51).add(sample(grain,s.mul(2.29)).g.mul(.28)).add(sample(grain,s.mul(5.24)).b.mul(.17)).add(sample(grain,s.mul(10.61)).r.mul(.077))
  let alpha=smoothstep(.613+.026*abs(j-3),.768,density).mul(.66)
  shade=shade.add(cover.oneMinus().mul(alpha).mul(.41+j*.23))
  cover=cover.add(cover.oneMinus().mul(alpha))
 }
 let gradient=mix(vec3(.21,.761,1),vec3(.001,.115,.72),smoothstep(-.08,.34,dir.y))
 let sun=dir.dot(vec3(-.6,.61,-.54).normalize()).max(0).pow(22)
 let cloud=vec3(.89,1.06,1.3).mul(shade.add(.35)).mul(wet.mul(-.43).add(1.22))
 skyMat.colorNode=mix(mix(gradient,cloud,cover.mul(.035).min(1)).add(sun.mul(.78)),vec3(.003,.39,.68),deep)
 if(dusk){
  const angle=dir.dot(vec3(.068,.103,-.9924).normalize()).max(0)
  const evening=mix(mix(vec3(1,.38,.19),vec3(.42,.066,.44),smoothstep(-.04,.19,dir.y)),vec3(.014,.028,.24),smoothstep(.17,.47,dir.y))
  skyMat.colorNode=mix(evening,cloud.mul(vec3(1,.44,.37)),cover.mul(.026).min(.79)).add(angle.pow(50).mul(vec3(.99,.29,.03))).add(smoothstep(.9974,.9978,angle).mul(vec3(1.5,1.2,.52)))
 }
 if(polar){
  const angle=dir.x.atan(dir.z)
  const ridge=angle.mul(6).sin().mul(.055).add(angle.mul(3).add(time.mul(.08)).sin().mul(.076)).add(.26)
  const curtain=dir.y.sub(ridge).abs().mul(4.7).oneMinus().max(0).pow(2)
  const threads=sample(grain,vec2(angle.mul(.064).add(time.mul(.001)),dir.y.mul(.002))).r
  const band=mix(vec3(.11,.026,.67),vec3(.004,1,.67),angle.mul(4).sin().mul(.5).add(.5))
  const stars=sample(grain,dir.xz.div(dir.y.add(1.15)).mul(1.12)).b.pow(39)
  skyMat.colorNode=mix(vec3(.039,.145,.44),vec3(.001,.003,.055),smoothstep(-.05,.35,dir.y)).add(band.mul(curtain).mul(threads.add(.32))).add(stars)
 }
 const sky=mesh(scene,new T.SphereGeometry(1420,40,20),skyMat)
 sky.frustumCulled=false;sky.renderOrder=500
 const reflection=new T.RenderTarget(640,360,{type:T.UnsignedByteType}),mirror=new T.PerspectiveCamera()
 const surface=group(scene),world=group(scene),reef=group(scene)
 const jitter=sample(grain,positionWorld.xz.mul(.064)).rg.sub(.5)
 const patch=sample(grain,positionWorld.xz.mul(.00061)).r
 const uvR=vec2(screenUV.x,screenUV.y.oneMinus()).add(jitter.mul(vec2(.006,.051)).mul(patch.add(.33)))
 const refl=sample(reflection.texture,uvR).rgb
 const wave=sample(grain,positionWorld.xz.mul(.004).add(time.mul(.00061))).r.sub(sample(grain,positionWorld.zx.mul(.0038).sub(time.mul(.00044))).g).abs().oneMinus().pow(13)
 const details=group(world),white=pbr(0xf5ffff,.3,.23),chrome=pbr(0x92afce,.62,.19),cyan=flat(0x82ffff),lime=flat(0xbcff06)
 const glass=flat(0x61f0ff,{transparent:true,side:T.DoubleSide,opacity:.14,depthWrite:false})
 const roadMap=texture(1024,1024,c=>{
  c.fillStyle='#384359';c.fillRect(0,0,1024,1024)
  for(let x of [48,968]){c.fillStyle='#ffffff';c.fillRect(x,0,8,1024)}

  for(let i=0;i<5100;i++){c.fillStyle=rand()<.5?'#11172913':'#aabbcc0e';c.fillRect(rand()*1024,rand()*1024,1,45+rand()*144)}
  for(let x of [140,219,472,552,805,882]){
   let g=c.createLinearGradient(x-30,0,x+30,0);g.addColorStop(0,'#00112600');g.addColorStop(.5,'#0011265c');g.addColorStop(1,'#00112600');c.fillStyle=g;c.fillRect(x-30,0,60,1024)
  }
  const im=c.getImageData(0,0,1024,1024)
  for(let i=0;i<im.data.length;i+=4){let n=(rand()-.5)*43;for(let j=0;j<3;j++)im.data[i+j]+=n}
  c.putImageData(im,0,0)
 })
 roadMap.wrapT=T.RepeatWrapping;roadMap.repeat.y=Math.round(L/22)
 const asphalt=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
 const road=sample(roadMap).rgb,shine=patch.mul(.31).add(.093).add(wet.mul(.26))
 const dapples=sample(grain,positionWorld.xz.mul(.002)).g.add(sample(grain,positionWorld.xz.mul(.014)).b.mul(.28))
 const canopy=sample(grain,positionWorld.xz.mul(.000225)).b
 const shadows=smoothstep(.38,.84,dapples).mul(smoothstep(.32,.85,canopy.add(uv().x.sub(.5).abs().mul(.76)))).mul(deep.oneMinus())
 const grit=sample(grain,positionWorld.xz.mul(.088)).b
 const spec=grit.pow(6).mul(patch).mul(.54)

 asphalt.colorNode=mix(road,refl,shine).add(spec).mul(shadows.mul(-.81).add(1)).add(wave.pow(2).mul(deep).mul(vec3(.135,.32,.44)).mul(dapples))
 mesh(surface,grid(6,1640,(u,v)=>pt(v*L,u*20-10)),asphalt).userData.pavement=true
 const extension=[]
 for(let [a,b] of forks){
  const g=grid(5,b-a,(u,v)=>{
   let s=a+v*(b-a),left=offset(s)-10
   return pt(s,left+min(20,-offset(s))*u)
  })
  let attr=g.attributes.uv
  for(let i=0;i<attr.count;i++){
   let s=a+attr.getY(i)*(b-a)
   attr.setXY(i,attr.getX(i)*min(1,-offset(s)/20),s/L)
  }
  extension.push(g)
 }
 if(extension.length)mesh(surface,mergeGeometries(extension),asphalt).userData.pavement=true
 const kerbMap=texture(64,256,c=>{
  for(let i=0;i<4;i++){
   c.fillStyle=['#0084e3','#faffff','#9ddc00','#faffff'][i];c.fillRect(0,i*64,64,64)
   c.fillStyle='#002e472c';c.fillRect(0,i*64,64,3)
  }
 })
 kerbMap.wrapT=T.RepeatWrapping
 const kerb=flat(0xffffff,{map:kerbMap,side:T.DoubleSide})
 let edge=group(scene)
 function border(a,b,x,side){
  const n=Math.ceil((b-a)*.6)
  function strip(m,f){
   let g=grid(1,n,(u,v)=>{let s=a+v*(b-a);return f(s,x(s),u)})
   const attr=g.attributes.uv
   for(let i=0;i<attr.count;i++)attr.setY(i,attr.getY(i)*(b-a)/8)
   mesh(edge,g,m)
  }
  strip(kerb,(s,d,u)=>pt(s,d-u*.87*side,.052-u*.036))
  strip(glass,(s,d,u)=>pt(s,d,u*1.05))
  strip(white,(s,d,u)=>pt(s,d,1+u*.094))
  strip(chrome,(s,d,u)=>pt(s,d,-1.08+1.36*u))
  strip(cyan,(s,d,u)=>pt(s,d,.23+u*.064))
 }
 border(0,L,()=>10,1)
 border(0,L,s=>offset(s)-10,-1)
 for(let [a,b] of forks){
  let j=a
  while(offset(j)>-20.8)j++
  border(j,b-(j-a),()=>-10,-1)
  border(j,b-(j-a),s=>offset(s)+10,1)
 }
 combine(edge,true)
 const accelerator=flat(0xffffff,{side:T.DoubleSide,map:texture(256,512,c=>{
  c.fillStyle='#0089cf';c.fillRect(0,0,256,512)
  for(let j=0;j<4;j++){
   c.beginPath();c.moveTo(0,116+j*128);c.lineTo(128,28+j*128);c.lineTo(256,116+j*128)
   c.lineWidth=32;c.strokeStyle='#c0ff08';c.stroke()
  }
 })})
 for(let a of pads)mesh(scene,grid(1,14,(u,v)=>pt(a+v*14-7,offset(a+v*14-7)+u*8-4,.039)),accelerator)
 const rail=group(scene),flatBlack=flat(0x152139)
 const gridPaint=group(surface)
 for(let i=0;i<6;i++){
  let x=i%2?-3.6:3.6,s=i*7
  for(let d of [-1,1])mesh(gridPaint,grid(1,5,(u,v)=>pt(s-.8+v*3.35,x+1.62*d+u*.112,.022)),white)
  mesh(gridPaint,grid(1,1,(u,v)=>pt(s+2.44+v*.117,x-1.62+u*3.34,.022)),white)
 }
 for(let j=0;j<32;j++)for(let k=0;k<2;k++){
  let x=(j-16)*.56,s=46+k*.56
  mesh(gridPaint,grid(1,1,(u,v)=>pt(s+v*.56,x+u*.56,.025)),(k+j)%2?white:flatBlack)
 }
 combine(gridPaint)
 const arrow=flat(0xffffff,{map:texture(256,144,c=>{
  c.fillStyle='#164650';c.fillRect(0,0,256,144)
  c.strokeStyle='#c5ff00';c.lineWidth=33
  for(let x of [32,147]){c.beginPath();c.moveTo(x,-7);c.lineTo(x+64,72);c.lineTo(x,151);c.stroke()}
 })})
 for(let side of [-1,1]){
  for(let s=0;s<L;s+=6){
   if(side<0&&offset(s)<0)continue
   rod(rail,chrome,pt(s,side*10),pt(s,side*10,1.12),.078)
   let k=curvature(s)
   if(side*k<-.006&&s%12===0){
    let p=pt(s,side*10.3,1.96),o=face(rail,arrow,...p.toArray(),2.45,1.43,-position(s).h-side*.62)
    if(side===1){
     o.geometry=o.geometry.clone()
     const attr=o.geometry.attributes.uv
     for(let j=0;j<attr.count;j++)attr.setX(j,1-attr.getX(j))
    }
   }
  }
 }
 combine(rail,true)
 const badge=flat(0xffffff,{map:texture(1024,192,c=>{
  let g=c.createLinearGradient(0,0,0,192)
  for(let [k,v] of [[0,'#dfffff'],[.35,'#009ad6'],[.5,'#005299'],[1,'#0ecbea']])g.addColorStop(k,v)
  c.fillStyle=g;c.fillRect(0,0,1024,192)
  c.font='italic 1000 112px Arial';c.fillStyle='white';c.textAlign='center';c.fillText('AERO RUSH',512,131)
  c.fillStyle='#bcff13'
  for(let x of [40,104,856,920]){c.beginPath();c.moveTo(x,152);c.lineTo(x+40,36);c.lineTo(x+82,36);c.lineTo(x+42,152);c.fill()}
 })})
 const branding=group(world)
 for(let s of [119,244,331,528,689,1544,1812,2024,2186]){
  let p=pt(s,10.42,1.74)
  face(branding,badge,...p.toArray(),6.9,1.29,-position(s).h-1.34)
  for(let j of [-2,2])rod(branding,chrome,pt(s+j,10.5),pt(s+j,10.5,1.75),.09)
 }
 combine(branding,true)
 const ocean=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
 const ripple=sample(grain,positionWorld.xz.mul(vec2(.009,.043)).add(time.mul(.0018))).rg
 ocean.colorNode=mix(vec3(.002,.176,.595),vec3(.003,.88,.841),ripple.x).add(wave.mul(.31)).add(ripple.y.pow(7).mul(4.4))
 if(dusk)ocean.colorNode=mix(vec3(.015,.025,.18),vec3(.36,.116,.4),ripple.x).add(wave.mul(vec3(.64,.22,.22))).add(ripple.y.pow(8).mul(vec3(2,1,.45)))
 if(polar)ocean.colorNode=mix(vec3(.002,.014,.12),vec3(.023,.18,.39),ripple.x).add(wave.mul(vec3(.03,.29,.32)))
 const sea=mesh(surface,new T.PlaneGeometry(2700,2600),ocean,0,-2.1,0);sea.rotation.x=-PI/2
 // Keep each near/far pair on a single bound. Hysteresis avoids switching
 // meshes repeatedly while a car is driving along the cell boundary.
 const levels=[]
 const towersFar=new Map()
 function distantTower(key){
  if(towersFar.has(key))return towersFar.get(key)
  const k=Number(key.slice(-1))
  const g=grid(22,3,(u,v)=>{
   const a=u*TAU,r=(8+.37*sin(PI*v))*(k===1?1+.105*cos(3*a):k===2?1+.072*cos(4*a):1)
   return V(r*cos(a),v*9,r*sin(a))
  })
  const mat=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  const trims=uv().y.sub(.5).abs().greaterThan(.474)
  const mullion=uv().x.mul(12).fract().lessThan(.026)
  const panes=uv().y.mul(3).fract().lessThan(.037)
  const glass=assets.getObjectByName(key).children.find(o=>o.material?.name==='glass')
  const base=glass?.material.colorNode||vec3(.01,.44,.78)
  mat.colorNode=trims.select(vec3(.87,.97,1),panes.select(vec3(.015,.87,1),base.add(mullion.select(.29,0))))
  const pair=[g,mat];towersFar.set(key,pair);return pair
 }
 function levelPair(parent,batch,range){
  const near=group(parent),far=group(parent),bounds=new T.Box3()
  for(const [p] of batch)bounds.expandByPoint(p)
  levels.push({near,far,bounds,range})
  return {near,far}
 }
 function updateLevels(p){
  for(const {near,far,bounds,range} of levels){
   if(!near.parent.visible)continue
   near.visible=bounds.distanceToPoint(p)<range*(near.visible?1.09:1)
   far.visible=!near.visible
  }
 }
 function template(key,list,parent,override=null){
  const obj=assets.getObjectByName(key),cheap=distant?.getObjectByName(key+'Distant')
  const tower=key.startsWith('Atrium'),marine=!!override&&parent!==world
  // Pool matching scenery across cells while retaining each cell's exact
  // near/far decision. Keep singletons on their original shader path.
  const pools=new Map()
  function add(cell,g,m,batch){
   if(parent.userData.moving||batch.length<2||m.transparent)return copies(cell,g,m,batch)
   const key=g.id+'/'+m.id
   if(!pools.has(key))pools.set(key,{g,m,items:[],cells:[]})
   const pool=pools.get(key)
   for(const item of batch){pool.items.push(item);pool.cells.push(cell)}
  }
  for(const batch of cells(list,marine?49:76)){
   const {near,far}=cheap||tower?levelPair(parent,batch,marine?39:key==='Lava'?132:171):{near:parent}
   obj.traverse(o=>{if(o.isMesh)add(near,o.geometry,override||o.material,batch)})
   if(tower)add(far,...distantTower(key),batch)
   if(cheap)cheap.traverse(o=>{if(o.isMesh)add(far,o.geometry,override||o.material,batch)})
  }
  for(const pool of pools.values()){
   const mesh=copies(parent,pool.g,pool.m,pool.items)
   mesh.userData.cells=pool.cells
  }
 }
 if(!vista){
  const animate=(lotus||polar?gardens:landscape)({world,details,assets,grid,pt,combine,copies,template,white,chrome,grain,time})
  return {surface,world,reef,details,garden:reef,fine:group(world),reflection,mirror,update(t,b,rain){
   sky.position.copy(pt(b.s));updateLevels(sky.position);time.value=t;wet.value=rain;animate(t);return 0
  }}
 }
 const roof=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
 const ribbons=sample(grain,positionWorld.xz.mul(vec2(.002,.012)).sub(time.mul(.0014))).r
 const windowLight=dir.dot(vec3(-.29,.53,-.8).normalize()).max(0).max(dir.dot(vec3(-.61,.5,.61).normalize()).max(0))
 const crest=ribbons.mul(.69).add(wave.mul(.49))
 roof.colorNode=mix(vec3(0,.046,.29),vec3(.002,.76,1),crest.pow(2)).add(windowLight.pow(21).mul(crest).mul(2.7))
 const ceiling=mesh(reef,new T.PlaneGeometry(1600,1600),roof,350,-2.15,40);ceiling.rotation.x=PI/2
 // Partition the original continuous glass along row boundaries so the
 // portals stay visible from shore without submitting the submerged span.
 const submerged=group(scene),portals=group(scene)
 const spans=new Map()
 for(let side of [-1,1]){
  mesh(scene,grid(1,500,(u,v)=>pt(760+v*748,side*9.84,u*.135+.33)),flat(0x28ffff,{side:T.DoubleSide}))
  mesh(scene,grid(1,500,(u,v)=>pt(760+v*748,side*9.88,u*.69+.07)),flat(0x00dfff,{side:T.DoubleSide,opacity:.27,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 }
 for(let s=758;s<1516;s+=15){
  const q=position(s),buried=q.y<-14,key=Math.floor(s/125)+(buried?100:0)
  if(!spans.has(key))spans.set(key,group(buried?submerged:portals))
  for(let [r,w,m] of [[10.64,.31,white],[10.29,.055,cyan]]){
   const o=mesh(spans.get(key),new T.TorusGeometry(r,w,7,42,PI),m,q.x,q.y,q.z);o.rotation.y=-q.h
  }
 }
 for(const span of spans.values())combine(span,true)
 const shell=flat(0x60faff,{transparent:true,opacity:.033,depthWrite:false,side:T.DoubleSide})
 for(let [a,b] of [[0,76],[76,190],[190,304],[304,380]]){
  mesh(a===0||b===380?portals:submerged,grid(40,b-a,(u,v)=>pt(758+(a+v*(b-a))*750/380,10.48*cos(u*PI),10.5*sin(u*PI))),shell).userData.staticBatch=true
 }
 // Photoresponsive layers of cumulus built from lit clusters at different depths.
 const clouds=[]
 const mist=[0,1,2].map(i=>{
  const map=new T.TextureLoader().load('data/cloud'+i+'.png')
  map.colorSpace=T.SRGBColorSpace
  return new T.SpriteMaterial({map,fog:false,depthWrite:false,transparent:true})
 })
 for(let i=0;i<56;i++){
  let a=i*2.4,w=159+rand()*219
  let o=halo(world,mist[i%3],0,0,0,w,w*(.47+rand()*.32));clouds.push({a,o,w,r:520+rand()*213,y:65+rand()*89})
 }
 const terrain=group(world),farHills=[],rotors=[],trunks=[],leaves=[],flowers=[],towers=[[],[],[]],caps=[]
 const grassMap=texture(512,512,c=>{
  c.fillStyle='#70ba0b';c.fillRect(0,0,512,512)
  for(let i=0;i<95000;i++){c.fillStyle=pick(['#98d00b','#70b618','#bedb26','#388612','#a4dc03']);c.fillRect(rand()*512,rand()*512,1.3,rand()*8)}
  for(let i=0;i<435;i++){let x=rand()*512,y=rand()*512;c.fillStyle='white';c.fillRect(x-2,y,5,2);c.fillRect(x,y-2,2,6);c.fillStyle='#ffbc00';c.fillRect(x,y,2,2)}
 })
 grassMap.wrapS=grassMap.wrapT=T.RepeatWrapping;grassMap.repeat.set(5,13)
 const grass=new T.MeshLambertNodeMaterial({side:T.DoubleSide})
 const moss=sample(grain,positionWorld.xz.mul(.00065)).r
 const sunpatch=smoothstep(.27,.66,moss.mul(.78).add(dapples.mul(.22)))
 grass.colorNode=sample(grassMap).rgb.mul(mix(vec3(.29,.49,.58),vec3(1.23,1.28,.63),sunpatch))
 const foliage=texture(256,256,c=>{
  for(let i=0;i<1070;i++){
   let a=rand()*TAU,r=rand()**.66*115,x=128+cos(a)*r,y=128+sin(a)*r
   c.fillStyle='hsl(77,52%,'+(26+rand()*38+(128-y)*.22)+'%)'
   c.beginPath();c.ellipse(x,y,2+rand()*8,1+rand()*4,rand()*PI,0,TAU);c.fill()
  }
 })
 const leaf=flat(0xffffff,{map:foliage,side:T.DoubleSide,alphaTest:.44})
 function tree(a,h,pink){
  trunks.push([a.clone().add(V(0,h*.34,0)),.044*h,.7*h,.044*h])
  for(let i=0;i<22;i++){
   let u=rand()*TAU,r=h*rand()*.409,w=h*(.23+rand()*.322)
   leaves.push([a.clone().add(V(cos(u)*r,h*(.61+rand()*.53)-r*.35,sin(u)*r)),w,w,w,i*2.38,pink?pick([0xff80c6,0xffb2ed,0xff82ac]):pick([0xc4ff53,0x91d232,0x519417,0xadf624])])
  }
 }
 function tower(a,h,scale,kind){
  for(let j=0;j<h;j++)towers[kind].push([a.clone().add(V(0,j*9*scale,0)),scale,scale,scale])
  caps.push([a.clone().add(V(0,h*9*scale,0)),scale,scale,scale])
 }
 const daisy=texture(64,64,c=>{
  c.translate(32,32)
  for(let j=0;j<9;j++){c.rotate(TAU/9);c.fillStyle='white';c.beginPath();c.ellipse(0,16,6,14,0,0,TAU);c.fill()}
  c.fillStyle='#ffaf00';c.beginPath();c.arc(0,0,9,0,TAU);c.fill()
 })
 for(let [start,end,side] of [[-95,204,1],[220,560,1],[609,739,1],[1519,2118,1],[2120,2185,1]]){
  function land(s,d){
   let a=pt(s,side*(10+d))
   let fade=clamp(min(s-start,end-s)/14,0,1)
   a.y+=fade*(.15+(1-Math.exp(-d*.041))*(11+5*cos(s*.051)+2*cos(d*.28+s*.02)))-5*(1-fade)
   return a
  }
  for(let begin=start;begin<end;begin+=108){
   let length=min(end-begin,108)
   mesh(terrain,grid(23,41,(u,v)=>land(begin+length*v,46*u)),grass)
   mesh(terrain,grid(1,36,(u,v)=>{const p=land(begin+length*v,46);p.y-=u*56;return p}),grass)
   mesh(terrain,grid(1,36,(u,v)=>{const p=land(begin+length*v,0);p.y-=u*44;return p}),chrome)
  }
  for(let s=start+13;s<end-13;s+=4+rand()*8){
   let d=(s<165?14:4)+rand()*(s<165?18:28);tree(land(s,d),(s<165?4:5)+rand()*(s<165?5:10),s>1700&&s<2110)
   if(d>13&&rand()<.14&&s>161){
    let a=land(s,d),k=.61+rand()*.55
    stamp(world,assets.getObjectByName('Mast'),a.toArray(),k)
    rotors.push(stamp(world,assets.getObjectByName('Rotor'),a.clone().add(V(0,38*k,1.44*k)).toArray(),k))
   }
  }
  for(let j=0;j<(end-start)*3;j++){
   let s=start+rand()*(end-start),a=land(s,rand()*8+.21),w=rand()*.36+.12
   flowers.push([a.add(V(0,.24,0)),w,w,w,-position(s).h-side*.84])
  }
 }
 for(let [s,d,k] of [[71,21,.55],[91,36,.78],[130,42,.63],[400,39,.9],[1630,22,1.15]]){
  let a=pt(s,d,0)
  stamp(world,assets.getObjectByName('Mast'),a.toArray(),k)
  rotors.push(stamp(world,assets.getObjectByName('Rotor'),a.clone().add(V(0,38*k,1.44*k)).toArray(),k))
 }
 tree(pt(8,17),7,false);tree(pt(29,20),5,false)
 for(let i=0;i<56;i++){
  let a=i*2.4,r=665+rand()*329
  farHills.push([V(207+r*sin(a),-39,44+r*cos(a)),92+rand()*142,49+rand()*63,115+rand()*99,a,pick([0x329368,0x50a53c,0x96cf15])])
 }
 copies(world,new T.SphereGeometry(1,18,12),new T.MeshLambertMaterial({map:grassMap}),farHills,550)
 const rocks=new T.MeshLambertNodeMaterial({side:T.DoubleSide})
 const cliffUV=positionWorld.xz.add(positionWorld.yy.mul(vec2(.41,1.37)))
 const cliffNoise=sample(grain,cliffUV.mul(.0013)).b.mul(.65).add(sample(grain,cliffUV.mul(.018)).g.mul(.52))
 rocks.colorNode=mix(vec3(.041,.065,.062),vec3(.41,.38,.275),cliffNoise.pow(3)).mul(normalWorld.y.mul(.36).add(.81))
 // Terraced islands around the bay
 for(let [cx,cz,size] of [[39,-249,.91],[178,-344,.8],[257,32,1.2],[-159,73,.87],[201,219,.93],[460,-477,.83],[-286,-234,.9]]){
  oval(terrain,rocks,cx,-5,cz,73*size,21,52*size)
  oval(terrain,grass,cx,6,cz,70*size,13,50*size)
  for(let i=0;i<10;i++){
   let a=i*2.4,r=17*Math.sqrt(i)*size,x=cx+r*sin(a),z=cz+r*cos(a)*.76
   tower(V(x,10,z),Math.round(2+rand()*3+5*(1-i/11)),(.63+rand()*.44)*size*(cz===-249?.84:1),i%3)
   if(i%3===0){
    oval(terrain,white,x,29,z,21,1.46,19)
    oval(terrain,grass,x,30,z,20,1.04,18)
    for(let j=0;j<10;j++)tree(V(x+16*sin(j*.628),30,z+15*cos(j*.628)),4+rand()*4,false)
   }
  }
  for(let j=0;j<35;j++)tree(V(cx+61*size*sin(j*.18),11,cz+41*size*cos(j*.18)),5+rand()*7,false)
 }
 // Crystal City spans both banks of the raceway, with a roof garden linking its atriums.
 // Continuous curved glazing around the podiums, with a bright crown
 // and shaded colonnade under the garden overhang.
 const atrium=new T.MeshBasicNodeMaterial()
 const sight=positionWorld.sub(cameraPosition).normalize()
 const reflected=sight.reflect(normalWorld)
 const mullion=uv().x.mul(64).fract().sub(.5).abs()
 const pane=reflected.x.mul(14).add(reflected.z.mul(8)).sin().mul(.34).add(.61)
 const facade=mix(vec3(.001,.063,.178),vec3(.016,.66,.94),pane.mul(uv().y.mul(.76).add(.24)))
 atrium.colorNode=facade.mul(smoothstep(0,.12,uv().y.oneMinus()).mul(.69).add(.31)).add(smoothstep(.449,.487,mullion).mul(.41)).add(reflected.x.mul(4).sin().abs().pow(46).mul(.43))
 const boulevard=group(world),rooftops=[],terraces=[]
 for(let s of [330,373,412,456,512,563,615,665]){
  for(let side of [-1,1]){
   const base=pt(s,side<0?offset(s)-38:44)
   const top=base.y+14
   let radius=side===1?19:17
   const scale=1.03+.13*sin(s)
   const levels=4+Math.round(2*(1+cos(s*.05+side)))
   const style=Math.floor(s/31)%3
   const baseY=side>0?4:-3
   tower(V(base.x,baseY,base.z),levels,scale,style)
   terraces.push({base,radius,top})
   const rotunda=mesh(boulevard,new T.CylinderGeometry(radius,radius-2,top-baseY,64),atrium,base.x,(top+baseY)/2,base.z)
   mesh(boulevard,new T.CylinderGeometry(radius+1,radius,.98,36),white,base.x,top,base.z)
   mesh(boulevard,new T.CylinderGeometry(radius-.33,radius-.4,.36,36),grass,base.x,top+.49,base.z)
   for(let i=0;i<7;i++){
    const a=TAU*i/7
    rooftops.push([V(base.x+(radius-3)*sin(a),top+.54,base.z+(radius-3)*cos(a)),.94,.94,.94,a])
   }
   for(let i=1;i<4;i++){
    const ring=mesh(boulevard,new T.TorusGeometry(radius-1.93+.5*i,.14,5,36),cyan,base.x,baseY+(top-baseY)*.25*i,base.z)
    ring.rotation.x=PI/2
   }
  }
  if([373,512,615].includes(s)){
   let a=pt(s,offset(s)-38,18),b=pt(s,44,18)
   rod(boulevard,white,a,b,3.21)
   rod(boulevard,cyan,a.clone().add(V(0,-1.69,0)),b.clone().add(V(0,-1.69,0)),.39)
   for(let x of [offset(s)-13,14])rod(boulevard,chrome,pt(s,x,-7),pt(s,x,18),1.73)
  }
 }
 combine(boulevard,true)
 template('Palm',rooftops,world)
 towers.forEach((a,i)=>template('Atrium'+i,a,world));template('Terrace',caps,world)
 // Ground shadows baked from the actual grove and building positions.
 // The same world projection works on banked shoulders and grass islands.
 const ambient=texture(2048,2048,c=>{
  c.fillStyle='white';c.fillRect(0,0,2048,2048)
  c.scale(2,2);c.translate(181,417)
  function shade(p,r,strength){
   const g=c.createRadialGradient(p.x,p.z,0,p.x,p.z,r)
   g.addColorStop(0,'rgba(0,0,0,'+strength+')')
   g.addColorStop(.52,'rgba(0,0,0,'+strength*.75+')');g.addColorStop(1,'#00000000')
   c.fillStyle=g;c.fillRect(p.x-r,p.z-r,r*2,r*2)
  }
  for(const [p,,h] of trunks){
   shade(p,h*.52,.63)
   shade(p.clone().add(V(.53*h,0,-.32*h)),h,.65)
  }
  for(const {base,radius} of terraces)shade(base,radius*1.64,.75)
 })
 ambient.flipY=false;ambient.colorSpace=T.NoColorSpace
 const ao=sample(ambient,positionWorld.xz.add(vec2(181,417)).div(1024)).r
 grass.colorNode=grass.colorNode.mul(mix(vec3(.12,.26,.49),vec3(1),ao))
 // Trailing gardens follow each circular parapet. Reuse the leafy clusters.
 const vines=[]
 for(const {base,radius,top} of terraces)for(let i=0;i<88;i++){
  let a=i*TAU/88,r=radius+.44,drop=.52+2.84*(.5+.5*sin(a*8+base.x))**4
  for(let j=0;j<2;j++){
   const w=j?1.28:2.38
   vines.push([V(base.x+sin(a)*r,top+.79-j*drop*.39,base.z+cos(a)*r),w,j?drop*1.29:w,w,a,j?0x85d629:0xceff5e])
  }
 }
 copies(details,new T.PlaneGeometry(),leaf,vines,96)
 copies(world,new T.CylinderGeometry(.58,1,1,7),pbr(0x674526),trunks,185)
 copies(world,new T.PlaneGeometry(),leaf,leaves,145)
 copies(details,new T.PlaneGeometry(),flat(0xffffff,{map:daisy,alphaTest:.44,side:T.DoubleSide}),flowers,125)
 const boats=[],palms=[],outcrop=[],hedge=[]
 for(let [x,z,scale] of [[-49,-87,.82],[-105,-96,1.03],[-146,-68,.61],[-161,-110,.83],[-35,-115,.53],[114,-245,.81],[377,-377,.87],[122,507,1.02],[-117,272,.88]]){
  boats.push(stamp(world,assets.getObjectByName('Catamaran'),[x,-2.33,z],scale,rand()*6))
 }
 for(let [x,z,r,h] of [[-293,-173,69,28],[-330,-133,43,14],[-160,-240,67,16],[-70,-257,59,22],[-42,-210,29,15],[22,-211,47,20],[112,-216,53,24],[152,-249,31,20],[210,110,65,17],[260,228,66,23],[-245,145,61,30],[152,604,137,69],[-151,118,65,16],[-136,43,52,13],[-108,72,20,9],[84,136,46,16],[-174,324,41,21]]){
  for(let i=0;i<34;i++){
   const a=rand()*TAU,f=rand()**.51,px=x+r*f*cos(a),pz=z+r*f*.54*sin(a),y=h*(1-f*.65)+rand()*4,w=r*(.14+rand()*.15)
   outcrop.push([V(px,y*.42-4,pz),w,y*.66+2,w*.74,a])
   hedge.push([V(px,y-3,pz),w*.99,w*.33,w*.71,a,pick([0x308222,0x469708,0x6fab12,0xa9c724])])
   for(let j=0;j<4;j++)hedge.push([V(px+w*(rand()-.5),y-2+w*.178,pz+w*(rand()-.5)),w*.29,w*.27,w*.23,j,pick([0x1a651b,0x428113,0x579403])])
   if(i%4===0)palms.push([V(px,y-2.7,pz),.87,.88,.87,a])
  }
 }
 template('Lava',outcrop,world,rocks)
 const shrubs=new T.MeshLambertNodeMaterial()
 shrubs.colorNode=vec3(cliffNoise.pow(1.6).mul(1.5).add(.28))
 const round=new T.IcosahedronGeometry(1,1),simple=new T.IcosahedronGeometry(1,0)
 for(const batch of cells(hedge,90)){
  const {near,far}=levelPair(world,batch,178)
  copies(near,round,shrubs,batch);copies(far,simple,shrubs,batch)
 }
 template('Palm',palms,details)
 for(let [x,y,z,r] of [[25,34,-236,31],[53,54,-245,16],[18,38,-230,34],[54,24,-229,41],[230,43,28,49],[203,34,219,44]]){
  const o=mesh(world,new T.TorusGeometry(r,.64,7,72),white,x,y,z)
  o.rotation.x=PI/2
  const edge=mesh(world,new T.TorusGeometry(r+.59,.115,4,72),cyan,x,y,z)
  edge.rotation.x=PI/2
 }
 // A high cable viaduct marks the approach to Orchid Park.
 const pylons=group(world)
 for(let s of [1642,1811,1991]){
  for(let side of [-1,1]){
   const x=side>0?12:offset(s)-12
   const a=pt(s,x,-32),top=pt(s,x,27)
   rod(pylons,white,a,top,1.19)
   rod(pylons,cyan,pt(s,x-side*.6,1),pt(s,x-side*.6,26),.17)
   for(let dir of [-1,1])for(let j=1;j<=7;j++){
    let u=s+dir*(j*4+9)
    rod(pylons,white,pt(s,x,17+j*1.26),pt(u,side>0?10.82:offset(u)-10.82,.15),.106)
   }
  }
 }
 combine(pylons,true)
 const bridge=group(world)
 for(let x of [-172,-71]){
  for(let s of [-1,1]){
   rod(bridge,white,V(x+s*8,-5,-165),V(x,47,-165),1.87)
   for(let i=1;i<=13;i++)rod(bridge,white,V(x,47-i*.84,-165),V(x+s*i*3.74,7,-165),.157)
  }
 }
 box(bridge,white,-176,6,-165,337,2.24,9)
 box(bridge,chrome,-176,6,-160.4,337,.66,.23)
 for(let i=-3;i<=4;i++)if(i!==4&&i!==3)box(bridge,white,39+i*49,5.2,-187,1.86,21,2.58)
 box(bridge,white,47,15,-187,440,1.22,4.9)
 box(bridge,cyan,47,15,-184.5,440,.29,.18)
 combine(bridge,true)
 const train=group(world)
 for(let j=0;j<7;j++){
  box(train,white,j*13,17.47,-187,12.86,3.69,3.7)
  box(train,chrome,j*13,17.82,-187,12.89,1.65,3.76)
  for(let k=-2;k<3;k++)box(train,white,j*13+k*2.2,17.82,-187,.18,1.68,3.79)
 }
 oval(train,white,-6.18,17.46,-187,4.98,1.81,1.87)
 oval(train,chrome,-6.54,17.76,-187,4.33,1.34,1.89)
 combine(train)
 const falls=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
 let foam=sample(grain,uv().mul(vec2(.12,.015)).add(vec2(0,time.mul(.013)))).r
 falls.colorNode=mix(vec3(.008,.22,.39),vec3(1.3,1.36,1.6),foam.pow(1.5).add(uv().y.oneMinus().pow(4)).add(uv().y.pow(9).mul(.62)))
 const cliffs=group(world)
 const spray=bloom(0xd9ffff,.63)
 for(let j=0;j<4;j++){
  let x=-8+j*15,h=16+3*sin(j*.88)
  oval(cliffs,rocks,x,0,-199,15,h+3,13);oval(cliffs,grass,x,h+1,-198,15,4,14)
  mesh(cliffs,grid(15,13,(u,v)=>V(x+(u-.5)*13.6,-2+(h+3.3)*v,-181.6-6*v*v+.24*cos(u*17))),falls)
  for(let k=0;k<8;k++)halo(world,spray,x-7+k*2,-1+sin(k*7),-180,13,6+2*cos(k))
  for(let k=0;k<11;k++)oval(cliffs,white,x-6+1.29*k,-2,-181,1.65,.7+rand(),1.69)
 }
 combine(cliffs,true)
 const dolphins=[],rays=[],schools=[],kelp=[],stone=[],fans=[],coral=[],colonies=[[],[],[]]
 for(let i=0;i<3;i++)dolphins.push(stamp(world,assets.getObjectByName('Dolphin'),[-16-i*3,0,-29-i*3],1.42,-1.21))
 const floor=mesh(reef,new T.PlaneGeometry(1150,1180),pbr(0x137888),402,-30,61);floor.rotation.x=-PI/2
 for(let s=796;s<1484;s+=5.1)for(let side of [-1,1]){
  for(let layer=0;layer<3;layer++){
   let d=14.2+4*layer+rand()*1.9
   let q=pt(s,side*d,-1.24+layer*2.68+rand()*1.5)
   stone.push([q.clone().add(V(0,-2.48,0)),3+layer*.84,3.17,4.24,s,pick([0x053b46,0x064459,0x0c625c])])
   for(let j=0;j<3;j++){
    let p=q.clone().add(V(rand()*2-1,rand()*1.36,j*1.63))
    const w=.76+rand()*1.21
    const n=(j+layer+Math.floor(s))%3
    colonies[n].push([p,w,w,w,rand()*TAU,pick([0xff7731,0xff8cae,0xffdf56,0xff4261,0xd389ff,0xffd58b,0xa6f066,0x5fe6ef])])
   }
  }
  for(let j=0;j<2;j++){
   let d=16+rand()*16,a=pt(s,side*d,-4+rand()*3+.38*(d-18))
   stone.push([a,4.1,3.2,4.2,s,pick([0x06647e,0x085267,0x054062])])
   let col=pick([0xff4389,0xff7d2a,0xffcc56,0x8044ff,0x00ff9a,0xea57ec])
   kelp.push([a,2,1+rand()*1.64,2,rand()*6])
   for(let k=0;k<2;k++){
    let p=a.clone().add(V(rand()*4-2,2+rand()*1.2,rand()*3-2)),w=1.2+rand()*1.47
    fans.push([p,w,w,w,rand()*PI,col])
    coral.push([p,w*.86,w*.41,w*.86,rand(),col])
   }
  }
 }
 const marine=new T.MeshLambertNodeMaterial({side:T.DoubleSide})
 const shellUV=positionWorld.xz.add(positionWorld.yy.mul(vec2(.31,.83)))
 const pores=sample(grain,shellUV.mul(.042)).g
 const pool=sample(grain,shellUV.mul(.004).add(time.mul(.00038))).r.sub(sample(grain,shellUV.mul(.0052)).b).abs().oneMinus().pow(9)
 marine.colorNode=vec3(pores.mul(.71).add(.59).mul(pool.mul(2.1).add(1.02)))
 marine.emissiveNode=pool.mul(vec3(.11,.16,.21))

 const garden=group(reef)
 const shaft=texture(128,512,c=>{
  for(let i=0;i<128;i++){
   let g=c.createLinearGradient(0,0,0,512),a=sin(i/128*PI)**2*(.10+rand()*.34)*(.61+.39*cos(i*.27))
   g.addColorStop(0,'rgba(162,254,255,'+a+')');g.addColorStop(1,'#11cefe00')
   c.fillStyle=g;c.fillRect(i,0,1,512)
  }
 })
 const rayMat=flat(0xffffff,{map:shaft,fog:false,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 const beams=group(reef)
 for(let s=865;s<1410;s+=6){
  const p=pt(s,rand()*51-25,9)
  let o=face(beams,rayMat,...p.toArray(),4+rand()*9,32,-position(s).h)
  o.rotation.order='YXZ';o.rotation.z=.29+rand()*.19
 }
 combine(beams)

 template('Lava',stone,garden,marine)
 template('Fan',fans,garden,marine)
 colonies.forEach((set,i)=>template(['PlateCoral','Thicket','Sponge'][i],set,garden,marine))
 template('Kelp',kelp,garden,new T.MeshLambertMaterial({color:0x08ce76,side:T.DoubleSide}))
 copies(reef,new T.IcosahedronGeometry(1,1),new T.MeshLambertMaterial(),[...cells(coral,74)].flat())
 for(let s=827;s<1450;s+=76){
  let p=group(reef)
  for(let key of ['Ray','FinL','FinR'])stamp(p,assets.getObjectByName(key),[0,0,0],1.95)
  rays.push({s,p})
  for(let side of [-1,1]){
   let q=group(reef);q.userData.moving=true
   template('Fish',Array.from({length:27},()=>[V(rand()*3,rand()*5,rand()*12),.66,.66,.66,0]),q)
   schools.push({s,q,side})
  }
 }
 // Solar canopies follow each route's banking and sweep upward along the track.
 for(const [s,branch,tint] of [[245,false,0x00aeff],[463,false,0x0bc7ff],[463,true,0x83e812],[693,false,0x00d9ff],[1678,false,0x61e109],[1678,true,0x8fdc17],[1882,false,0xff78ce],[1882,true,0xff78ce],[2154,false,0x5cdcfb]]){
  const canopy=group(world),trim=flat(tint)
  const pane=flat(tint,{side:T.DoubleSide,transparent:true,opacity:.24,depthWrite:false})
  function arch(u,v,r=11.1){
   const a=PI*u,d=s+v*19+4*sin(a)*cos(a)+sin(a)*2.7
   return pt(d,(branch?offset(d):0)+cos(a)*r,sin(a)*(r-3+v*3)+.04)
  }
  for(const side of [0,1]){
   for(let j=0;j<3;j++){
    let start=j*.325
    const at=(u,v)=>arch(side?1-u*.392:u*.392,start+v*.32)
    mesh(canopy,grid(20,4,at),pane)
    const pipe=(fn,r,m)=>mesh(canopy,new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:17},(_,i)=>fn(i/16))),22,r,6),m)
    pipe(u=>at(u,0),.235,white)
    pipe(u=>at(u,.053),.108,trim)
    pipe(v=>at(1,v),.13,white)
    if(j===2)pipe(u=>at(u,1),.21,white)
   }
  }
  combine(canopy,true)
 }
 // Elevated aqueduct between the roads feeds the hanging gardens.
 for(const s of [528,1795,1934]){
  const grotto=group(world)
  for(let j=0;j<3;j++){
   let u=s+j*11
   const c=pt(u,-21.5,0),top=c.y+11+2*sin(j*1.6)
   oval(grotto,rocks,c.x,top-19,c.z,8,19,8)
   oval(grotto,grass,c.x,top,c.z,8.6,2.35,8.6)
   for(const sign of [-1,1]){
    mesh(grotto,grid(10,16,(a,v)=>{
     let p=pt(u+(a-.5)*9,-21.5+sign*(7.33+1.52*(1-v)**2))
     p.y=-3+(top+3.6)*v
     return p
    }),falls)
   }
  }
  combine(grotto,true)
 }
 const airship=group(world)
 const fin=pbr(0x9dea22,.21,.14),envelope=pbr(0xf1ffff,.22,.19),azure=pbr(0x008eef,.19,.34)
 mesh(airship,new T.SphereGeometry(1,52,26),envelope).scale.set(27,8.6,8.6)
 oval(airship,azure,0,-2.6,0,25.8,6.43,8.04)
 oval(airship,chrome,.4,-8.2,0,6.7,2.52,2.15)
 for(let i=0;i<4;i++){
  const a=i*PI/2
  oval(airship,i%2?fin:azure,-21,5*sin(a),5*cos(a),7.6,1,5.65).rotation.x=-a
 }
 for(let x of [-17,-15,17]){
  const band=mesh(airship,new T.TorusGeometry(8.6*Math.sqrt(1-(x/27)**2),.23,6,40),x===-15?lime:cyan,x,0,0)
  band.rotation.y=PI/2
 }
 const wordmark=flat(0xffffff,{transparent:true,map:texture(768,180,c=>{
  c.fillStyle='#0075ca';c.font='italic 1000 104px Arial';c.textAlign='center';c.fillText('AERO RUSH',384,127)
 })})
 for(const k of [-1,1])face(airship,wordmark,0,1.6,k*8.67,29,6.8,k===1?0:PI)
 combine(airship)
 const blooms=[]
 for(let s=868;s<1420;s+=43){
  const jelly=group(reef),side=blooms.length%2?1:-1
  const pigment=blooms.length%3===0?0xff70dc:0x76ffff
  const skin=flat(pigment,{transparent:true,opacity:.59,depthWrite:false,side:T.DoubleSide})
  mesh(jelly,new T.SphereGeometry(1,20,9,0,TAU,0,1.74),skin).scale.set(2.2,1.93,2.2)
  oval(jelly,white,0,.55,0,.83,.74,.83)
  for(let i=0;i<10;i++){
   const a=i*TAU/10
   const thread=Array.from({length:9},(_,j)=>V(cos(a)*1.52+.49*sin(j+i),-j*(.57+.16*sin(i)),sin(a)*1.52+.37*cos(j)))
   mesh(jelly,new T.TubeGeometry(new T.CatmullRomCurve3(thread),16,.055,4),skin)
  }
  combine(jelly)
  blooms.push({s,side,jelly})
 }
 // Geometric detail is removed from the low-resolution road reflection at long range.
 const fine=group(world)
 const updateCoast=coast(fine)
 const prepareSchools=fleet(reef,schools.map(({q})=>({car:q})))
 return {surface,world,reef,details,garden,fine,prepareSchools,water:{sea,ceiling},resetLevels(){for(const pair of levels)pair.near.visible=true},reflection,mirror,glints:updateCoast,update(t,b,rain){
  const d=depth(b.s),p=pt(b.s)
  sky.scale.setScalar(d>.87?.16:1)
  time.value=t;wet.value=rain;deep.value=d
  sky.position.copy(p)
  sea.visible=d<.08;reef.visible=d>.06;ceiling.visible=d>.22;world.visible=d<.72
  submerged.visible=reef.visible
  if(reef.visible)beams.position.set(1.43*sin(t*.38),.42*sin(t*.92),.84*sin(t*.63))
  garden.visible=reef.visible
  updateLevels(p)
  for(const entry of levels)if(entry.near.parent===garden&&entry.far.visible)
   entry.far.visible=entry.bounds.distanceToPoint(p)<104
  for(let {a,o,r,y} of clouds)o.position.set(238+r*sin(a+t*.0018),y,36+r*cos(a+t*.0018))
  boats.forEach((o,i)=>{o.position.y=-2.34+.13*sin(i+t*1.08);o.rotation.z=.085*sin(t*.82+i)})
  airship.position.set(-47+63*sin(t*.038),40+2*cos(.22*t),-194)
  airship.rotation.y=.24+.2*sin(t*.053)
  if(reef.visible)for(const {s,side,jelly} of blooms){
   jelly.visible=abs(delta(s,b.s))<143
   if(!jelly.visible)continue
   jelly.position.copy(pt(s+4*sin(t*.3+s),side*(13.5+sin(t*.4+s)),10+sin(t*.9+s)*2.8))
   jelly.scale.y=1+.14*sin(t*1.8+s);jelly.rotation.z=.18*sin(t+s)
  }
  train.position.x=191-(t*25+134)%436
  rotors.forEach((o,i)=>o.rotation.z=t*.64+i)
  dolphins.forEach((o,i)=>{let a=t*1.27+i*.66;o.position.y=-2.3+4.23*cos(a);o.position.x=-17-3*i+5*sin(a);o.rotation.x=-a})
  if(reef.visible)rays.forEach(({s,p},i)=>{
   p.position.copy(pt(s+6*sin(t*.18+i),1.31*sin(i+t*.31),12.38+.31*sin(t)))
   p.rotation.y=-position(s).h+PI+.54*cos(t*.37+i)
   p.children[1].rotation.z=sin(t*1.35+i)*.37;p.children[2].rotation.z=-p.children[1].rotation.z
  })
  if(reef.visible)schools.forEach(({s,q,side},i)=>{q.position.copy(pt(s-24+18*cos(t*.24+i),side*14,8+2*sin(t+i)));q.rotation.y=-position(s).h})
  return d
 }}
}
