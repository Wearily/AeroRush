import {world,vista,dusk,polar,lotus} from './worlds.js'
import {circuit} from './circuit.js'
export const {PI,sin,cos,atan2,hypot,min,max,abs,sqrt}=Math,TAU=PI*2
export const clamp=(x,a,b)=>max(a,min(b,x)),wrap=x=>atan2(sin(x),cos(x)),ease=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))
export const step=1/120
const track=circuit(world)
export const L=track.getLength(),mod=s=>(s%L+L)%L,delta=(a,b)=>mod(a-b+L/2)-L/2
const smooth=t=>{let v=clamp(t,0,1);return v*v*(3-2*v)}
const band=(a,b,c,d,t)=>smooth((t-a)/(b-a))*smooth((d-t)/(d-c))
export const depth=s=>vista?band(.326,.395,.60,.667,mod(s)/L):0
const elevation=s=>{let u=mod(s)/L
 if(lotus)return 8*band(.12,.18,.22,.29,u)+14*band(.38,.47,.50,.58,u)+21*band(.69,.79,.83,.946,u)
 if(polar)return 31*band(.055,.15,.225,.314,u)+18*band(.32,.4,.45,.54,u)+43*band(.56,.694,.74,.875,u)
 if(dusk)return 6*band(.1,.17,.215,.29,u)+13*band(.355,.45,.49,.55,u)+16*band(.73,.823,.866,.955,u)
 if(!vista)return 34*band(.026,.16,.21,.32,u)+58*band(.34,.55,.68,.89,u)+9*band(.235,.3,.318,.355,u)+12*band(.87,.92,.94,.99,u)
 return 9*band(.11,.19,.24,.32,u)-24*depth(s)+21*band(.665,.76,.79,.922,u)+3*band(.903,.943,.971,1,u)}
const N=Math.ceil(L*2),pts=Array.from({length:N},(_,i)=>track.getPointAt(i/N))
function center(s){
 let u=mod(s)*N/L,i=Math.floor(u),a=pts[i%N],b=pts[(i+1)%N]
 return {x:a.x+(b.x-a.x)*(u-i),z:a.z+(b.z-a.z)*(u-i)}
}
// Sample tangents once, unwrapping angles so interpolation across north is continuous.
const angles=new Float64Array(N+1),curves=new Float64Array(N+1)
for(let i=0;i<=N;i++){
 const s=i*L/N,a=center(s-1.6),b=center(s+1.6),h=atan2(b.x-a.x,a.z-b.z)
 angles[i]=i?angles[i-1]+wrap(h-angles[i-1]):h
}
function lookup(table,s){
 const u=mod(s)*N/L,i=Math.floor(u)
 return table[i]+(table[i+1]-table[i])*(u-i)
}
const heading=s=>{const h=lookup(angles,s);return h>PI?h-TAU:h< -PI?h+TAU:h}
for(let i=0;i<=N;i++){
 const s=i*L/N
 curves[i]=wrap(heading(s+5)-heading(s-5))*.1
}
export const curvature=s=>lookup(curves,s)
// Build a continuous vertical profile once. A sharp change of bank would
// otherwise become a sizable step 43 metres out on a passing lane.
function profile(fn,sigma){
 const samples=Float64Array.from(pts,(_,i)=>fn(i*L/N))
 const weights=Array.from({length:Math.ceil(4*sigma*N/L)},(_,j)=>Math.exp(-.5*(j*L/N/sigma)**2))
 const total=weights.reduce((a,b)=>a+2*b,0)-1
 const table=samples.map((v,i)=>{
  for(let j=1;j<weights.length;j++)v+=weights[j]*(samples[(i+j)%N]+samples[(i+N-j)%N])
  return v/total
 })
 return s=>{
  const u=mod(s)*N/L,i=Math.floor(u),f=u-i
  const a=table[(i+N-1)%N],b=table[i%N],c=table[(i+1)%N],d=table[(i+2)%N]
  return b+.5*f*((c-a)+f*((2*a-5*b+4*c-d)+f*(3*(b-c)+d-a)))
 }
}
export const level=profile(elevation,9)
export const bank=profile(s=>-.067*Math.tanh(curvature(s)*62),17)
export function position(s,x=0,h=0){
 let p=center(s),a=heading(s)
 return {x:p.x+x*cos(a),y:level(s)+x*bank(s),z:p.z+x*sin(a),h:a+h}
}
export const grade=(s,x=0)=>(level(s+1)-level(s-1)+x*(bank(s+1)-bank(s-1)))*.5

