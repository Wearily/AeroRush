import {clamp,delta,lane,depth} from './physics.js'

// Stream long songs independently of the render loop. Only the selected
// song is requested. Blob URLs for personal tracks stay on this page.
export function soundtrack(){
 const list=[
  ['Aqua Vista • Main Theme','music/main.mp3',1],
  ['Sunstream','music/sunstream.mp3',1.09],
  ['Tidal Glass','music/tidal-glass.mp3',1.22]
 ]
 const saved=JSON.parse(localStorage.aeroMix||'{}')
 const mix={music:72,drive:64,engine:42,mute:false,repeat:false,...saved}
 const song=new Audio()
 const get=id=>document.getElementById(id)
 let ac,out,fx,deck,motor,playerMode='',index=0,failed=false
 const resume=JSON.parse(sessionStorage.aeroStation||'null')
 delete sessionStorage.aeroStation
 if(resume&&list[resume.index])index=resume.index
 let cursor=resume?.time||0,announcedUntil=0
 function refresh(){
  const enabled=!mix.mute
  get('speaker').setAttribute('d',enabled?'M15 8q5 4 0 8M19 4q8 8 0 16':'M16 9l6 6m0-6-6 6')
  get('speaker').closest('button').ariaLabel=enabled?'Mute sound':'Enable sound'
  if(!get('station'))return
  get('station').textContent=failed?'Unavailable • Try next song':list[index][0]
  get('trackCount').textContent=(index+1)+' / '+list.length
  get('silence').textContent=enabled?'Mute all':'Enable sound'
  get('loop').textContent=mix.repeat?'Repeat • On':'Repeat • Off'
  get('loop').setAttribute('aria-pressed',String(mix.repeat))
 }
 function set(param,value,time=.05){param.setTargetAtTime(value,ac.currentTime,time)}
 function levels(){
  if(ac){
   set(out.gain,mix.mute?0:.86,.018)
   set(deck.gain,mix.music*.008*list[index][2]*(playerMode?1:.98),.12)
   set(fx.gain,mix.drive*.01)
   set(motor.engine.gain,mix.engine*.01)
   set(motor.bus.gain,playerMode==='finish'?.38:playerMode?0:1,.11)
  }
  refresh()
 }
 function save(){localStorage.aeroMix=JSON.stringify(mix);levels()}
 function play(){
  if(!ac||document.hidden||mix.mute||mix.music===0)return
  if(!song.src){
   song.src=list[index][1]
   if(cursor){song.currentTime=cursor;cursor=0}
  }
  song.play().catch(e=>{if(e.name!=='AbortError'&&e.name!=='NotAllowedError'){failed=true;refresh()}})
 }
 song.onplaying=()=>{failed=false;refresh()}
 song.onended=()=>skip(mix.repeat?0:1)
 function skip(n){
  index=(index+n+list.length)%list.length
  cursor=0;failed=false;announcedUntil=performance.now()+2600
  song.removeAttribute('src');song.load()
  if(deck)deck.gain.setValueAtTime(0,ac.currentTime)
  levels();play()
 }
 function unlock(){
  if(document.hidden||mix.mute)return
  if(!ac){
   ac=new AudioContext({latencyHint:'interactive'})
   out=ac.createGain();out.gain.value=0
   const limiter=ac.createDynamicsCompressor()
   limiter.threshold.value=-6;limiter.knee.value=5;limiter.ratio.value=12
   limiter.attack.value=.003;limiter.release.value=.17
   out.connect(limiter).connect(ac.destination)
   fx=ac.createGain();fx.connect(out)
   deck=ac.createGain();deck.gain.value=0
   ac.createMediaElementSource(song).connect(deck).connect(out)
   motor=powertrain(ac,fx,set)
   levels()
  }
  if(ac.state!=='running')ac.resume()
  if(song.paused&&!failed)play()
 }
 function toggle(){
  mix.mute=!mix.mute
  if(mix.mute)song.pause()
  else unlock()
  save()
 }
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){song.pause();ac?.suspend()}
  else unlock()
 })
 function cue(notes,spacing=.08){
  if(!ac||mix.mute||ac.state!=='running')return
  notes.forEach((f,i)=>{
   const osc=ac.createOscillator(),amp=ac.createGain(),at=ac.currentTime+i*spacing
   osc.frequency.value=f
   amp.gain.setValueAtTime(.0001,at)
   amp.gain.exponentialRampToValueAtTime(.126,at+.009)
   amp.gain.exponentialRampToValueAtTime(.0001,at+.42)
   osc.connect(amp).connect(fx);osc.start(at);osc.stop(at+.43)
  })
 }
 function panel(){
  const slider=(id,title)=>'<label>'+title+'<output id="'+id+'Pct">'+mix[id]+'%</output><input type="range" min="0" max="100" value="'+mix[id]+'" data-volume="'+id+'"></label>'
  return '<div id="radio"><h1>Aero Radio</h1><small id="trackCount"></small><strong id="station"></strong>'+
   '<div class="pair"><button data-act="prev">‹ Previous</button><button data-act="next">Next ›</button></div>'+
   slider('music','Music')+slider('engine','Engine level')+slider('drive','All game sounds')+
   '<div class="pair"><button id="loop" data-act="loop"></button><button id="silence" data-act="audio"></button></div>'+
   '<input hidden type="file" accept="audio/*" id="songs" multiple><button data-act="import">＋ Add local songs</button><button class="primary" data-act="pause">Back to pause</button></div>'
 }
 function bind(){
  refresh()
  get('radio').oninput=e=>{
   const name=e.target.dataset.volume
   if(!name)return
   mix[name]=+e.target.value;get(name+'Pct').textContent=mix[name]+'%'
   if(!mix.music)song.pause()
   else if(song.paused)play()
   save()
  }
  get('songs').onchange=e=>{
   const first=list.length
   for(const file of e.target.files)list.push([file.name.replace(/\.[^.]+$/,''),URL.createObjectURL(file),1])
   if(first<list.length){skip(first-index);if(mix.mute)toggle()}
  }
 }
 refresh()
 // Autoplay policy can defer playback until the first user gesture.
 unlock()
 return {unlock,cue,panel,bind,
  nowPlaying(){return !mix.mute&&mix.music&&performance.now()<announcedUntil?'♫ '+list[index][0].slice(0,36):''},
  action(a){
   if(a==='audio')toggle()
   else if(a==='loop'){mix.repeat=!mix.repeat;save()}
   else if(a==='import')get('songs').click()
   else if(a==='prev'||a==='next')skip(a==='prev'?-1:1)
   else return false
   return true
  },
  travel(){if(index<3)sessionStorage.aeroStation=JSON.stringify({index,time:song.currentTime})},
  menu(name){playerMode=name;levels();if(name==='finish')cue([523,659,784,988,1047],.12)},
  update(...args){if(ac?.state==='running'&&!mix.mute)motor.update(...args)}
 }
}

