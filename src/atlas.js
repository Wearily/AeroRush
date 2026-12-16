import {vista,dusk,world,polar} from './worlds.js'
import {zones} from './drops.js'
import {position,pathHeading,lane,offset,mod,L,TAU,pads,forks,cos,sin,clamp} from './motion.js'

// Static topography and chart grid, in the same metre coordinates as the track.
function atlas(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1536
 const c=canvas.getContext('2d')
 c.translate(480,664)
 let seed=35182
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const disc=(x,y,r,col)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=col;c.fill()}
 const water=c.createLinearGradient(0,-400,0,500)
 water.addColorStop(0,'#005798');water.addColorStop(.5,'#008bba');water.addColorStop(1,'#004586')
 if(dusk||polar){water.addColorStop(.16,'#261664');water.addColorStop(.69,'#393992')}
 c.fillStyle=water;c.fillRect(-480,-664,1536,1536)
 let islands=[[42,-249,77],[178,-344,58],[257,32,145],[-159,73,63],[201,219,90],[460,-477,72],[402,57,48],[100,146,48]]
 if(world.islands)islands=world.islands
 else if(!vista)islands=dusk?[[-112,-282,87],[240,-82,92],[383,-422,121],[815,-91,88],[236,196,84],[-205,209,114],[535,573,111]]:[[-58,-179,46],[175,-163,49],[484,107,64],[253,359,58],[748,50,74],[-145,348,92]]
 if(vista)for(let [a,b] of [[-88,197],[220,559],[607,727],[1530,2106],[2120,2184]]){
  for(let s=a;s<b;s+=14){
   let p=position(s,34);islands.push([p.x,p.z,21+random()*8])
  }
 }
 for(let [size,col] of [[1.53,'#0089b9'],[1.31,'#00accc'],[1.16,'#09d1d8'],[1.03,'#97ece3'],[1,'#bce65b'],[.92,'#5cb648'],[.71,'#258d59'],[.46,'#176957']]){
  for(let [x,y,r] of islands){
   disc(x,y,r*size,col)
   for(let i=0;i<22;i++)disc(x+cos(i*.287)*r*size*.94,y+sin(i*.287)*r*size*.94,r*.12*random(),col)
  }
 }
 for(let [x,y,r] of islands)for(let j=0;j<r*2;j++){
  let a=random()*TAU,d=random()**.5*r*.92
  disc(x+cos(a)*d,y+sin(a)*d,1+3*random(),random()<.5?'#00396942':'#f2ff764f')
 }
 c.lineWidth=1;c.strokeStyle='#b7faff39';c.beginPath()
 for(let i=-660;i<1100;i+=42){c.moveTo(i,-670);c.lineTo(i,890);c.moveTo(-500,i);c.lineTo(1100,i)}
 c.stroke()
 return canvas
}
const land=atlas(),sprints=new WeakMap()
function path(start,end,branch=false){
 let p=new Path2D()
 for(let s=start;s<end;s+=3){
  let q=position(s,branch?offset(s):0);p.lineTo(q.x,q.z)
 }
 let q=position(end);p.lineTo(q.x,q.z);return p
}
const track=path(0,L),forkPaths=forks.map(([a,b])=>path(a,b,true)),reef=path(758,1515)
export function drawChart(canvas,big,b,race,others,places){
 // Both the chart and its pins use the car frame. The full map stays north-up.
 const heading=big?0:b.bearing
 const c=canvas.getContext('2d'),p=position(b.s,lane(b)),scale=big?.521:clamp(1.38-Math.abs(b.v)*.009,.79,1.38)
 c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height)
 c.scale(canvas.width/512,canvas.height/512)
 c.translate(256,big?256:350);c.rotate(-heading)
 c.scale(scale,scale);c.translate(big?-276:-p.x,big?(vista?-78:-110):-p.z)
 c.drawImage(land,-480,-664)
 c.lineJoin=c.lineCap='round'
 function stroke(line,w,col){c.lineWidth=w/scale;c.strokeStyle=col;c.stroke(line)}
 for(let r of [track,...forkPaths])stroke(r,big?9:21,'#002f5bd9')
 stroke(track,big?5:13,'#f7feff')
 if(vista)stroke(reef,big?5:13,'#72ffff')
 for(let r of forkPaths)stroke(r,big?4:10,'#c4fa35')
 if(race&&race.e.length<L){
  const e=race.e
  if(!sprints.has(e))sprints.set(e,path(e.start,e.start+e.length))
  stroke(sprints.get(e),big?3:6,'#ffb526')
 }
 function pin(s,x=0){
  let q=position(s,x);c.save();c.translate(q.x,q.z);c.scale(1/scale,1/scale);c.rotate(heading)
 }
 // Show a pearl at each available pickup station on both routes.
 for(const z of zones){
  if(!big&&Math.abs(mod(z.s-b.s+L/2)-L/2)>430)continue
  if(b.pickups&&!z.drops.some(d=>b.pickups.available(d.id)))continue
  pin(z.s,z.x)
  const radius=big?4.1:9
  c.beginPath();c.arc(0,0,radius,0,TAU)
  c.fillStyle='#9724ff';c.fill();c.lineWidth=big?1.6:3;c.strokeStyle='white';c.stroke()
  c.beginPath();c.arc(-radius*.24,-radius*.28,radius*.34,0,TAU);c.fillStyle='#fff';c.fill()
  c.restore()
 }
 for(let s of pads){
  pin(s,offset(s));c.rotate(pathHeading(s,vista)-heading);c.fillStyle='#eaff70';c.strokeStyle='#275400';c.lineWidth=1
  for(let i of [-5,1]){c.beginPath();c.moveTo(-6,i+5);c.lineTo(0,i-1);c.lineTo(6,i+5);c.lineTo(0,i+2);c.closePath();c.fill();c.stroke()}
  c.restore()
 }
 if(big){
  const offsets=dusk?[[58,-14],[6,29],[-58,-17],[-65,26],[42,31]]:!vista?[[58,-12],[53,-26],[-50,36],[-69,-13],[59,-17]]:[[55,-14],[-65,3],[7,30],[45,-31],[22,-28]]
  places.forEach(([name,s],i)=>{
   pin(s)
   const [dx,dy]=offsets[i]
   c.strokeStyle='white';c.lineWidth=1.3;c.beginPath();c.moveTo(0,0);c.lineTo(dx,dy);c.stroke()
   c.fillStyle='#fff';c.beginPath();c.arc(0,0,4,0,TAU);c.fill()
   c.font='bold italic 14px Arial';c.textAlign='center';let w=c.measureText(name).width+18
   c.fillStyle='#003a65ed';c.beginPath();c.roundRect(dx-w/2,dy-12,w,24,12);c.fill();c.stroke()
   c.fillStyle='white';c.fillText(name,dx,dy+5);c.restore()
  })
 }
 let finish=race?race.e.start+race.e.length:46
 if(big||race||mod(finish-b.s)>28){
  pin(finish);let w=big?4:7;c.strokeStyle='white';c.lineWidth=2
  c.strokeRect(-w*2,-w*3,w*4,w*3)
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){c.fillStyle=(i+j)%2?'#faffff':'#001842';c.fillRect((i-2)*w,(j-3)*w,w+.2,w+.2)}
  c.restore()
 }
 for(let a of others){
  pin(a.s,lane(a));c.beginPath();c.arc(0,0,big?3.5:8,0,TAU)
  c.fillStyle='#ff7628';c.fill();c.strokeStyle='#fff';c.lineWidth=big?1:2;c.stroke();c.restore()
 }
 pin(b.s,lane(b));c.rotate(b.bearing-heading);let n=big?12:29
 c.beginPath();c.moveTo(0,-n);c.lineTo(n*.71,n*.79);c.lineTo(0,n*.46);c.lineTo(-n*.71,n*.79);c.closePath()
 c.lineWidth=big?3:7;c.strokeStyle='#002451';c.stroke();c.fillStyle='#d0ff09';c.fill();c.restore()
}