// Rotate the pavement tangent plane into the car frame, including when sliding.
export function roadAngles(s,x,bearing){
 const a=bearing-heading(s),slope=grade(s,x)/max(.42,1-x*curvature(s)),cross=bank(s)
 return {pitch:Math.atan(slope*cos(a)+cross*sin(a)),roll:Math.atan(cross*cos(a)-slope*sin(a))}
}
export const cars=[
 {name:'CIRRUS',spec:'GT',axle:1.32,kg:1380,drive:13.7,grip:1.06,drag:.00255,agility:1.09},
 {name:'PELAGO',spec:'V8–S',axle:1.39,kg:1530,drive:15.3,grip:.93,drag:.00254,agility:.95}
]
export const forks=vista?[[350,710],[1560,2110]]:[]
export const pads=vista?[488,1740,1910]:(dusk?[.065,.322,.555,.89]:[.081,.381,.573,.827]).map(u=>u*L)
// Extra downforce on the lime surface keeps boosted cars inside the merge.
// Ramp it with speed so low-speed steering and drift entry stay familiar.
export const branchGrip=(speed,pad)=>1+smooth((speed-38)/35)*(pad?1.23:.70)
export function offset(s){
 const u=mod(s)
 for(const [a,b] of forks)if(u>=a&&u<=b)return -43*band(a,a+132,b-132,b,u)
 return 0
}
export const lane=b=>b.x+(b.branch?offset(b.s):0)
export function pathHeading(s,branch){
 if(!branch)return heading(s)
 const a=position(s-2,offset(s-2)),b=position(s+2,offset(s+2))
 return atan2(b.x-a.x,a.z-b.z)
}
export const pathCurve=(s,branch)=>branch?wrap(pathHeading(s+5,true)-pathHeading(s-5,true))*.1:curvature(s)
export function route(b,prev){
 let u=mod(b.s),v=mod(prev)
 for(let [a,end] of forks){
  if((v<a&&u>=a||v>end&&u<=end)&&abs(u-v)<25)b.branch=b.x<-.5
 }
 if(offset(b.s)===0)b.branch=false
}
export function init(id=0,s=0,x=3.6){
 return {s,x,tow:0,draft:0,travel:0,springSpeed:0,lift:0,rise:0,roadSpeed:null,bodyPitch:null,bodyBank:null,cameraPitch:null,cameraBank:null,bearing:heading(s),branch:false,pad:0,h:0,id,v:0,yaw:0,lat:0,steer:0,angle:0,drift:0,slip:0,rpm:920,gear:1,spin:0,pitch:0,roll:0,dive:0,lean:0,shock:0,boost:1,nitro:false,slide:false,driftGain:0,driftAge:1,driftCharging:false,impact:0,braking:false}
}
export const limit=8.85
// Integrate in world space. The track coordinates only locate pavement, rails and lap progress.
function advancePosition(b,dt){
 const prev=b.s,old=position(prev,lane(b)),motion=b.bearing-b.slip
 const wx=old.x+dt*(b.v*sin(motion)+b.impact*cos(motion))
 const wz=old.z+dt*(-b.v*cos(motion)+b.impact*sin(motion))
 let s=prev
 for(let n=0;n<3;n++){
  const q=center(s),h=heading(s),dx=wx-q.x,dz=wz-q.z
  const lateral=dx*cos(h)+dz*sin(h)
  const correction=(dx*sin(h)-dz*cos(h))/max(.35,1-lateral*curvature(s))
  s+=correction
  if(abs(correction)<.00001)break
 }
 const q=position(s),d=(wx-q.x)*cos(q.h)+(wz-q.z)*sin(q.h),split=offset(s)
 // Both routes share pavement until the physical divider begins.
 if(split>=-20.8||offset(prev)>=-20.8)b.branch=split<0&&d<split*.5
 const origin=b.branch?split:0
 b.s=s
 b.h=wrap(b.bearing-pathHeading(s,b.branch))
 const margin=min(1.34,1.64*abs(sin(b.h))),edge=limit-margin
 const lo=split-edge,hi=edge
 let allowed=clamp(d,lo,hi)
 if(split< -20.8)allowed=b.branch?min(allowed,split+edge):max(allowed,-edge)
 b.x=allowed-origin
 b.lat=b.v*sin(b.h-b.slip)
 if(abs(d-allowed)>.00001){
  const side=Math.sign(d-allowed),impact=max(0,b.lat*side)
  // A sustained scrape costs speed over time. Charge the initial impact only once.
  const strike=b.rail!==side
  b.rail=side
  b.v*=1-min(.47,(strike?impact*.019:0)+dt*(.42+impact*.075))*(b.active==='shield'?.12:1)
  if(strike)b.impact=-side*min(6,impact*.52)
  if(b.active!=='shield')b.shock=max(b.shock,min(1,impact*.055))
  b.slip*=.56
 }else if(abs(d-allowed)<.00001&&min(abs(allowed-lo),abs(hi-allowed))>.18)b.rail=0
}
export function collision(b,a,previousS,previousX){
 const ds=delta(b.s,a.s),dx=lane(b)-lane(a)
 let lateral=2.12-abs(dx)<4.5-abs(ds),side=dx>=0?1:-1,dir=ds>=0?1:-1
 // Network corrections can skip across an entire car in one step. Preserve
 // the entry face while the other axis overlaps. Ignore respawn-sized jumps.
 if(previousS!==undefined&&abs(ds-previousS)<20&&abs(dx-previousX)<10){
  if(abs(previousS)>=4.5&&abs(previousX)<2.12&&abs(dx)<2.12){
   dir=Math.sign(previousS);lateral=false
  }else if(abs(previousX)>=2.12&&abs(previousS)<4.5&&abs(ds)<4.5){
   side=Math.sign(previousX);lateral=true
  }
 }
 if(ds*dir>=4.5||dx*side>=2.12)return
 if(a.active==='shield'&&b.active!=='shield')return previousS===undefined?collision(a,b):collision(a,b,-previousS,-previousX)
 const shield=b.active==='shield'&&a.active!=='shield'
 const share=shield?0:cars[a.id].kg/(cars[b.id].kg+cars[a.id].kg)
 if(lateral||shield){
  const overlap=2.13-side*dx
  const shift=clamp(b.x+side*overlap*share,-limit,limit)-b.x
  b.x+=shift;a.x=clamp(a.x+shift-side*overlap,-limit,limit)
  const impulse=clamp(((a.lat+a.impact)-(b.lat+b.impact))*side,0,8)
  b.impact+=side*impulse*share;a.impact-=side*impulse*(1-share)
  b.shock=max(b.shock,impulse*share*.09);a.shock=max(a.shock,impulse*(1-share)*.09)
 }else{
  const closing=(a.v-b.v)*dir,overlap=4.501-dir*ds
  b.s+=dir*overlap*share;a.s-=dir*overlap*(1-share)
  if(closing>0){
   b.v+=dir*closing*share*1.12;a.v-=dir*closing*(1-share)*1.12
   a.shock=b.shock=min(1,closing*.051)
  }
 }
 return true
}
// A narrow wake behind another moving car builds speed. Its benefit fades
// progressively as the following car pulls out to pass.
export function slipstream(b,pack,dt){
 if(b.disrupted==='wake'){b.draft=b.tow=0;return}
 let wake=0
 if(b.v>16&&abs(b.h)<.42&&!b.finished){
  const x=lane(b),current=b.active==='current',range=current?83:48
  for(const q of pack){
   if(q===b||q.v<17||q.finished||abs(q.h)>.5)continue
   const gap=delta(q.s,b.s)
   if(gap<4.5||gap>range)continue
   const width=(current?5.4:2.8)+gap*.04
   wake=max(wake,clamp((range-gap)/30,0,1)*clamp(1.55-abs(lane(q)-x)/width*1.55,0,1))
  }
 }
 b.tow=wake
 b.draft=ease(b.draft,wake,wake>b.draft?2.8:1.45,dt)
}
// Contact patch, sprung mass and camera have separate vertical responses.
// Relative vertical velocity is measured in the moving road frame.
export function suspension(b,dt){
 const x=lane(b),{pitch,roll}=roadAngles(b.s,x,b.bearing)
 const up=b.v*(Math.tan(pitch)*cos(b.slip)-Math.tan(roll)*sin(b.slip))
 const accel=clamp((up-(b.roadSpeed??up))/dt,-38,38)
 b.roadSpeed=up
 const gravity=13+.0009*b.v*b.v
 const falling=b.lift>0
 b.rise-=dt*(gravity+accel+32*b.lift+6*max(0,b.rise))
 b.lift+=b.rise*dt
 if(b.lift<=0){
  if(falling)b.springSpeed+=max(-1.35,b.rise*.42)
  b.lift=b.rise=0
 }
 const load=b.lift>0?-gravity:accel
 b.springSpeed+=(-215*b.travel-23*b.springSpeed-load)*dt
 b.travel=clamp(b.travel+b.springSpeed*dt,-.065,.085)
 b.bodyPitch=clamp(ease(b.bodyPitch??pitch,pitch,13,dt),pitch-.023,pitch+.023)
 b.bodyBank=clamp(ease(b.bodyBank??roll,roll,11,dt),roll-.036,roll+.036)
 b.cameraPitch=ease(b.cameraPitch??pitch,pitch,5.5,dt)
 b.cameraBank=ease(b.cameraBank??roll,roll,4,dt)
}
export function tickPulse(b,dt){
 if(b.disrupted){
  b.disruption=max(0,b.disruption-dt)
  if(!b.disruption)b.disrupted=null
 }
 if(b.pulsed)b.pulsed=max(0,b.pulsed-dt)
 if(b.immunity)b.immunity=max(0,b.immunity-dt)
}
export const pulseDrag=b=>b.pulsed>0&&b.v>32?12:0
export function drive(b,c,wet,dt=step){
 const car=cars[b.id],speed=abs(b.v),turn=clamp(c.turn||0,-1,1),dir=Math.sign(b.v)
 b.steer=turn?ease(b.steer,turn,b.steer*turn<0?24:13-speed*.052,dt):0
 const boost=c.boost&&b.disrupted!=='prism'
 b.nitro=!!(boost&&c.gas&&!c.brake&&b.v>4&&b.boost>.005)
 const orchid=b.active==='orchid',current=b.active==='current'
 const before=b.boost
 const recharge=b.slide?(orchid?.84:.37):.078+.23*b.draft
 b.boost=b.active==='solar'?1:clamp(b.boost+dt*(b.nitro?-.34:boost?0:recharge),0,1)
 // Count only charge actually deposited by the slide, before any pad bonus.
 b.driftCharging=b.slide&&b.active!=='solar'&&b.boost>before
 if(b.slide){
  if(b.driftAge>.52)b.driftGain=0
  if(b.driftCharging)b.driftGain+=b.boost-before
  b.driftAge=0
 }else b.driftAge=min(1,b.driftAge+dt)
 b.pad=max(0,b.pad-dt)
 if((!vista||b.branch)&&abs(b.x)<4&&pads.some(s=>abs(mod(b.s)-s)<7)&&b.v>8){b.pad=1.72;b.boost=min(1,b.boost+dt*.85)}
 const hand=c.hand&&b.v>12,leaf=b.active==='grip'
 // Ease rear grip back in after releasing the handbrake. Throttle holds
 // the tail out longer, while lifting or braking settles it sooner.
 const entry=hand&&b.lift<.04&&abs(turn)>.06
 // Let the driver cross neutral briefly while feathering a slide.
 // Only retain slip, never the steering input or heading rate.
 if(entry&&b.slide)b.driftGrace=.10
 else b.driftGrace=hand&&b.slide&&!c.brake&&b.lift<.04?max(0,(b.driftGrace||0)-dt):0
 const feather=b.driftGrace>0&&abs(turn)<=.06
 b.drift=ease(b.drift,entry?clamp((speed-12)/11,0,1):0,entry?13:feather?1.6:c.brake?12:c.gas?3.7:7,dt)
 if(b.drift<.001)b.drift=0
 const contact=b.lift>.012?.14:clamp(1-b.travel*2.3,.82,1.09)
 const grip=(b.branch?branchGrip(speed,b.pad):1)*(leaf?1.37:1-wet*.15)*car.grip*contact
 // Progressive brake pressure and a brief stop before selecting reverse.
 b.pressure=c.brake?ease(b.pressure||0,Number(c.brake),18,dt):0
 b.reverseHold=c.brake&&!c.gas&&b.v<=.01?(b.reverseHold||0)+dt:0
 const braking=c.brake&&b.v>0
 const power=car.drive*(1+.14*Math.exp(-speed/13))*(1-.045*clamp((speed-40)/35,0,1))
 const thrust=c.brake?(braking?-29*b.pressure*(leaf?1.18:1-wet*.09):b.reverseHold>.22?-8*Number(c.brake):0):c.gas?(dir<0?23:power)*Number(c.gas):0
 const turbo=b.active==='rush'&&!c.brake
 tickPulse(b,dt)
 // Spread the second fork’s acceleration over both pads.
 const strip=b.pad?(vista&&mod(b.s)>forks[1][0]?16:23):0
 const accel=thrust*contact-pulseDrag(b)+(c.gas&&!c.brake&&!hand?(current?11:5.4)*b.draft:0)+(b.nitro&&!c.brake?13:0)+strip+(turbo?21:0)-(hand?(13-6*b.drift)*contact:0)
 const friction=.79+speed*.021+speed**2*car.drag*(1-.36*b.draft)*(current?.80:1)+abs(b.slip)*(orchid?3:9)
 const road=roadAngles(b.s,lane(b),b.bearing)
 let next=b.v+dt*(accel-Math.sin(road.pitch)*9.81*min(speed/6,1))
 if(braking&&next<0)next=0
 b.v=clamp(Math.sign(next)*max(0,abs(next)-friction*dt),-15,89)
 // The axle spacing sets the low speed turning circle. Tyre load limits
 // high speed cornering, with a smaller grip budget during heavy braking.
 const steerLock=.51/(1+speed*.012)
 const rotation=speed*Math.tan(steerLock)/(2*car.axle)
 const trail=clamp(b.pressure*4*(1-b.pressure),0,1)
 const lateral=(34+speed*.27)*grip*(1+.105*trail-.135*b.pressure**2)
 const maxYaw=min(1.62,rotation,lateral/max(1,speed))
 const counter=b.slip*turn<0&&abs(b.slip)>.055
 const limitYaw=maxYaw*car.agility
 const angle=(.285+.068*wet+.043*b.id+.055*Number(c.gas||0))*(leaf?.74:1)
 const rear=clamp(abs(b.slip)/angle,0,1)
 // Rear grip loss rotates the chassis faster than its velocity vector.
 // Countersteer first catches the tail, then turns the other way.
 const yawGain=counter?1-.31*rear:1+b.drift*(.31-.50*rear)
 b.yaw=b.steer*dir*limitYaw*yawGain
 const rolling=clamp(b.yaw*speed*.00078,-.045,.045)
 if(b.drift||b.slide){
  const goal=counter?0:rolling+(angle*b.steer-rolling)*b.drift
  const wanted=(goal-b.slip)*(counter?10.5:feather?2.5:hand?6:leaf?12:7)
  // Bound the change in travel direction by the grip still available.
  // In particular, never kick the car outward on the first steering tap.
  const gripRate=limitYaw*(1-.19*b.drift)+max(0,12-speed)*.4
  const catching=b.slip*wanted<0
  // Reserve some lateral force to bring the body back in line even
  // if the driver keeps full steering lock through the exit.
  if(catching&&b.yaw*b.slip>0){
   const reserve=min(.43*gripRate,abs(wanted))
   b.yaw=clamp(b.yaw,reserve-gripRate,gripRate-reserve)
  }
  const rate=catching?gripRate+abs(b.yaw)*(counter?.66:0):abs(b.yaw)*.69
  const change=clamp(wanted,-rate,rate)
  const pathRate=clamp(b.yaw-change,-gripRate,gripRate)
  b.slip=clamp(b.slip+(b.yaw-pathRate)*dt,-.49,.49)
 }else b.slip=ease(b.slip,rolling,leaf?13:c.gas?9.4:7.8,dt)
 b.bearing=wrap(b.bearing+b.yaw*dt)
 b.slide=abs(b.slip)>(b.slide?.073:.105)&&speed>10&&b.lift<.04
 b.angle=clamp(atan2(b.yaw*dir*car.axle*2,max(speed,2))-b.slip*.65,-.48,.48)
 b.impact*=Math.exp(-7*dt);b.shock*=Math.exp(-7*dt)
 advancePosition(b,dt)
 suspension(b,dt)
 const load=b.yaw*b.v
 b.braking=c.brake||hand
 let limits=[0,16,25,36,48,62,89]
 if(speed>limits[b.gear]&&b.gear<6)b.gear++
 if(speed<limits[b.gear-1]*.84&&b.gear>1)b.gear--
 b.rpm=ease(b.rpm,max(950,8070*speed/limits[b.gear])+(c.gas?295:0),15,dt)
 b.spin+=b.v*dt/.354
 b.dive+=(164*(clamp((accel-dir*friction)*.0017,-.047,.03)-b.pitch)-19*b.dive)*dt;b.pitch+=b.dive*dt
 b.lean+=(140*(clamp(load*.0015,-.071,.071)-b.roll)-16*b.lean)*dt;b.roll+=b.lean*dt
}
export const events=world.races.map(([name,start,length])=>({name,start:start*L,length:length*L,laps:Math.ceil(length)}))
