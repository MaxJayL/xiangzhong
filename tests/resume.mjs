import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {runInNewContext} from 'node:vm'
import {Vector3} from 'three'
import {createGround} from '../src/ground/ground.mjs'
import assert from 'node:assert/strict'
const raw=readFileSync('campus/ground.bin')
const ground=await createGround().load(raw[0]===31?gunzipSync(raw):raw)
const src=readFileSync('src/app.mjs','utf8')
const V=(...v)=>new Vector3(...v)
const state={ready:true,mode:'walk',place:'gate2',pos:V(0,-1.25,1.72),yaw:0,pitch:.1,lens:64,zoom:1}
const data=new Map()
const nav={type:'reload'}
const c={state,ground,byId:{gate2:true},V,location:{pathname:'/walk.html',search:'?v=04pre2b'},
 performance:{now:()=>0,getEntriesByType:()=>[nav]},
 sessionStorage:{setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k),removeItem:k=>data.delete(k)}}
runInNewContext(src.slice(src.indexOf('const saveKey='),src.indexOf('function frame(t)')),c)
assert(ground.trySnap(state.pos,.25))
for(let i=0;i<120;i++){
 const prev=state.pos.clone()
 ground.move(state.pos,{x:0,y:2.42/60},1/60)
 assert(state.pos.distanceTo(prev)<.15)
 c.saveWalk(true)
 const actual=state.pos.clone()
 state.pos=V(1.98,-21.45,1.72)
 ground.reset()
 assert.equal(c.restoreWalk(),true)
 assert(actual.distanceTo(state.pos)<.02)
}
assert(state.pos.y>3)
const [key,stored]=[...data][0]
for(const bad of ['bad','null',...[
 {time:Date.now()-1801000},{pos:[999,999,1]},{pos:[0,0,100]},{place:'constructor'},
 {pitch:99},{search:'?place=field'},{mode:'bad'},{pos:[0,null,0]}
].map(changes=>JSON.stringify({...JSON.parse(stored),...changes}))]){
 data.set(key,bad)
 assert(!c.restoreWalk())
}
data.set(key,stored)
nav.type='navigate'
assert(!c.restoreWalk())
assert(!data.size)
c.sessionStorage={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}}
nav.type='reload'
c.saveWalk(true)
assert(!c.restoreWalk())
const web=readFileSync('dist/web/walk.html','utf8')
const offline=readFileSync('dist/offline/walk.html','utf8')
const thumbs=readFileSync('dist/web/campus/thumbs.json','utf8')
assert.deepEqual(JSON.parse(thumbs),JSON.parse(readFileSync('src/thumbs.json')))
assert(!web.includes(thumbs)&&offline.includes(thumbs))
assert(web.includes('og:image')&&web.includes('xiangzhong-share-2027.jpg'))
console.log('Gate crossing, 120 reload positions, invalid saves, fresh navigation, thumbnails and cover passed')
