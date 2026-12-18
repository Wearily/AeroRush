import {records,clock,bestCard,comparison} from './records.js'
import {worldPicker,routeThumb} from './previews.js'
import {invitation,preconnect} from './peer.js'
import {duel,grid,linkEvents} from './duel.js'
import {fleet} from './fleet.js'
import {visibility} from './visibility.js'
import {difficulties} from './rivals.js'
import {career,levels,starRow,tour} from './career.js'
import {soundtrack} from './audio.js'
import {raceway} from './raceway.js'
import {world,worlds,vista as island,dusk,polar} from './worlds.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {powers,useItem,updateItems,pickupField,targetsFor} from './drops.js'
import {orbs,vehicleEffects} from './orbs.js'
import {beginFinish,rollOut,filmFinish} from './finish.js'
import {drawChart} from './atlas.js'
import * as T from 'three/webgpu'
import {vec2,screenUV,positionLocal,uniform,reflect,normalWorld,positionWorld,cameraPosition,vec3,mix,smoothstep,texture as lookup} from 'three/tsl'
import {woven} from './art.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {V,rand,pick,flat,pbr,texture,mesh,group,oval,rod,box,face,halo,bloom,stamp,glowMap} from './art.js'
import {sin,cos,PI,TAU,L,offset,pathHeading,lane,forks,abs,min,max,hypot,depth,mod,delta,position,roadAngles,clamp,atan2,curvature,step,init,cars,events,resetRace,advanceRace,drive,pulseDrag,collision,wrap,ease} from './motion.js'
import {scape} from './scape.js'
const $=id=>document.getElementById(id)
const arrival=new URL(location.href),invite=invitation(arrival.hash)
let handoff
try{
 const saved=JSON.parse(sessionStorage.aeroHandoff||'null')
 if(invite&&saved?.key===invite.key)handoff=saved
}catch{}
const hosting=handoff?.seat===0
sessionStorage.removeItem('aeroHandoff')
const connection=invite&&linkEvents[invite.event]&&worlds[invite.course]===world
 ?preconnect(invite.key,text=>{$('status').textContent=text},undefined,hosting):undefined
$('status').textContent='Loading '+world.name+'…'
document.title='Aero Rush — '+world.name
const scene=new T.Scene(),cam=new T.PerspectiveCamera(54,1,.085,1700)
const renderer=new T.WebGPURenderer({forceWebGL:sessionStorage.aeroGL==='1',canvas:$('display'),antialias:true,powerPreference:'high-performance'})
async function model(name){
 const url='data/'+name+'.glb',loader=new GLTFLoader()
 if(typeof DecompressionStream!=='undefined'){
  try{
   const res=await fetch(url+'.gz')
   if(!res.ok)throw new Error(res.statusText)
   // Some CDNs already decode .gz responses. Inspect the magic bytes
   // to support both transparent decoding and plain static file servers.
   const bytes=new Uint8Array(await res.arrayBuffer())
   const data=bytes[0]===31&&bytes[1]===139
    ?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    :bytes.buffer
   return (await loader.parseAsync(data,'data/')).scene
  }catch(error){console.warn('Loading uncompressed '+name,error)}
 }
 return (await loader.loadAsync(url)).scene
}
const [,cloudArt,motors,vista,trafficData,distant]=await Promise.all([
 renderer.init(),
 Promise.all([0,1,2].map(async i=>{
  const img=new Image();img.src='data/cloud'+i+'.png';await img.decode();return img
 })),
 ...['motors','vista','traffic',...(island?['distance']:[])].map(model)
])
if(renderer.backend.isWebGPUBackend)renderer.onDeviceLost=()=>{
 sessionStorage.aeroGL='1'
 if(invite&&!location.hash&&$('menu').classList.contains('duel')){
  const url=new URL(location.href)
  url.hash='#r'+invite.course+invite.event+invite.key
  history.replaceState(null,'',url)
 }
 location.reload()
}
console.log('Aero Rush',renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2')
const hemi=new T.HemisphereLight(0xfafcff,0x5b595b,1.69),sun=new T.DirectionalLight(0xfff8e5,2.26)
sun.position.set(-41,60,37);scene.add(hemi,sun)
scene.fog=new T.FogExp2(0xc5f1ff,.0029)
const env=texture(1024,512,c=>{
 const g=c.createLinearGradient(0,0,0,512)
 for(let [k,col] of dusk?[[0,'#110941'],[.32,'#702799'],[.42,'#ff7bb5'],[.473,'#ffcc96'],[.49,'#4f347b'],[.52,'#2d244d'],[.64,'#d364a7'],[1,'#151c51']]:[[0,'#003e91'],[.23,'#007eff'],[.43,'#79caff'],[.469,'#fffffe'],[.49,'#012837'],[.505,'#c6ecff'],[.522,'#003049'],[.545,'#f9efcb'],[.587,'#102239'],[.705,'#7f8b9b'],[1,'#131e2c']])g.addColorStop(k,col)
 c.fillStyle=g;c.fillRect(0,0,1024,512)
 for(let j=0;j<80;j++){
  let x=rand()*1024,y=179+rand()*65
  c.fillStyle=j%3?'#ffffffee':'#052448';c.fillRect(x,y+28,2+rand()*19,250-y)
 }
 if(!dusk)for(let i=0;i<28;i++)c.drawImage(cloudArt[i%3],(i*177)%1112-90,104+61*sin(i*7.46),235,121)
 for(let i=0;i<1240;i++){
  let x=(i*92.117)%1024,r=1.4+4*sin(i*26.92)**2
  let y=245-(.5+.45*sin(x*.043))*(44+21*sin(i*1.81))
  if(dusk){
   c.fillStyle=i%3?'#332351':'#634183';c.fillRect(x,y,r*3,253-y)
   c.fillStyle=i%2?'#ff95ca':'#78fbff';c.fillRect(x,y,r*3,2)
   continue
  }
  c.fillStyle=['#0a2134','#2d4611','#578e2a','#a9ca34','#0b3430'][i%5];c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
 }
})
env.mapping=T.EquirectangularReflectionMapping
scene.environment=env;scene.environmentIntensity=dusk?.42:.76
const ray=reflect(positionWorld.sub(cameraPosition).normalize(),normalWorld)
const tex=woven(),coord=ray.xz.div(ray.y.abs().add(.41)).mul(.014)
const clouds=smoothstep(.43,.77,lookup(tex,coord).r.mul(.7).add(lookup(tex,coord.mul(3.2)).g.mul(.3)))
const glints=lookup(env,vec2(ray.z.atan(ray.x).div(TAU).add(.5),ray.y.asin().div(PI).add(.5))).rgb
const towerGlass=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
towerGlass.name='glass'
const bands=positionWorld.y.div(3).fract()
towerGlass.colorNode=mix(vec3(.001,.039,.145),vec3(.006,.63,.98),ray.y.abs().mul(1.51).add(clouds.mul(.27)).min(1)).add(glints.pow(3).mul(.42)).add(ray.z.add(.43).abs().mul(14).oneMinus().max(0).pow(2).mul(.9)).add(bands.lessThan(.042).select(.34,0)).add(ray.x.mul(38).sin().abs().pow(74).mul(.15))
for(let data of [motors,vista,trafficData,...(island?[distant]:[])])data.traverse(o=>{
 if(!o.isMesh)return
 let name=o.material.name
 if((data===vista||data===distant)&&name==='glass')o.material=towerGlass
 if(['ice','brake','amber'].includes(name))o.material=flat(o.material.color)
 if(name==='lime'){
  const fern=new T.MeshLambertNodeMaterial()
  const streak=lookup(tex,positionWorld.xz.mul(.014)).r
  fern.colorNode=mix(vec3(.016,.156,.006),vec3(.44,.86,.026),streak.mul(.5).add(normalWorld.y.mul(.28)).add(.22))
  fern.emissiveNode=vec3(.024,.057,.003)
  o.material=fern
 }
 if(name==='alloy')o.material=pbr(0xf5fbff,.91,.095)
 if(name==='trim')o.material=pbr(0x0b1118,.52,.28)
 if(name==='lens'||name==='red')o.material=new T.MeshPhysicalMaterial({color:name==='lens'?0x9a0219:0xe20212,emissive:0x95000a,roughness:.15,clearcoat:1,metalness:.35})
 if(name==='teal')o.material=new T.MeshPhysicalMaterial({color:0x00d0e6,roughness:.16,metalness:.38,clearcoat:1})
 o.material.side=T.DoubleSide
})
// Blender exports a primitive per material. Batch rigid parts with
// matching surface properties and preserve their linear colors per vertex.
function batchTrim(root){
 for(const assembly of root.children){
  const sets=new Map()
  for(const part of assembly.children){
   if(!part.isMesh)continue
   const m=part.material
   if(m.isNodeMaterial||m.name==='lacquer'||m.name==='glass')continue
   const key=[m.type,m.metalness,m.roughness,m.emissive?.getHex(),m.clearcoat,m.side].join('/')
   if(!sets.has(key))sets.set(key,[])
   sets.get(key).push(part)
  }
  for(const parts of sets.values()){
   if(parts.length<2)continue
   const shapes=parts.map(part=>{
    part.updateMatrix()
    const g=part.geometry.clone().applyMatrix4(part.matrix)
    const c=part.material.color,colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)c.toArray(colors,i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    return g
   })
   const m=parts[0].material.clone()
   m.vertexColors=true;m.color.set(0xffffff)
   mesh(assembly,mergeGeometries(shapes),m)
   assembly.remove(...parts)
  }
 }
}
batchTrim(motors);batchTrim(trafficData)
const city=scape(scene,vista,island?distant:null),updateOrbs=orbs(scene),updateRaceway=raceway(scene)
let shadows=flat(0x00112a,{transparent:true,map:texture(256,256,c=>{
 c.filter='blur(10px)';c.fillStyle='#ffffffed';c.fillRect(28,21,200,214)
}),depthWrite:false})
const plate=flat(0xffffff,{map:texture(512,144,c=>{let g=c.createLinearGradient(0,0,0,144);g.addColorStop(0,'#a8b3be');g.addColorStop(.49,'#ffffff');g.addColorStop(1,'#c0cddd');c.fillStyle=g;c.fillRect(0,0,512,144);for(let x of [22,490])for(let y of [17,127]){c.fillStyle='#334156';c.beginPath();c.arc(x,y,6,0,TAU);c.fill()}c.fillStyle='#09304d';c.font='italic 1000 120px Arial';c.textAlign='center';c.fillText('AERO',256,118)})})
let storage
try{storage=localStorage}catch{}
const progress=career(storage),times=records(storage)
const palette=()=>paints.concat(progress.paints())
const paints=[0xf4faff,0xb7d1e9,0x0065f6,0xff2a38,0x9aff00,0xc592fd]
const dive=uniform(0),waterClock=uniform(0)
const glass=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
const sunspot=ray.dot((dusk?vec3(.068,.103,-.9924):vec3(-.53,.735,.44)).normalize()).max(0)
const envSky=dusk?mix(vec3(.48,.132,.12),vec3(.047,.017,.1),smoothstep(0,.7,ray.y.abs())).add(sunspot.pow(104).mul(.36)):mix(vec3(.003,.026,.097),vec3(.007,.065,.171),ray.y.abs()).add(clouds.pow(4).mul(.44)).add(sunspot.pow(108).mul(.53)).add(sunspot.pow(950).mul(4))
const shimmer=lookup(tex,coord.mul(2.2).add(positionWorld.xz.mul(.001))).g.sub(lookup(tex,coord.mul(2.37)).r).abs().oneMinus().pow(12)
const lightStrip=ray.y.sub(.045).abs().mul(5).oneMinus().max(0).pow(3)
glass.colorNode=mix(envSky.mul(.46).add(glints.pow(2).mul(.44)),vec3(.001,.055,.128).add(shimmer.mul(vec3(.014,.34,.67)).add(glints.mul(.12))),dive).add(lightStrip.mul(.19))

// One shared draw geometry per traffic wheel, including the tyre and split spokes.
function trafficWheel(){
 const parts=[]
 function add(g,hex){
  const rgb=new T.Color(hex),attr=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)
  for(let i=0;i<attr.count;i++)attr.setXYZ(i,rgb.r,rgb.g,rgb.b)
  g.setAttribute('color',attr);parts.push(g)
 }
 add(new T.CylinderGeometry(.354,.354,.28,24).rotateZ(PI/2),0x111822)
 add(new T.CylinderGeometry(.229,.229,.014,20).rotateZ(PI/2).translate(.142,0,0),0x374454)
 add(new T.TorusGeometry(.263,.015,5,24).rotateY(PI/2).translate(.149,0,0),0xcbdbea)
 add(new T.CylinderGeometry(.066,.066,.03,12).rotateZ(PI/2).translate(.159,0,0),0x94b5cf)
 for(let i=0;i<5;i++)for(let j of [-1,1]){
  add(new T.BoxGeometry(.018,.243,.027).rotateX(.21*j).translate(.155,.143,.027*j).rotateX(i*TAU/5),0xd8eaf4)
 }
 return mergeGeometries(parts)
}
const rim=trafficWheel(),tyreMaterial=new T.MeshLambertMaterial({vertexColors:true})
function trafficPose(model,a){
 align(model.car,a)
 model.effects(t,a,!mode)
 for(const wheel of model.wheels){
  wheel.rotation.set(-a.spin,wheel.position.z<0?-a.angle:0,0,'YXZ')
  wheel.position.y=.355+a.lift
 }
 model.shell.rotation.set(a.pitch,0,a.roll)
 model.shell.position.y=a.travel+a.lift
 for(const light of model.stops)light.material.opacity=a.braking?.94:.31
 for(const strip of model.streaks){
  const effect=a.pulsed?'wave':a.active
  strip.material.color.set(effect?powers[effect].color:a.nitro?0x009cff:0xff230b)
  strip.material.opacity=effect||a.nitro?.99:a.braking?.81:.19
 }
}
  const stain=texture(128,256,c=>{
   for(let j=0;j<1800;j++){
    let x=64+(Math.random()+Math.random()-1)*64,y=Math.random()*256
    c.fillStyle='rgba(255,255,255,'+(.23*(1-y/256)*(1-abs(x-64)/64))+')'
    c.fillRect(x,y,1+Math.random()*6,Math.random()*14)
   }
  })
