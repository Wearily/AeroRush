// Build the browser and launcher icons from the HUD's italic A and green orbit.
// Run with npm run icons. Uses Chromium to rasterize the SVG with supersampling.
import {writeFileSync} from 'node:fs'
import {chromium} from 'playwright'
const dir='game/icons/'
const letter='M12 73 49 25H66L69 73H54L54 64H34L27 73ZM42 53H54V36Z'
const swoosh='M27 22C52 8 90 10 90 32C90 54 54 82 18 84C54 74 80 47 80 31C80 18 54 15 27 22Z'
const monoOrbit='M25 20C54 3 91 8 91 30Q91 45 73 59L73 49Q96 5 25 20ZM56 78Q37 87 12 88L42 78Z'
function icon(mode='normal'){
 const square=mode==='square'||mode==='mask',tiny=mode==='tiny',mono=mode==='mono'
 const mark=(fill,orbit)=>`<path fill="${fill}" fill-rule="evenodd" d="${letter}"/><path fill="${orbit}" d="${mono?monoOrbit:swoosh}"/>`
 const head='<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 100 100"><title>Aero Rush</title>'
 if(mono)return head+mark('black','black')+'</svg>'
 const base=square?'<path fill="url(#sea)" d="M0 0h100v100H0z"/>':'<rect x="1.5" y="1.5" width="97" height="97" rx="27" fill="url(#sea)" stroke="#ddffff" stroke-width="2.8"/>'
 const transform=mode==='mask'?'translate(13 13) scale(.74)':tiny?'translate(-5 -4) scale(1.09)':''
 return head+`<defs>
 <linearGradient id="sea" x2="0" y2="1">
 <stop stop-color="#67f6ff"/><stop offset=".19" stop-color="#068fd1"/>
 <stop offset=".48" stop-color="#005091"/><stop offset=".51" stop-color="#003a70"/>
 <stop offset=".82" stop-color="#018bc0"/><stop offset="1" stop-color="#2cecff"/>
 </linearGradient>
 <linearGradient id="shine" x2=".15" y2="1">
 <stop stop-color="#fff" stop-opacity=".98"/><stop offset=".43" stop-color="#fff" stop-opacity=".26"/><stop offset="1" stop-color="#fff" stop-opacity=".06"/>
 </linearGradient>
 </defs>${base}
 ${tiny?'':`<path fill="url(#shine)" d="M5 32Q4 5 30 5H71Q96 5 95 32L95 40Q51 57 5 43Z"/><path fill="none" stroke="#99ffff" stroke-width="1.3" opacity=".85" d="M6 71Q7 95 31 95H69Q91 95 94 72"/>`}
 <g transform="${transform}">
 <g transform="translate(0 2.4)" opacity=".77">${mark('#002656','#00416c')}</g>
 ${mark('#fff','#b8ff10')}</g></svg>`
}
writeFileSync('game/favicon.svg',icon())
writeFileSync(dir+'safari-pinned-tab.svg',icon('mono'))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
try{
 const p=await browser.newPage(),ico=[]
 async function png(name,size,mode){
  const data=await p.evaluate(async({svg,size})=>{
   const img=new Image(),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
   const dim=Math.max(512,size*2)
   img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replaceAll('="512"','="'+dim+'"'))
   await img.decode()
   canvas.width=canvas.height=size
   ctx.imageSmoothingQuality='high'
   ctx.drawImage(img,0,0,size,size)
   return canvas.toDataURL().split(',')[1]
  },{svg:icon(mode),size})
  const buf=Buffer.from(data,'base64')
  writeFileSync(name,buf)
  return buf
 }
 for(const n of [16,32,48,64,96,192,512]){
  const buf=await png(dir+'icon-'+n+'.png',n,n<=32?'tiny':'normal')
  if(n<=64)ico.push([n,buf])
 }
 const header=Buffer.alloc(6+16*ico.length)
 header.writeUInt16LE(1,2);header.writeUInt16LE(ico.length,4)
 let offset=header.length
 for(const [i,[n,buf]] of ico.entries()){
  const o=6+i*16
  header[o]=header[o+1]=n;header[o+4]=1;header[o+6]=32
  header.writeUInt32LE(buf.length,o+8);header.writeUInt32LE(offset,o+12);offset+=buf.length
 }
 writeFileSync('game/favicon.ico',Buffer.concat([header,...ico.map(([,b])=>b)]))
 await png('game/apple-touch-icon.png',180,'square')
 await png(dir+'tile-150.png',150,'square')
 for(const n of [192,512])await png(dir+'maskable-'+n+'.png',n,'mask')
}finally{await browser.close()}
