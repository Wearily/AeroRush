import {position,curvature,suspension,offset,pathHeading,lane,delta,wrap,ease,clamp,cos,sin,abs,max,min} from './motion.js'

// Result values are committed once. The moving cars are independent of race timing.
export function beginFinish(r,b){
 if(r.result)return
 b.score+=Math.floor(b.chain);b.chain=0
 r.result=Object.freeze({rank:r.rank,elapsed:r.elapsed,score:b.score})
 r.reel=0
 b.item=b.active=null;b.spark=b.pulsed=0
 if(!r.net)for(const a of r.ai){
  a.active=null;a.nitro=a.braking=false;a.pulsed=a.lift=a.travel=a.pitch=a.roll=0
 }
 b.slide=false;b.drift=0;b.nitro=false;b.pad=0;b.braking=false
 b.h=wrap(b.bearing-pathHeading(b.s,b.branch))
}

// Use separate parade physics only while displaying the results.
export function rollOut(r,b,dt){
 if(!r.finished||!r.result)return
 r.reel+=dt
 const slow=.42+.58*clamp((r.reel-.55)/1.75,0,1)
 const step=dt*slow
 if(r.net)return coast(b,dt)
 cruise(b,step,24+4*cos(.57*r.reel),1.4+.89*sin(b.s*.018))
 parade(r,b,step)
}

// Each seat takes its own line after scoring, even if its driver stops sending.
export function coast(b,dt){
 const target=(b.seat%2? -1:1)*(1.45+2.75*Math.floor(b.seat/2))
 cruise(b,dt,32,target)
}
function cruise(b,step,speed,x){
 b.v=ease(max(10,b.v),speed,1.52,step)
 b.x=ease(b.x,x,1.95,step)
 const old=b.s
 b.s+=b.v*step/max(.5,1-curvature(b.s)*lane(b))
 if(!offset(b.s)||!offset(old))b.branch=false
 b.h=ease(b.h,0,6,step)
 b.bearing=pathHeading(b.s,b.branch)+b.h
 suspension(b,step)
 b.spin+=b.v*step/.354
 b.angle=ease(b.angle,clamp(curvature(b.s)*2.75,-.16,.16),9,step)
 b.roll=ease(b.roll,clamp(curvature(b.s)*b.v*b.v*.0017,-.06,.06),5,step)
 b.pitch=ease(b.pitch,0,5,step);b.slip=ease(b.slip,0,8,step);b.shock=0
 b.rpm=ease(b.rpm,2900+44*b.v,4,step)
}
function parade(r,b,step){
 for(const [i,a] of r.ai.entries()){
  let gap=delta(a.s,b.s)
  let target=gap<0&&gap>-26?max(9,b.v-(26+gap)*1.4):b.v+1.4*sin(i+r.reel*.2)
  a.v=ease(a.v,target,2.7,step)
  a.s+=a.v*step;a.spin+=a.v*step/.354
  if(!offset(a.s))a.branch=false
  a.x=ease(a.x,abs(gap)<14?-4.6:a.lane,2.1,step)
  a.h=ease(a.h,0,5,step)
 }
}

// Time, start/end azimuth, radius, height, lens. Each cut begins on a different axis.
const sequence=[
 [4.4,-.12,-.94,6.72,6.02,2.18,1.05,49,42],
 [4.2,2.26,3.41,6.37,7.04,1.07,1.61,45,40],
 [3.9,.93,-.28,4.85,4.1,4.25,7.1,49,46],
 [4.5,-2.18,-.98,6.15,6.42,1.14,1.62,46,43],
 [4.1,.98,.18,6.43,7.55,1.17,3.06,43,45]
]
export function shot(time,aspect,compact){
 let t=time%sequence.reduce((a,p)=>a+p[0],0)
 for(const [seconds,...v] of sequence){
  if(t>=seconds){t-=seconds;continue}
  let f=t/seconds
  const u=.45*f+.55*f*f*(3-2*f),blend=i=>v[i]+(v[i+1]-v[i])*u
  const scale=compact?max(1,1.08/aspect):max(1,1.59/aspect)
  return {az:blend(0),radius:blend(2)*scale,height:blend(4),fov:blend(6),u}
 }
}
export function filmFinish(cam,b,p,r,panel){
 const compact=innerWidth<=700&&panel.width>innerWidth*.5
 const {az,radius,height,fov}=shot(r.reel,cam.aspect,compact)
 const h=p.h+az
 const side=clamp(lane(b)-sin(h-position(b.s).h)*radius,(b.branch?offset(b.s):0)-8.72,(b.branch?offset(b.s):0)+8.72)
 const behind=cos(h-position(b.s).h)*radius
 const eye=position(b.s-behind,side)
 cam.position.set(eye.x,eye.y+height,eye.z)
 cam.fov=fov
 cam.lookAt(p.x,p.y+.72,p.z)
 const shift=compact?0:clamp(panel.right/innerWidth*.49,.145,.24)
 const lift=compact?clamp((innerHeight-panel.top)/innerHeight*.47,.16,.3):.01
 cam.setViewOffset(innerWidth,innerHeight,-innerWidth*shift,innerHeight*lift,innerWidth,innerHeight)
}