const effectsFor=vehicleEffects()
function makeCar(id,color,full=false){
 let car=group(scene),shell=stamp(car,(full?motors:trafficData).getObjectByName((id?'Pelago':'Cirrus')+(full?'':'Lite')),[0,0,0])
 let paint=new T.MeshPhysicalNodeMaterial({color,metalness:.56,roughness:.143,clearcoat:1,clearcoatRoughness:.052,side:T.DoubleSide})
 if(full){
  const flake=lookup(tex,positionLocal.xy.mul(.32)).r.pow(6)
  const edge=normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs().oneMinus().pow(3)
  const reflected=glints.pow(2).mul(edge.mul(.46).add(.26)).mul(dive.oneMinus())
  const ripples=positionWorld.xz.add(positionWorld.yy.mul(vec2(.87,1.3))).add(waterClock.mul(vec2(.076,-.124)))
  const caustic=lookup(tex,ripples.mul(.006)).g.sub(lookup(tex,ripples.mul(.009)).b).abs().oneMinus().pow(16)
  const gleam=lightStrip.mul(.22).add(clouds.pow(4).mul(.21)).mul(dive.oneMinus())
  paint.emissiveNode=reflected.add(gleam).add(sunspot.pow(54).mul(1.35)).add(flake.mul(.089)).add(caustic.mul(dive).mul(vec3(.44,.81,1.1)))
 }
 shell.traverse(o=>{if(o.isMesh){
  if(o.material.name==='lacquer')o.material=paint
  if(o.material.name==='glass')o.material=glass
 }})
 face(shell,plate,0,.417,(id?2.285:2.188)+.124,.486,.163)
 let wheels=[]
 for(let s of [-1,1])for(let z of [-1,1]){
  let p=[s*(id?.929:.896),.355,z*cars[id].axle]
  if(full)wheels.push(stamp(car,motors.getObjectByName(s<0?'Left':'Right'),p))
  else{const wheel=mesh(car,rim,tyreMaterial,...p);wheel.scale.x=s;wheels.push(wheel)}
 }
 const shade=face(car,shadows,.09,.034,.088,3.37,6.16);shade.rotation.x=-PI/2
 const streaks=[]
 for(let side of [-1,1]){
  const m=flat(0xff230b,{transparent:true,map:stain,depthWrite:false,blending:T.AdditiveBlending})
  let o=face(car,m,.652*side,.033,3.04,.83,1.62)
  o.rotation.x=-PI/2;streaks.push(o)
 }
 // Reuse the Blender road-distance mesh for the low-resolution reflection.
 const proxy=full?stamp(car,trafficData.getObjectByName(id?'PelagoLite':'CirrusLite'),[0,0,0]):null
 if(proxy){
  proxy.visible=false
  proxy.traverse(o=>{if(o.isMesh){
   if(o.material.name==='lacquer')o.material=paint
   if(o.material.name==='glass')o.material=glass
  }})
 }
 const stops=[]
 for(let s of [-1,1])stops.push(halo(shell,bloom(0xff1706,.55),s*.67,.727,(id?2.285:2.188)+.169,.84,.494))
 return {car,shell,wheels,paint,stops,streaks,id,proxy,effects:effectsFor(car)}
}
function align(o,b){
 let p=position(b.s,lane(b));p.h=b===body?b.bearing:pathHeading(b.s,b.branch)+b.h
 if(b===bay)p.y=1
 o.position.set(p.x,p.y+.011,p.z)
 const ground=roadAngles(b.s,lane(b),p.h)
 p.pitch=ground.pitch;p.bank=ground.roll
 o.rotation.set(b===bay?0:p.pitch,-p.h,b===bay?0:p.bank,'YXZ')
 return p
}
const vehicles=[makeCar(0,paints[0],true),makeCar(1,paints[2],true)]
let player=vehicles[0],body=init(),chase=body.bearing
const gates=group(scene),gateMat=flat(0xb5ff26),banner=flat(0xffffff,{map:texture(768,128,c=>{
 let g=c.createLinearGradient(0,0,0,128);g.addColorStop(0,'#baffff');g.addColorStop(.5,'#018bc4');g.addColorStop(1,'#044684')
 c.fillStyle=g;c.fillRect(0,0,768,128);c.fillStyle='white';c.font='italic 900 70px Arial';c.textAlign='center';c.fillText('CHECKPOINT',384,88)
})})
for(let s of [-1,1])rod(gates,gateMat,V(s*11,0,0),V(s*8,7.55,0),.284)
const flag=face(gates,banner,0,6.71,0,16.6,2.01)
const finish=flat(0xffffff,{map:texture(768,128,c=>{
 c.fillStyle='#08375e';c.fillRect(0,0,768,128);c.fillStyle='white'
 for(let i=0;i<24;i++)for(let j=0;j<4;j++)if((i+j)%2&&(i<6||i>=18))c.fillRect(i*32,j*32,32,32)
 c.font='italic 900 78px Arial';c.textAlign='center';c.fillText('FINISH',384,90)
})})
const ai=[2,4,3,5,1].map((col,i)=>makeCar(i%2,paints[col]))
const trafficModels=ai.slice(),onlineDrivers=new Map()
const pacers=[36,54].map((s,i)=>({...init(i,s,i?3.6:-3.6),v:0,model:makeCar(i,paints[2+i*2])}))
let race=null,mode='',keys={},wide=false,started=false,t=0,toastEnd=0,skyMode=0,wet=.27,orbit=0
const input={gas:0,brake:0,turn:0,hand:false,boost:false}
let padButtons=0,padAvailable=!!navigator.getGamepads
function controls(){
 let pad
 // Embedded previews can disable access to gamepads entirely.
 if(padAvailable)try{pad=navigator.getGamepads().find(p=>p?.mapping==='standard')}catch{padAvailable=false}
 const trigger=i=>clamp(((pad?.buttons[i]?.value||0)-.035)/.965,0,1)
 const stick=pad?.axes[0]||0
 const button=i=>pad?.buttons[i]?.pressed
 const buttons=(button(2)?1:0)|(button(9)?2:0)|(button(3)?4:0)
 const pressed=buttons&~padButtons;padButtons=buttons
 if(pressed&2)action(mode==='finish'?'free':mode?'go':'pause')
 if(!mode&&(pressed&1))action('power')
 if(!mode&&(pressed&4))recover()
 input.gas=keys.KeyW||keys.ArrowUp?1:trigger(7)
 input.brake=keys.KeyS||keys.ArrowDown?1:trigger(6)
 input.turn=Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft))||Math.sign(stick)*clamp((abs(stick)-.1)/.9,0,1)**1.4
 input.hand=!!(keys.Space||button(1));input.boost=!!(keys.ShiftLeft||keys.ShiftRight||button(0))
}
let freeTime=0
const radio=soundtrack(),freePickups=pickupField(()=>freeTime)
function chime(used){radio.cue(used?[440,550,660]:[660,825,990],.066)}
function tick(dt){
 if(race?.count>0){
  if(race.net&&!race.at)return
  const before=Math.ceil(race.count)
  race.count=race.net?min(3,(race.at-performance.now())/1000):race.count-dt
  if(Math.ceil(race.count)!==before)radio.cue(race.count<=0?[880,1320]:[440])
  return
 }
 let c=input
 if(c.gas||c.brake)started=true
 drive(body,c,wet,dt)
 if(!race)freeTime+=dt
 body.pickups=race?.pickups??freePickups
 if(updateItems(body,race?null:pacers,dt))chime(false)
 if(race){
  if(race.net?online.advance(body,dt,wet):advanceRace(race,body,dt,wet)){beginFinish(race,body)
   if(race.level!=null){
    const prior=progress.best(race.level)?.time
    race.award=progress.record(race.level,race.result)
    race.personal=comparison(race.result.elapsed,prior,race.award.saved)
   }else race.personal=times.finish(world,race.eventIndex,race.difficulty,race.net,race.result.elapsed)
   openMenu('finish');return}
 }else for(let a of pacers){
  if(started){
   const target=ease(a.v,clamp(body.v+2,29,52),1.5,dt)
   a.v=a.pulsed?min(target,a.v+12*dt)-pulseDrag(a)*dt:target
   a.s+=a.v*dt;a.spin+=a.v*dt/.354
  }
  collision(body,a)
 }
 let desired=body.bearing-body.slip*.68
 chase+=wrap(desired-chase)*(1-Math.exp(-dt*(body.slide?6:12)))
}
const bay={s:0,x:-56,h:0}
const podium=group(scene)
const pavilion=group(scene)