// A circular buffer of overlapping exhaust pulses. Pressure, spacing and
// decay vary between strokes so even a constant RPM retains some movement.
function exhaust(ac,v8){
 const rate=16000,n=rate*5,buf=ac.createBuffer(1,n,rate),data=buf.getChannelData(0)
 const accents=v8?[1,.62,.83,.53,.96,.79,.58,.73]:[1,.77,.9,.84,.72,.87]
 const count=v8?360:420
 let seed=v8?901:328
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
 let wobble=0,noise=0
 for(let stroke=0;stroke<count;stroke++){
  wobble=wobble*.94+random()*.33
  const start=Math.round((stroke+wobble+random()*.30)*n/count)
  const pressure=accents[stroke%accents.length]*(.87+random()*.68)
  const width=(v8?42:36)*(1+random()*.39)
  for(let j=0;j<256;j++){
   const x=(j-82)/width
   const pulse=(1-2*x*x)*Math.exp(-x*x)
   noise=noise*.79+random()*.22
   data[(start+j+n)%n]+=pressure*(pulse+noise*Math.exp(-x*x*.3))
  }
 }
 // Remove DC and level-match the two engines before the throttle envelope.
 let mean=0,power=0
 for(const x of data)mean+=x/n
 for(const x of data)power+=(x-mean)**2/n
 const scale=.22/Math.sqrt(power)
 for(let i=0;i<n;i++)data[i]=(data[i]-mean)*scale
 return buf
}

