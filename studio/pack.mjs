// Static hosts don't always compress binary model files. Prepack identical
// GLBs so the game also benefits on the simple local development server.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
for(const file of readdirSync('game/data')){
 if(!file.endsWith('.glb'))continue
 const path='game/data/'+file
 writeFileSync(path+'.gz',gzipSync(readFileSync(path),{level:9}))
}