const porcelain=pbr(0xf8ffff,.23,.17)
for(let i=0;i<10;i++){
 let a=TAU*i/10,x=10.62*sin(a),z=10.62*cos(a)
 mesh(pavilion,new T.CylinderGeometry(1.08,.74,1.66,20),porcelain,x,-.45,z)
 stamp(pavilion,vista.getObjectByName('Areca'),[x,.24,z],.82,a)
 if(i%2===0)mesh(pavilion,new T.CylinderGeometry(.42,.172,5.4,16),porcelain,x,2.41,z)
}
for(let [r,h,y,m] of [[11.52,.31,4.96,porcelain],[11.58,.048,4.82,flat(0x59faff)],[10,.64,-.36,porcelain]]){
 const o=mesh(pavilion,new T.TorusGeometry(r,h,10,96),m,0,y,0);o.rotation.x=PI/2
}
mesh(pavilion,new T.CylinderGeometry(10.54,10.28,.34,80),porcelain,0,-.22,0)
const tile=new T.MeshBasicNodeMaterial()
const pos=positionWorld.xz.mul(.56).fract()
const join=pos.x.min(pos.y).lessThan(.008).select(.09,0)
tile.colorNode=mix(vec3(.74,.85,.93),lookup(city.reflection.texture,vec2(screenUV.x,screenUV.y.oneMinus())).rgb,.44).sub(join)

