import {CatmullRomCurve3,Vector3} from 'three'

// Both driving and course previews use this centreline and its arc lengths.
export function circuit(world){
 const anchors=world.anchors,vista=world.id==='vista'
 const base=new CatmullRomCurve3(anchors.map(([x,z])=>new Vector3(x,0,z)),true)
 base.arcLengthDivisions=5000
 // Shape the reef slalom and the west climb without changing the start or bridge tangents.
 const controls=vista&&Array.from({length:150},(_,i)=>{
  const u=i/150,p=base.getPointAt(u),t=base.getTangentAt(u)
  let d=0
  for(const [middle,width,swing] of [[.431,.039,14],[.495,.042,-15],[.538,.039,9],[.764,.043,-17],[.823,.048,19],[.899,.042,-13]]){
   const f=Math.max(-1,Math.min(1,(u-middle)/width))
   d+=swing*(1-f*f)**3
  }
  return p.add(new Vector3(-t.z*d,0,t.x*d))
 })
 const track=vista?new CatmullRomCurve3(controls,true):base
 track.arcLengthDivisions=5000
 return track
}
