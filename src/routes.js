// Keep direct links where they work. A guest commits to one route only,
// before the game sends its join packet. A host accepts either kind of guest.
export async function routes(key,host,hooks,direct,relay){
 let closed=false,started=false,selected,delay,timeout
 const pending=new Set(),stops=new Map()
 function drop(fn){
  pending.delete(fn)
  stops.get(fn)?.()
  stops.delete(fn)
 }
 function close(){
  if(closed)return
  closed=true;clearTimeout(delay);clearTimeout(timeout)
  for(const fn of pending)drop(fn)
 }
 function use(fn){
  if(closed||!pending.has(fn))return false
  clearTimeout(timeout)
  if(!host){
   clearTimeout(delay)
   selected=fn
   drop(fn===direct?relay:direct)
  }
  return true
 }
 function fallback(){
  if(closed||started||selected)return
  started=true
  if(!host)hooks.status('Trying a relay while the direct link connects…')
  start(relay)
 }
 async function start(fn){
  pending.add(fn)
  const next={}
  for(const name of ['message','motion','clock','status','leave']){
   next[name]=(...args)=>{
    if(!closed&&pending.has(fn)&&!(name==='status'&&started))hooks[name](...args)
   }
  }
  next.ready=()=>{
   if(!host||!use(fn)||selected)return
   selected=fn;hooks.ready()
  }
  next.enter=c=>{if(use(fn))hooks.enter(c)}
  next.error=message=>{
   if(closed||!pending.has(fn))return
   drop(fn)
   if(fn===direct)fallback()
   if(!pending.size){close();hooks.error(message)}
  }
  try{
   const stop=await fn(key,host,next)
   if(closed||!pending.has(fn))stop()
   else stops.set(fn,stop)
  }catch{next.error('The room service could not connect.')}
 }
 timeout=setTimeout(()=>{
  close()
  hooks.error('The host did not answer. Check that the room is still open and retry.')
 },15000)
 if(host)fallback()
 else delay=setTimeout(fallback,1400)
 start(direct)
 return close
}