podium.position.set(position(bay.s,bay.x).x,1,position(bay.s,bay.x).z)
pavilion.position.copy(podium.position)
mesh(podium,new T.CylinderGeometry(7.4,7.9,4,96),tile,0,-2,0)
for(let r of [3.7,4.08,5.7])mesh(podium,new T.RingGeometry(r,r+.09,96),flat(0x00cfea),0,.009,0).rotation.x=-PI/2
function modelSync(){
 pavilion.visible=podium.visible=mode==='garage'
 for(let m of vehicles)m.car.visible=m===player
 const {car,shell,wheels,stops}=player
 let p=align(car,podium.visible?bay:body)
 player.effects(t,body,!mode)
 const lift=podium.visible?0:body.lift
 shell.position.y=podium.visible?0:lift+body.travel
 shell.rotation.set(podium.visible?0:body.pitch+(body.bodyPitch??p.pitch)-p.pitch,0,podium.visible?0:body.roll+(body.bodyBank??p.bank)-p.bank)
 for(let w of wheels)w.position.y=.355+lift
 for(let w of wheels)w.rotation.set(-body.spin,w.position.z<0&&!podium.visible?-body.angle:0,0,'YXZ')
 for(let o of stops)o.material.opacity=body.braking?1:.51
 for(let o of player.streaks)o.material.opacity=podium.visible?0:(body.braking?.99:.38)*(1+wet*.4)
 for(let [i,a] of trafficModels.entries()){
  const driver=race?.net?race.ai[onlineDrivers.get(a)]:race?.ai[i]
  a.car.visible=!!driver&&!podium.visible&&abs(delta(driver.s,body.s))<250
  if(a.car.visible)trafficPose(a,driver)
 }
 for(let a of pacers){
  let o=a.model.car
  o.visible=!race&&!podium.visible&&abs(delta(a.s,body.s))<216
  if(o.visible)trafficPose(a.model,a)
 }
 gates.visible=!!race&&!race.finished&&!podium.visible&&race.e.start+race.e.length-body.s<237
 if(gates.visible){
  flag.material=finish
  align(gates,{s:race.e.start+race.e.length,x:0,h:0})
 }
 return p
}
let resolution=1,avg=.016,frames=0
function resize(){
 let scale=min(devicePixelRatio,1.4,1700/innerWidth)*resolution
 renderer.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale),false)
 city.reflection.setSize(Math.round(innerWidth*scale*.48),Math.round(innerHeight*scale*.48))
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 $('film').width=innerWidth;$('film').height=innerHeight
}
resize();onresize=resize
// Both passes observe the same transforms. Only visibility and camera
// change between draws, so update the hierarchy once after posing the proxy.
scene.matrixWorldAutoUpdate=false
const prepareFleet=fleet(scene,ai)
const prepareViews=visibility(scene,[city.surface,city.details,city.fine,city.garden],city.water)
const normal=V(),contact=V(),mirrorTarget=V()
const reefFog=new T.Color(0x007eaf),reefSun=new T.Color(0xcdfaff)
function updatePose(o){
 if(!o.userData.fixedWorld)o.updateWorldMatrix(false,false)
}
function render(dt){
 let p=modelSync(),garage=mode==='garage',under=city.update(t,garage?bay:body,wet)
 updateOrbs(t,body,player.car,!mode)
 updateRaceway(t,body,garage)
 dive.value=under;waterClock.value=t
 scene.fog.color.set(polar?0x4563b5:dusk?0xfba5be:0xa1e2fa).lerp(reefFog,under)
 scene.fog.density=.00108+under*.0089+wet*.0014
 sun.color.set(polar?0x9ddcff:dusk?0xffb28a:0xfff8e5).lerp(reefSun,under)
 sun.intensity=polar?1.26:dusk?1.45:2.68-wet*.63;hemi.intensity=polar?.96:dusk?1.16:1.47-wet*.16
 if(garage&&drag===null&&t>hold)orbit+=dt*.192
 const rear=!mode&&keys.KeyQ
 let h=garage?p.h+.69+orbit:rear?body.bearing+PI:chase
 let dist=(garage?7.24:wide?8.61:5.71)+max(0,1.6-cam.aspect)*3.6
 let pitch=garage?0:(body.cameraPitch??p.pitch)*(rear?-.88:.88)
 let height=garage?1.38:wide?3.48:2.02
 cam.position.set(p.x-sin(h)*dist,p.y+height-dist*Math.tan(pitch)+(garage?0:body.lift*.42+body.shock*.031*sin(t*47)),p.z+cos(h)*dist)
 cam.fov=ease(cam.fov,garage?43:54+abs(body.v)*.071+(body.nitro||body.pad||body.active==='rush'?7:0),6,dt)
 cam.rotation.set(pitch-(garage?(cam.aspect<.95?.265:.082):wide?.224:.113),-h+(garage&&cam.aspect>.95?.196:0),garage?0:(rear?-1:1)*(body.roll*.17+(body.cameraBank??p.bank)*.21),'YXZ')
 if(mode==='finish')filmFinish(cam,body,p,race,menu.getBoundingClientRect())
 else if(cam.view?.enabled)cam.clearViewOffset()
 // Beyond three optical depths the exp² fog transmits less than
 // 0.013% of the scene. Keep a generous margin for both cameras.
 cam.far=under>.87?3.25/scene.fog.density:1700
 cam.updateProjectionMatrix()
 city.glints?.(t,garage?bay:body,cam)
 const {surface,mirror,reflection}=city
 // Reflect across the local pavement, independent of body heave and camera lag.
 normal.set(0,1,0).applyQuaternion(player.car.quaternion)
 contact.set(p.x,p.y,p.z)
 mirror.copy(cam)
 mirror.position.sub(contact).reflect(normal).add(contact)
 mirror.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(normal).negate()
 mirrorTarget.set(0,0,-1).applyQuaternion(cam.quaternion).reflect(normal).add(mirror.position)
 mirror.lookAt(mirrorTarget)
 if(mirror.view?.enabled){mirror.view.offsetY*=-1;mirror.updateProjectionMatrix()}
 const clipped=prepareViews(cam,mirror,reflection,garage)
 const {proxy,shell}=player
 if(!garage){
  proxy.position.copy(shell.position);proxy.quaternion.copy(shell.quaternion)
  proxy.visible=true
 }
 // Pose everything needed by either camera before hiding the main-only groups.
 scene.traverseVisible(updatePose)
 prepareFleet(cam,mirror)
 if(city.reef.visible)city.prepareSchools?.(cam,mirror,city.water)
 pavilion.visible=podium.visible=false;surface.visible=false
 city.fine.visible=city.details.visible=city.garden.visible=false
 if(!garage)shell.visible=false
 if(clipped)renderer.setScissorTest(true)
 renderer.setRenderTarget(reflection);renderer.render(scene,mirror)
 if(clipped)renderer.setScissorTest(false)
 proxy.visible=false;shell.visible=true
 city.fine.visible=city.details.visible=city.garden.visible=true
 pavilion.visible=podium.visible=garage;surface.visible=true;renderer.setRenderTarget(null);renderer.render(scene,cam)
}
const places=world.stops?world.stops.map(([name,u])=>[name,u*L]):[['Aqua Vista',0],['Reef Passage',955],['Crystal City',276],['Bliss Valley',1580],['Orchid Park',1910]]
function zone(){let s=mod(body.s);if(!island)return places.findLast(([,start])=>s>=start)[0];return places[s>757&&s<1515?1:s>=1515&&s<1740?3:s>=1740&&s<2140?4:s>202&&s<=757?2:0][0]}
const menu=$('menu'),button=(a,text,c='',pressed)=>'<button class="'+c+'" data-act="'+a+'"'+(pressed==null?'':' aria-pressed="'+pressed+'"')+'>'+text+'</button>'