function powertrain(ac,fx,set){
 const bus=ac.createGain(),engine=ac.createGain()
 bus.gain.value=0;bus.connect(fx);engine.connect(bus)
 const rumble=ac.createBiquadFilter();rumble.type='lowpass';rumble.Q.value=-4;rumble.connect(engine)
 const delay=ac.createDelay(.25),echo=ac.createGain()
 delay.delayTime.value=.097;echo.gain.value=0
 rumble.connect(delay).connect(echo).connect(engine)
 const banks=[exhaust(ac,false),exhaust(ac,true)]
 function layer(buffer,dest,offset){
  const src=ac.createBufferSource(),gain=ac.createGain()
  gain.gain.value=0;src.buffer=buffer;src.loop=true
  src.connect(gain).connect(dest);src.start(0,offset)
  return {rate:src.playbackRate,volume:gain.gain}
 }
 const motors=banks.map(buf=>layer(buf,rumble,0))
 const rivals=Array.from({length:5},(_,i)=>{
  const pan=ac.createStereoPanner();pan.connect(engine)
  return {...layer(banks[i%2],pan,.73+i*.71),pan:pan.pan}
 })
 // Two decorrelated channels give the air a wide, soft stereo image.
 const airBuffer=ac.createBuffer(2,ac.sampleRate*4,ac.sampleRate)
 for(let channel=0;channel<2;channel++){
  const samples=airBuffer.getChannelData(channel)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 }
 function air(freq,q,offset,dest=bus){
  const bp=ac.createBiquadFilter()
  bp.type='bandpass';bp.frequency.value=freq;bp.Q.value=q;bp.connect(dest)
  return {...layer(airBuffer,bp,offset),freq:bp.frequency}
 }
 const intake=air(240,.64,2.6,engine),wind=air(540,.65,0)
 const tyre=air(1270,2,.53),jet=air(1800,.84,.91),hit=air(160,.72,1.42)
 let previous,gear,shock=0,boost=false,shift=-1
 function transient(p,peak,decay){
  const t=ac.currentTime
  p.cancelScheduledValues(t);p.setValueAtTime(peak,t);p.exponentialRampToValueAtTime(.0001,t+decay)
 }
 return {bus,engine,update(b,input,others,wet,finish){
  const v=Math.abs(b.v),speed=Math.min(1,v/78),load=finish?.32:input.gas
  const rev=clamp((b.rpm-900)/7400,0,1)
  const tunnel=depth(b.s),rush=!!(b.nitro||b.pad||b.active==='rush')
  if(b!==previous){
   previous=b;gear=b.gear;shock=0;boost=false;shift=-1
   jet.volume.cancelScheduledValues(ac.currentTime);set(jet.volume,0)
  }
  if(b.shock>shock+.055)transient(hit.volume,Math.min(.7,b.shock),.29)
  else if(b.gear!==gear){shift=ac.currentTime;transient(hit.volume,.17,.116)}
  if(boost!==rush)set(jet.volume,rush?.057:0,rush?.09:.17)
  gear=b.gear;shock=b.shock;boost=rush
  // Compress the RPM range so the motor stays in the bass register.
  // Brief torque relief at a shift lets the road and music come through.
  const torque=1-.52*Math.exp(-(ac.currentTime-shift)*13)
  const power=(.14+rev*.135+load*.24)*torque
  for(let i=0;i<motors.length;i++){
   set(motors[i].rate,.68+rev*.96,.073)
   set(motors[i].volume,b.id===i?power:0,.043)
  }
  set(intake.freq,150+rev*270+load*55)
  set(intake.volume,(.016+.06*load+.039*rev)*torque)
  set(rumble.frequency,172+rev*132+load*65-tunnel*48)
  set(echo.gain,tunnel*.18)
  // The lead car shelters the following car from the airstream.
  set(wind.freq,300+speed*565)
  set(wind.volume,speed*(.032+wet*.019)*(1-.28*b.draft))
  set(tyre.freq,750+Math.abs(b.slip)*760+speed*285)
  set(tyre.volume,b.lift>.04?0:Math.min(.145,Math.abs(b.slip)*.38)*Math.min(1,v/14))
  set(jet.freq,840+speed*1640)
  for(let i=0;i<rivals.length;i++){
   const r=rivals[i],a=others[i],gap=a?delta(a.s,b.s):Infinity
   if(Math.abs(gap)>52){set(r.volume,0);continue}
   const x=lane(a)-lane(b),d=Math.hypot(x,gap)
   const doppler=clamp(1-(a.v-b.v)*gap/(343*Math.max(1,d)),.82,1.22)
   set(r.pan,clamp(x/Math.max(4,d*.45),-1,1))
   set(r.rate,(.63+Math.max(a.rpm,a.v*94)*.000108)*doppler)
   set(r.volume,.19*(1-d/55)**2/(1+d*.066))
  }
 }}
}
