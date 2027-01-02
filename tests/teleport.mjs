import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {runInNewContext} from 'node:vm'
import {Vector3} from 'three'
import {createGround} from '../src/ground/ground.mjs'
const src=readFileSync('src/app.mjs','utf8')
const files=readFileSync('campus/ground.bin')
const ground=await createGround().load(files[0]===31?gunzipSync(files):files)
const places=JSON.parse(readFileSync('src/locations.json'))
const byId=Object.fromEntries(places.map(p=>[p.id,p]))
const store=new Map(),noop=()=>{},V=(...args)=>new Vector3(...args)
const history={state:{other:42},replaceState(value){this.state=JSON.parse(JSON.stringify(value))}}
const storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
const code=src.slice(src.indexOf('const dir=V()'),src.indexOf('function halt()'))+
 src.slice(src.indexOf('let beforeOrbit='),src.indexOf('function held('))+
 src.slice(src.indexOf('const saveKey='),src.indexOf('function frame(t)'))
function page(type='reload',search='?place=pingpong',sessionStorage=storage){
 ground.reset()
 const state={mode:'orbit',ready:true,pos:V(),at:V()}
 const c={byId,ground,state,V,history,sessionStorage,location:{search,pathname:'/walk.html'},
  performance:{now:()=>0,getEntriesByType:()=>[{type}]},photo:false,rad:Math.PI/180,
  innerWidth:390,innerHeight:720,modeUI:noop,change:noop,tips:noop,note:noop,stopDialogs:noop,halt:noop,curtain:noop,
  clamp:(x,a,b)=>Math.min(b,Math.max(a,x))}
 runInNewContext(code,c)
 return c
}
let c=page('navigate')
c.jump('pingpong')
c.saveWalk(true)
// Kill before the first new frame, without pagehide or visibilitychange.
const check=(label,opts=[])=>{
 const {mode,place,pos}=c.state,expected=pos.clone()
 c=page(...opts)
 assert.equal(c.restoreWalk(),true,label+' not recovered')
 assert.equal(c.state.place,place,label+' destination')
 assert.equal(c.state.mode,mode,label+' mode')
 assert(c.state.pos.distanceTo(expected)<.02,label+' coordinates')
 assert.equal(history.state.other,42)
}
c.jump('aisle')
check('pingpong -> aisle')
for(const p of places){
 c.jump(p.id)
 assert.equal(c.state.place,p.id)
 if(p.mode!=='orbit')assert(c.state.pos.distanceTo(V(...p.eye))<2.5,p.id)
 check(p.id)
 if(p.mode==='orbit'){c.enter('walk');assert.equal(c.state.place,'lotus')}
}
c.land(134.7,288.72,-1.51)
check('map')
c.jump('stage')
const stale=[...store]
c.jump('lakewalk')
for(const [k,v] of stale)store.set(k,v)
check('stale session')
c.jump('inside')
store.clear()
check('WebView restarts as navigate with history only',['navigate'])
const blocked={getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}}
c=page('reload',undefined,blocked)
c.jump('libe')
check('session disabled',['reload',undefined,blocked])
assert(!page('reload','?place=gate2').restoreWalk())
history.state={other:42}
assert(!page('navigate').restoreWalk())
history.replaceState=()=>{throw Error('history disabled')}
c=page()
c.jump('lotus')
check('no history API')
history.state={}
assert(!page('navigate').restoreWalk())
console.log(places.length,'destinations, instant restart, aerial return, map, stale session, storage fallback and fresh entry passed')