let chapter=0
let drag=null,hold=0,selection=world,difficulty=Number(sessionStorage.aeroPace??2)
let soloWeather
function assignModels(roster){
  onlineDrivers.clear()
  // Guests can all choose the same model. Reuse the solo fleet and only
  // allocate additional shells when the selected grid requires them.
  race.ai.forEach((driver,i)=>{
   let model=trafficModels.find(m=>m.id===driver.id&&!onlineDrivers.has(m))
   if(!model){
    model=makeCar(driver.id,paints[0])
    model.car.traverse(o=>o.layers.enable(1))
    trafficModels.push(model)
   }
   onlineDrivers.set(model,i)
   model.paint.color.setHex(roster[driver.seat].color)
  })
}
let pendingPreview,previewId=0,priming=false
const online=duel({
 previewBest:(w,i)=>times.best(w,i,difficulty,true),connect:connection,picked:()=>chime(false),button,show:()=>openMenu('duel'),car:()=>player,pace:()=>difficulty,
 paints:palette,
 moveRoom({course,event,key},host,profile){
  mode='moving'
  const url=new URL(location.href)
  url.searchParams.set('world',worlds[course].id)
  url.hash='r'+course+event+key
  sessionStorage.aeroHandoff=JSON.stringify({key,...profile})
  sessionStorage.aeroGarage=JSON.stringify([player.id,...vehicles.map(v=>v.paint.color.getHex())])
  $('status').textContent='Moving lobby to '+worlds[course].name+'…'
  $('loader').hidden=false
  location.replace(url.href)
 },
 customize(id,color){
  player=vehicles[id];body.id=id
  if(color!=null)player.paint.color.setHex(color)
  sessionStorage.aeroGarage=JSON.stringify([id,...vehicles.map(v=>v.paint.color.getHex())])
 },
 // Warm the track and rival materials behind the lobby instead of drawing
 // free drive first and compiling the start grid during the countdown.
 preview(index,seat,roster){
  const ticket=++previewId
  const draw=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(ticket!==previewId||mode!=='duel'||!$('token'))return
   const oldRace=race,oldBody=body,oldChase=chase
   const e=linkEvents[index],drivers=grid(roster,e,difficulty)
   race={e,net:true,ai:drivers.filter(a=>a.seat!==seat)}
   assignModels(roster)
   body=drivers[seat];chase=body.bearing
   try{atmosphere(0);render(0)}
   finally{
    race=oldRace;body=oldBody;chase=oldChase
    onlineDrivers.clear()
    ai.forEach((a,i)=>a.paint.color.setHex(paints[[2,4,3,5,1][i]]))
   }
  }))
  if(priming)pendingPreview=draw
  else draw()
 },
 begin(next,local,roster){
  if(!race?.net)soloWeather=skyMode
  race=next
  player=vehicles[local.id]
  player.paint.color.setHex(roster[local.seat].color)
  assignModels(roster)
  t=0;skyMode=0;wet=.27;started=true;cam.fov=54
  body=local;chase=body.bearing
  openMenu('')
 },
 result(){openMenu('finish')},
 exit(){
  if(race?.net){
   ai.forEach((a,i)=>a.paint.color.setHex(paints[[2,4,3,5,1][i]]))
   onlineDrivers.clear();skyMode=soloWeather;race=null;reset(0)
  }
  openMenu('events')
 }
})
function travel(index,level,hash=""){
 radio.travel()
 const url=new URL(location.href);url.hash=hash
 url.searchParams.set('world',selection.id)
 if(level!=null)url.searchParams.set('level',level)
 else url.searchParams.delete('level')
 if(index>=0)url.searchParams.set('race',index)
 else url.searchParams.delete('race')
 sessionStorage.aeroGarage=JSON.stringify([player.id,...vehicles.map(v=>v.paint.color.getHex())])
 $('status').textContent='Loading '+selection.name+'…';$('loader').hidden=false
 location.assign(url.href)
}
function openMenu(name){
 if(!name&&race?.finished)name='finish'
 if(name==='events'&&mode!=='events')selection=world
 if(name==='career'&&mode!=='career')chapter=min(4,Math.floor(progress.next()/3))
 menu.classList.toggle('duel',name==='duel'||name==='finish'&&!!online.choosing)
 menu.classList.toggle('picking',!!online.choosing)
 menu.classList.toggle('career',name==='career')
 menu.classList.toggle('courses',name==='events')
 menu.classList.toggle('results',name==='finish'&&!online.choosing)
 menu.classList.toggle('showroom',name==='garage')
 menu.classList.toggle('atlas',name==='map')
 mode=name;menu.hidden=!mode;$('hud').hidden=!!mode;keys={};radio.menu(name)
 let html='<small>Aero Rush　/　'+(online.choosing?online.choosing.name:name==='events'?selection.name:name==='finish'?world.name:zone())+'</small>'
 if(!name)return
 if(name==='duel')html='<small>Aero Rush　/　'+(online.choosing||world).name+'</small>'+online.panel()
 else if(name==='duelPause')html+='<h1>Aqua Link</h1><p>The race is still running.</p>'+button('go','Resume','primary')+button('duel-back','Leave race')
 else if(name==='finish'&&race.net)html+=online.results(clock,bestCard(race.personal,race.e.name+' · '+difficulties[race.difficulty]))
 else if(name==='career')html+=tour(progress,chapter,clock)+button('events','Quick race')+button('go','Back')
 else if(name==='radio')html+=radio.panel()
 else if(name==='pause'){
  html+='<h1>Paused</h1><p>WASD or arrows to drive. Turn and hold Space to drift. Release and countersteer to catch the slide. Shift boosts. N skips a song. R returns to the road. C changes the camera. M opens the map. Follow a rival to charge boost in their slipstream. Press E or tap to use a mystery pickup.</p>'+button('go','Resume　›','primary')+button('radio','♫　Aero Radio　›')+button('weather','Weather <span>'+['Auto','Sunny','Showers'][skyMode]+'</span>')+button('recover','Recover car')+button('map','World map')+button('events','Choose race')
  if(race)html+=button('free','End race')
 }else if(name==='map'){
  html+='<div class="chart"><canvas width="1024" height="1024" id="big"></canvas><div><h1>'+world.name+'</h1><p>'+(L/1000).toFixed(2)+' km　 ·　 5 districts</p><div class="legend">Circuit　'+(island?'<b>Reef</b>　':'')+'<em>Boost</em>　<span style="color:#ecbaff">● Power-ups</span></div>'
  if(!race)html+='<small>Travel to</small>'+places.map(([n],i)=>button('travel'+i,n+' <span>›</span>')).join('')
  else html+='<p>'+race.e.name+'<br>'+Math.ceil(race.e.start+race.e.length-body.s)+' m to finish</p>'
  html+=button('events','All courses')+button('go','Back to track','primary')+'</div></div>'
 }else if(name==='garage'){
  let id=player.id,c=cars[id]
  html+='<h1>'+c.name+' '+c.spec+'</h1><p>'+c.kg+' kg　 ·　 '+(c.axle*2).toFixed(2)+' m wheelbase<br>Drag to rotate the car</p>'+button('swap','Switch to '+cars[1-id].name+'　›')+'<div class="colors">'+palette().map((col,i)=>'<button aria-label="Paint '+i+'" data-act="paint'+i+'" style="background:radial-gradient(circle at 34% 16%,white,transparent 39%),linear-gradient(transparent,#001b4433),#'+col.toString(16).padStart(6,'0')+';'+(player.paint.color.getHex()===col?'outline:3px solid #b2ff00':'')+'"></button>').join('')+'</div>'+button('go','Drive　›','primary')
 }else if(name==='events'){
  html+=button('career','★　Career <span>'+progress.total()+' / 45　›</span>','tourLink')+'<h1>Choose a course</h1>'+worldPicker(worlds,selection)+'<p>'+selection.tag+'</p>'
  html+=button('duel','Aqua Link <span>Invite friends　›</span>','tourLink')
  html+=button('pace','Rivals <span>'+difficulties[difficulty]+'　↻</span>')
  html+=selection.races.map(([name,start,length],i)=>{
   const best=times.best(selection,i,difficulty)
   const label=name+(best==null?'':'<em>Best　'+clock(best)+'</em>')
   return button('start'+i,routeThumb(selection,start,length)+'<b>'+label+'</b><span>'+(length>=1?length+(length===1?' lap':' laps'):'Sprint')+'</span>',i===0?'courseEvent primary':'courseEvent')
  }).join('')
  html+=button('explore','Free drive <span>›</span>')+button('go','Back')
 }else if(name==='finish'){
  html+='<h1>'+['','Victory!','Second','Third','Fourth','Fifth','Sixth'][race.result.rank]+'</h1><p>'+race.e.name+'　 ·　 '+clock(race.result.elapsed)+'</p>'
  html+=bestCard(race.personal,difficulties[race.difficulty])
  if(race.award){
   const {stars,earned,saved}=race.award,i=race.level,more=i+1<levels.length
   html+='<div class="prize">'+starRow(stars)+'<div>Level '+(i+1)+'　·　'+progress.total()+' / 45 ★</div>'+
    (!saved?'Progress could not be saved':earned?'Paint unlocked · '+earned.name:more?'Next · '+levels[i+1].name:'Tour complete!')+'</div>'
   if(more)html+=button('level'+(i+1),'Next level　›','primary')
   html+=button('level'+i,'Retry level')+button('career','Career')
  }else html+=button('start'+events.indexOf(race.e),'Race again','primary')+button('events','Other courses')
  html+=button('free','Free drive')
 }
 const editing=name==='duel'&&document.activeElement?.id==='driverName'?document.activeElement:null
 const focus=online.choosing&&document.activeElement?.dataset.act
 menu.innerHTML=html
 if(focus)menu.querySelector('[data-act="'+focus+'"]')?.focus({preventScroll:true})
 const nickname=$('driverName')
 if(nickname){
  nickname.oninput=()=>online.rename(nickname.value)
  nickname.onkeydown=e=>{if(e.key==='Enter')nickname.blur()}
  if(editing){
   nickname.value=editing.value;nickname.focus({preventScroll:true})
   nickname.setSelectionRange(editing.selectionStart,editing.selectionEnd)
  }
 }
 if(name==='radio')radio.bind()
 if(name==='map')drawMap($('big'),true)
}
function reset(i,s=places[i][1]){
 body=init(player.id,s);chase=position(s).h
}
function recover(){
 let old=body
 reset(0,body.s)
 body.item=old.item;body.active=old.active;body.remaining=old.remaining;body.lastDrop=old.lastDrop;body.pickups=old.pickups
 body.disrupted=old.disrupted;body.disruption=old.disruption
 body.pulsed=old.pulsed;body.immunity=old.immunity;body.shieldFlash=old.shieldFlash
 body.branch=old.branch;body.bearing=chase=pathHeading(body.s,body.branch);body.boost=old.boost
}
function startEvent(index,level){
 cam.fov=54
 const pace=level==null?difficulty:levels[level].pace
 race=resetRace(events[index],pace)
 race.difficulty=pace;race.eventIndex=index
 race.level=level
 reset(0,race.e.start);started=true;openMenu('')
}
function action(a){
 if(a.startsWith('duel-'))return online.action(a)
 if(mode==='duel')return
 if(a==='duel')return online.open(null,null,selection)
 if(race?.net){
  if(a==='audio'||a==='next')return radio.action(a)
  if(a==='free')return online.action('duel-back')
  if(mode==='finish')return
  if(a==='pause'||a==='map'||a==='garage'||a==='events')return openMenu('duelPause')
  if(a==='go')return openMenu('')
  if(a!=='power')return
 }
 if(a==='career')return openMenu('career')
 if(a.startsWith('chapter')){chapter=+a.slice(7);return openMenu('career')}
 if(a.startsWith('level')){
  const i=+a.slice(5)
  if(!progress.available(i))return openMenu('career')
  const {course,event}=levels[i]
  if(course!==world){selection=course;return travel(event,i)}
  return startEvent(event,i)
 }
 if(a==='power'){
  if(!mode&&!(race?.count>0)&&useItem(body,race?race.ai:pacers,race?.net?online.attack:null)){
   chime(true)
  }
  return
 }
 if(a==='pace'){difficulty=(difficulty+1)%difficulties.length;sessionStorage.aeroPace=difficulty;return openMenu('events')}
 if(radio.action(a))return
 if(a==='radio')return openMenu('radio')
 if(a==='weather'){skyMode=(skyMode+1)%3;return openMenu('pause')}
 if(a==='garage')orbit=0
 if(a==='swap'){player=vehicles[1-player.id];body.id=player.id;return openMenu('garage')}
 if(a.startsWith('paint')){player.paint.color.set(palette()[+a.slice(5)]);return openMenu('garage')}
 if(a.startsWith('select')){selection=worlds[+a.slice(6)];return openMenu('events')}
 if(a==='explore'){
  if(selection!==world)return travel(-1)
  race=null;reset(0);openMenu('');return
 }
 if(a.startsWith('start')&&mode==='events'&&selection!==world)return travel(+a.slice(5))
 if(a.startsWith('start'))return startEvent(+a.slice(5))
 if(a.startsWith('travel'))reset(+a.slice(6))
 if(a==='free'){
  if(race?.finished){chase=body.bearing;body.steer=body.angle=body.yaw=body.lat=body.impact=body.dive=body.lean=0}
  race=null;body.draft=body.tow=0
 }
 if(a==='recover')recover()
 if(['map','garage','events','pause'].includes(a))openMenu(a)
 else openMenu('')
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('[data-act="audio"]'))radio.unlock()})
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-act]')
 // Touch browsers can grant audio activation on click after pointerdown.
 if(a?.dataset.act!=='audio')radio.unlock()
 if(a)action(a.dataset.act)
})
onkeydown=e=>{
 if(!e.repeat&&e.code!=='Tab')radio.unlock()
 if(mode==='duel'){
  if(e.code==='Escape')action('duel-back')
  return
 }
 if(e.code==='KeyN'&&!e.repeat)return action('next')
 if(e.code==='Escape'&&mode==='radio')return action('pause')
 if(mode==='radio'&&e.target.matches?.('input,button'))return
 if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault()
 if(!e.repeat){
  if(e.code==='Escape'||e.code==='KeyP')return action(mode==='finish'?'free':mode?'go':'pause')
  if(e.code==='KeyM'&&mode!=='finish')return action(mode?'go':'map')
  if(e.code==='KeyE')return action('power')
  if(e.code==='KeyC')wide=!wide
  if(e.code==='KeyR'&&!mode)recover()
 }
 keys[e.code]=true
}
onkeyup=e=>keys[e.code]=false
onblur=()=>{keys={};if(!mode&&started)action('pause')}
for(let o of document.querySelectorAll('[data-key]')){
 o.onpointerdown=e=>{o.setPointerCapture(e.pointerId);keys[o.dataset.key]=true}
 o.onlostpointercapture=()=>keys[o.dataset.key]=false
}
$('display').onpointerdown=e=>{if(mode==='garage'){drag=e.clientX;$('display').setPointerCapture(e.pointerId)}}
$('display').onpointermove=e=>{if(drag!==null){orbit+=(e.clientX-drag)*.012;drag=e.clientX;hold=t+4}}
$('display').onlostpointercapture=()=>drag=null
// The countdown and stationary free drive often produce identical charts.
// Compare the actual chart inputs so even an opponent moving alone redraws it.
const chartState=[]
function drawMap(canvas,big=false){
 const others=race?race.ai:pacers
 if(!big){
  let changed=false,index=0
  function track(value){
   if(chartState[index]!==value){changed=true;chartState[index]=value}
   index++
  }
  track(canvas);track(canvas.width);track(canvas.height);track(race?.e)
  track(body.s);track(lane(body));track(body.bearing);track(body.v);track(body.pickups)
  if(body.pickups){
   const at=body.pickups.clock()
   track(body.pickups.pending)
   for(const until of body.pickups.until)track(until>at)
  }
  track(others.length)
  for(const a of others){track(a.s);track(lane(a))}
  if(!changed)return
 }
 drawChart(canvas,big,body,race,others,places)
}
const dial=document.createElement('canvas')
dial.width=dial.height=460
{
 const c=dial.getContext('2d')
 c.translate(230,230);c.fillStyle='white';c.textAlign='center'
 for(let j=0;j<=60;j++){
  let a=PI*(.776+.024*j),r=j%5?201:183
  c.beginPath();c.moveTo(r*cos(a),r*sin(a));c.lineTo(213*cos(a),213*sin(a));c.strokeStyle=j%5?'#afffff':'#c3ff19';c.lineWidth=j%5?2:6;c.stroke()
  if(j%10===0){c.font='italic bold 26px Arial';c.fillText(j*5,155*cos(a),155*sin(a)+8)}
 }
}
let lastSpeed,lastGear,lastBoost,lastCharging
function drawGauge(){
 const v=Math.round(abs(body.v)*3.6),gear=body.v<0?'R':'G'+body.gear
 const charging=body.driftCharging
 const badge=$('driftTurbo'),full=body.boost===1&&body.driftAge===0
 const visible=body.driftAge<.95&&!body.nitro&&(body.driftGain>0||full)
 hide(badge,!visible)
 if(visible){
  const pct=Math.round(body.driftGain*100)
  label(badge.firstElementChild,full?'TURBO FULL':'DRIFT TURBO')
  label(badge.lastElementChild,body.driftGain>0?(pct?'+'+pct+'%':'<1%'):'')
  badge.classList.toggle('charging',charging)
 }
 if(v===lastSpeed&&gear===lastGear&&body.boost===lastBoost&&charging===lastCharging)return
 lastCharging=charging
 lastSpeed=v;lastGear=gear;lastBoost=body.boost
 const c=$('gauge').getContext('2d')
 c.setTransform(1,0,0,1,230,230);c.clearRect(-230,-230,460,460);c.fillStyle='#fff';c.textAlign='center'
 c.drawImage(dial,-230,-230)
 c.save();c.rotate(PI*(.776+.0048*min(300,v)));c.beginPath();c.moveTo(-7,-9);c.lineTo(193,0);c.lineTo(-7,9);c.fillStyle='#c5ff04';c.shadowColor='#bcff04';c.shadowBlur=16;c.fill();c.restore()
 c.beginPath();c.arc(0,0,10,0,TAU);c.fill()
 c.font='italic 1000 98px Arial';c.fillText(v,0,107);c.font='italic bold 31px Arial';c.fillText('km/h',0,146)
 c.fillStyle='#bbff4a';c.fillText(gear,0,-55)
 c.lineWidth=13
 const start=.308*PI,end=start+body.boost*.384*PI
 c.beginPath();c.arc(0,0,196,start,.692*PI);c.strokeStyle='#003960';c.stroke()
 c.beginPath();c.arc(0,0,196,start,end)
 if(charging){
  c.save();c.lineCap='round';c.shadowColor='#aaff00';c.shadowBlur=24
  c.lineWidth=23;c.strokeStyle='#aaff18';c.stroke()
  c.lineWidth=8;c.strokeStyle='#f5ffca';c.stroke()
  c.beginPath();c.arc(196*cos(end),196*sin(end),14,0,TAU);c.fillStyle='white';c.fill()
  c.restore()
 }else{c.strokeStyle='#76ffff';c.stroke()}
}
function label(node,value){
 if(node.textContent!==String(value))node.textContent=value
}
function hide(node,value){
 if(node.hidden!==value)node.hidden=value
}
function hud(){
 hide($('hint'),started);label($('ward'),zone())
 drawMap($('mini'));drawGauge()
 const slot=$('power'),kind=body.active||body.item,place=$('place')
 hide(slot,!kind)
 if(kind){
  const data=powers[kind]
  if(slot.dataset.kind!==kind){
   slot.dataset.kind=kind;slot.style.setProperty('--glow',data.color)
   slot.firstElementChild.textContent=data.name
  }
  let hint=data.hint
  if(body.item&&(kind==='prism'||kind==='wake')){
   const targets=targetsFor(kind,body,race?race.ai:pacers)
   if(!targets.length)hint=kind==='prism'?'No rival ahead':'No pursuer in range'
   else if(targets.every(a=>a.active==='shield'))hint='Shielded'
   else hint=kind==='prism'?'Lock · '+Math.ceil(delta(targets[0].s,body.s))+' m ahead':'Break draft · '+targets.length+' behind'
  }
  label(slot.lastElementChild,body.shieldFlash?'Blocked!':body.active?body.remaining.toFixed(1)+' s':'E / Tap · '+hint)
 }
 hide(place,!race);hide($('stats'),!race)
 if(race&&place.dataset.rank!==String(race.rank)){
  place.dataset.rank=race.rank;place.firstElementChild.textContent=race.rank
  place.lastElementChild.textContent=['','st','nd','rd','th','th','th'][race.rank]
 }
 // Indicators are based on the rival's position in the driver's frame,
 // including when a car is catching up from outside the chase camera.
 let left=0,right=0
 if(race&&race.count<=0){
  const p=position(body.s,lane(body)),cs=cos(body.bearing),sn=sin(body.bearing)
  for(const a of race.ai){
   if(a.finished||abs(delta(a.s,body.s))>19)continue
   const q=position(a.s,lane(a)),dx=q.x-p.x,dz=q.z-p.z
   const side=dx*cs+dz*sn,back=dz*cs-dx*sn
   if(back< -1.5||back>14||abs(side)>10||abs(side)<1.15)continue
   const danger=back<5&&abs(side)<4.5?2:1
   if(side<0)left=max(left,danger);else right=max(right,danger)
  }
 }
 for(const [id,value] of [['leftCar',left],['rightCar',right]]){
  const arrow=$(id);hide(arrow,!value)
  arrow.classList.toggle('close',value===2)
 }
 const draft=$('draft')
 hide(draft,!race||body.draft<.14)
 if(!draft.hidden)draft.style.setProperty('--charge',Math.round(body.draft*100)+'%')
 let notice=radio.nowPlaying()
 if(Math.abs(body.h)>1.77&&body.v>2)notice='Wrong way　·　R to recover'
 else if(body.disrupted)notice=(body.disrupted==='prism'?'Nitro locked':'Draft broken')+' · '+body.disruption.toFixed(1)+' s'
 else if(body.pulsed>0)notice='Reef Pulse  ·  '+body.pulsed.toFixed(1)+' s'
 else if(body.pad>0)notice='Aero boost'
 else if(forks.some(([a])=>a-mod(body.s)>0&&a-mod(body.s)<94)&&body.v>0)notice='↖  Boost lane'
 if(race&&!race.finished){
  let remain=race.e.start+race.e.length-body.s
  label($('stats'),(race.level!=null?'L'+(race.level+1)+'　':'')+(race.e.laps>1?'LAP '+race.lap+' / '+race.e.laps:Math.ceil(remain)+' m')+'　'+clock(race.elapsed)+(race.net?'　'+online.ping+' ms':''))
  if(race.count>0)notice=Math.ceil(race.count)
  else if(race.elapsed<1)notice='Go!'
  else if(remain<160)notice='Finish　'+Math.ceil(remain)+' m'
 }
 hide($('notice'),!notice);label($('notice'),notice)
}
// Project the visible remote models after the camera has been updated.
// The label layout uses CSS pixels so dynamic render scale never blurs text.
const tagPoint=V(),tags=[]
function driverTags(){
 const c=$('film').getContext('2d'),w=innerWidth,h=innerHeight
 c.save();c.font='italic bold 13px Arial';c.textAlign='center';c.textBaseline='middle'
 tags.length=0
 for(let i=0;i<trafficModels.length;i++){
  const model=trafficModels[i]
  if(!model.car.visible)continue
  const a=race.ai[onlineDrivers.get(model)]
  if(!a||a.bot)continue
  tagPoint.copy(model.car.position);tagPoint.y+=2.25+a.lift
  tagPoint.applyMatrix4(cam.matrixWorldInverse)
  const distance=-tagPoint.z
  if(distance<1||distance>95)continue
  tagPoint.applyMatrix4(cam.projectionMatrix)
  if(abs(tagPoint.x)>1||abs(tagPoint.y)>1)continue
  const text=online.nameFor(a.seat)
  const r=min(80,Math.ceil(c.measureText(text).width/2)+13)
  const x=clamp(Math.round((tagPoint.x+1)*w/2),r+2,w-r-2)
  let y=Math.round((1-tagPoint.y)*h/2)-12
  while(tags.some(q=>abs(q.x-x)<q.r+r+3&&abs(q.y-y)<26))y-=26
  // Keep distant labels from stacking into the lap counter on narrow screens.
  if(w<=1040&&Math.abs(x-w/2)<r+100&&y<h*.18+43&&y>h*.14-14)y=h*.14-16
  if(y<13||tags.some(q=>abs(q.x-x)<q.r+r+3&&abs(q.y-y)<26))continue
  tags.push({x,y,r})
  c.globalAlpha=clamp((95-distance)/30,0,1)
  const fill=c.createLinearGradient(0,y-11,0,y+11)
  fill.addColorStop(0,a.pulsed?'#efc4ff':'#69e4ff');fill.addColorStop(.48,a.pulsed?'#9447ee':'#087eb4')
  fill.addColorStop(.52,a.pulsed?'#4e169d':'#004877');fill.addColorStop(1,a.pulsed?'#bc55fc':'#009bc4')
  const effect=a.shieldFlash||a.pulsed||a.disrupted||a.active
  c.fillStyle=fill;c.strokeStyle=effect?(a.pulsed?'#edcfff':powers[a.disrupted||a.active]?.color||'#deffff'):'#deffff';c.lineWidth=effect?2.3:1.4
  c.beginPath();c.roundRect(x-r,y-11,2*r,22,11);c.fill();c.stroke()
  c.fillStyle='white';c.fillText(text,x,y+1,2*r-14)
 }
 c.restore()
}
function atmosphere(dt){
 let target=skyMode===1?.09:skyMode===2?1:.09+.91*clamp((.04-cos((t-12)*TAU/146))*2.5,0,1)
 wet=ease(wet,target,1.7,dt)
 let c=$('film').getContext('2d'),w=innerWidth,h=innerHeight
 c.clearRect(0,0,w,h)
 if(mode==='garage')return
 let sea=depth(body.s)
 if(sea>.08){
  c.save();c.globalCompositeOperation='screen'
  for(let i=0;i<16;i++){
   let x=w*(.15+.76*(.5+.5*sin(i*3.17+.17*t))),r=w*(.01+.023*(1+cos(i*4.46)))
   let g=c.createLinearGradient(x,0,x,h*.53)
   g.addColorStop(0,'rgba(138,255,255,'+(.085*sea)+')');g.addColorStop(1,'#52cdff00')
   c.fillStyle=g;c.beginPath();c.moveTo(x,0);c.lineTo(x+r,0);c.lineTo(x+r*2.2-w*.18,h*.53);c.lineTo(x-w*.18,h*.53);c.fill()
  }
  c.restore()
 }
 let rain=max(0,wet-.3)*(1-sea)
 if(rain>0){
  c.fillStyle='rgba(31,94,174,'+rain*.23+')';c.fillRect(0,0,w,h)
  c.strokeStyle='rgba(230,253,255,'+rain*.53+')';c.beginPath()
  for(let i=0;i<750;i++){
   let y=((i*.617+t*(1.2+.21*(i%6)))%1)*h,x=(.5+.5*sin(47.31*i+t*.55))*w
   c.moveTo(x,y);c.lineTo(x-2+(x/w-.5)*body.v*.5,y+8+i%15)
  }
  c.stroke()
 }
 for(let i=0;i<10+sea*8;i++){
  let x=(i%2?.88:.12)*w+sin(i*56.1+t*.34)*w*.116,y=h*(1.1-((i*.381+t*(.021+i%3*.008))%1)*1.2),r=h*(.009+.006*(i%6))
  let g=c.createRadialGradient(x,y,0,x,y,r)
  for(let [k,v] of [[0,'#befcff00'],[.63,'#60dfee23'],[.84,'#ffffb666'],[.93,'#90ecf8a3'],[1,'#ffffffdd']])g.addColorStop(k,v)
  c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
  c.fillStyle='#fffffff0';c.beginPath();c.ellipse(x-r*.42,y-r*.57,r*.31,r*.125,-.55,0,TAU);c.fill()
 }
 if(body.slide){
  for(let j=0;j<23;j++){
   const f=(j*.618+t*1.8)%1,r=h*(.025+f*.081),y=h*(.852-.09*f+.032*sin(j)),x=w*.5+(j%2?1:-1)*h*(.175+.165*f)-body.slip*f*h*.34
   const g=c.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,'rgba(219,246,255,'+(.41*(1-f))+')');g.addColorStop(1,'#aadcff00')
   c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
 }
 if(body.nitro||body.pad||body.active==='rush'){
  c.strokeStyle='#c1ffff90';c.beginPath()
  for(let j=0;j<100;j++){
   let a=j*2.4,d=.43+((t*2+j*.637)%1)*.3,x=w*sin(a),y=h*cos(a)
   c.moveTo(w*.5+x*d,h*.46+y*d);c.lineTo(w*.5+x*(d+.1),h*.46+y*(d+.1))
  }
  c.stroke()
 }
}

