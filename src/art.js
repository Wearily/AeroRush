import * as T from 'three/webgpu'
import {sin,cos,PI,TAU} from './motion.js'
let seed=12493
export const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
export const pick=a=>a[Math.floor(rand()*a.length)]
export const V=(...a)=>new T.Vector3(...a)
export const flat=(color,props)=>new T.MeshBasicMaterial({color,...props})
export const pbr=(color,metalness=.15,roughness=.6)=>new T.MeshStandardMaterial({color,metalness,roughness})
export function texture(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h
 fn(c.getContext('2d'),w,h)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
export function group(parent){let o=new T.Group();parent.add(o);return o}
export function mesh(parent,geo,m,x=0,y=0,z=0){
 let o=new T.Mesh(geo,m);o.position.set(x,y,z);parent.add(o);return o
}
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,12,8),panel=new T.PlaneGeometry()
export function box(p,m,x,y,z,w,h,d){let o=mesh(p,cube,m,x,y,z);o.scale.set(w,h,d);return o}
export function oval(p,m,x,y,z,w,h,d){let o=mesh(p,sphere,m,x,y,z);o.scale.set(w,h,d);return o}
export function face(p,m,x,y,z,w,h,rot=0){let o=mesh(p,panel,m,x,y,z);o.scale.set(w,h,1);o.rotation.y=rot;return o}
export function rod(p,m,a,b,r){let o=box(p,m,0,0,0,r,a.distanceTo(b),r);o.position.copy(a).lerp(b,.5);o.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize());return o}
export const glowMap=texture(128,128,c=>{
 let g=c.createRadialGradient(64,64,0,64,64,64)
 for(let [k,v] of [[0,1],[.09,.69],[.22,.32],[.47,.107],[1,0]])g.addColorStop(k,'rgba(255,255,255,'+v+')')
 c.fillStyle=g;c.fillRect(0,0,128,128)
})
export const bloom=(color,opacity)=>new T.SpriteMaterial({color,map:glowMap,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
export function halo(p,m,x,y,z,w,h=w){let o=new T.Sprite(m);o.position.set(x,y,z);o.scale.set(w,h,1);p.add(o);return o}
export function stamp(p,o,coords,sc=1,rot=0){let z=o.clone();p.add(z);z.position.set(...coords);z.scale.setScalar(sc);z.rotation.y=rot;return z}
export const palette=['#ff245a','#04d9ff','#fc874c','#fd2ca2','#a884ff','#74ffcf','#ff4052','#f8f598']
export function woven(){
 let t=texture(512,512,c=>{
  let data=c.createImageData(512,512)
  for(let i=0;i<data.data.length;i+=4){
   data.data[i]=rand()*256;data.data[i+1]=rand()*256;data.data[i+2]=rand()*256;data.data[i+3]=255
  }
  c.putImageData(data,0,0)
 })
 t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.NoColorSpace;return t
}
export function paved(junction){
 return texture(1024,1024,c=>{
  c.fillStyle='#536477';c.fillRect(0,0,1024,1024)
  c.fillStyle='#c7cede'
  if(junction){
   for(let i=0;i<4;i++){
    for(let j=0;j<18;j++)c.fillRect(130+43*j,17,24,92)
    c.translate(1024,0);c.rotate(PI/2)
   }
  }else{
   for(let i of [66,950])c.fillRect(i,0,7,1024)
   for(let i of [292,727])for(let k=0;k<3;k++)c.fillRect(i,k*341,8,137)
   c.fillStyle='#edfaff';c.fillRect(500,0,6,1024);c.fillRect(516,0,6,1024)
   for(let i=0;i<2;i++){
    c.fillStyle='#cad0e3';c.beginPath()
    for(let [x,y] of [[170,328],[208,425],[179,409],[179,510],[163,510],[163,409],[132,425]])c.lineTo(x,y)
    c.fill();c.translate(1024,1024);c.rotate(PI)
   }
   for(let i of [117,235,342,445,588,674,811,904]){
    c.fillStyle='#090d2029';c.fillRect(i,0,32,1024)
   }
  }
  const im=c.getImageData(0,0,1024,1024)
  for(let i=0;i<im.data.length;i+=4){
   let n=(rand()-.5)*32
   for(let j=0;j<3;j++)im.data[i+j]+=n
  }
  c.putImageData(im,0,0)
 })
}