if(sessionStorage.aeroGarage){
 const [id,...colors]=JSON.parse(sessionStorage.aeroGarage)
 vehicles.forEach((v,i)=>v.paint.color.setHex(colors[i]))
 player=vehicles[id];body.id=id
}
const eventIndex=arrival.searchParams.get('race')
if(!invite&&eventIndex!==null&&events[+eventIndex]){
 const level=arrival.searchParams.has('level')?Number(arrival.searchParams.get('level')):null
 if(progress.available(level)&&levels[level].course===world&&levels[level].event===+eventIndex)startEvent(+eventIndex,level)
 else action('start'+eventIndex)
 arrival.searchParams.delete('level')
 arrival.searchParams.delete('race');history.replaceState(null,'',arrival.href)
}
// Optional frame pacing readout, disabled for normal sessions.
const meter=arrival.searchParams.get('fps')==='1'?document.createElement('output'):null
let sampleStart=0,sampleFrames=0,slowest=0
if(meter){
 meter.id='frameMeter'
 document.body.append(meter)
}
// Exercise both tunnel approaches behind the loading screen. Use the real
// cameras, formats and lights so the reflection and screen pipelines match.
// A single triangle binds each visible mesh's buffers without drawing the scene.
function primePassage(s){
 const original=body,heading=chase,fov=cam.fov,previous=renderer.getRenderObjectFunction()
 renderer.setRenderObjectFunction((o,scene,camera,g,...rest)=>{
  const count=g.drawRange.count
  g.drawRange.count=min(count,3)
  try{renderer.renderObject(o,scene,camera,g,...rest)}
  finally{g.drawRange.count=count}
 })
 try{
  cam.fov=68;reset(0,s);render(0)
 }finally{
  body=original;chase=heading;cam.fov=fov
  renderer.setRenderObjectFunction(previous)
 }
}

let last=performance.now()
function frame(now){
 controls()
 if(meter){
  if(mode||document.hidden){sampleStart=0;meter.hidden=true}
  else if(!sampleStart){sampleStart=now;sampleFrames=slowest=0}
  else{
   sampleFrames++;slowest=max(slowest,now-last)
   if(now-sampleStart>=1000){
    meter.hidden=false
    meter.textContent=Math.round(1000*sampleFrames/(now-sampleStart))+' FPS · '+slowest.toFixed(1)+' ms worst'
    sampleStart=now;sampleFrames=slowest=0
   }
  }
 }
 let dt=min(.1,(now-last)*.001);last=now
 if(!mode||mode==='garage'||mode==='finish'||mode==='duelPause'){
  t+=dt
  avg+=.05*(dt-avg)
  if(++frames%100===0){
   let next=clamp(resolution+(avg>.024?-.1:avg<.017?.05:0),.6,1)
   if(next!==resolution){resolution=next;resize()}
  }
  if(mode==='finish')for(let rem=dt;rem>0;rem-=step){
   if(race.net)online.after(min(rem,step),wet)
   rollOut(race,body,min(rem,step))
  }
  if(mode==='duelPause')Object.assign(input,{turn:0,gas:0,brake:0,boost:false,hand:false})
  for(let rem=dt;rem>0&&(!mode||mode==='duelPause');rem-=step)tick(min(rem,step))
  if(race?.net)online.transmit()
  atmosphere(dt);render(dt)
  if(!mode&&race?.net)driverTags()
  if(!mode)hud()
  if(!mode||mode==='finish')radio.update(body,input,race?race.ai:pacers,wet,mode==='finish')
  if(!$('loader').hidden)$('loader').hidden=true
 }
 requestAnimationFrame(frame)
}
// A same-page invitation can arrive as a fragment change without navigation.
addEventListener('hashchange',()=>{if(invitation(location.hash))location.reload()})
priming=island
if(arrival.hash==='#duel'||invite){
 arrival.hash='';arrival.searchParams.set('world',world.id)
 history.replaceState(null,'',arrival.href)
 online.open(invite,handoff)
 $('loader').hidden=true
}
if(priming){
 // Claim an invited seat before any warmup. The host may start at any time.
 $('display').style.visibility='hidden'
 // GPU pipeline creation can occupy the main thread long enough for a
 // healthy route to time out. Finish the seat handshake before starting it.
 while(invite&&online.connecting)await new Promise(resolve=>setTimeout(resolve,40))
 for(const s of [790,815,850,1455,1500]){
  await new Promise(resolve=>setTimeout(resolve,0))
  if(race?.net||invite&&(mode!=='duel'||!$('token')))break
  if(!invite)$('status').textContent='Preparing Reef Passage…'
  primePassage(s)
 }
 $('display').style.visibility=''
 city.resetLevels()
 priming=false
 pendingPreview?.()
 last=performance.now()
}
frame(performance.now())
