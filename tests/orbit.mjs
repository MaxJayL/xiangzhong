import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3} from 'three'
import {createGround} from '../src/ground/ground.mjs'
import {runInNewContext} from 'node:vm'
const raw=readFileSync('campus/ground.bin')
const ground=await createGround().load(raw[0]===31?gunzipSync(raw):raw)
const src=readFileSync('src/app.mjs','utf8')
const V=(...v)=>new Vector3(...v), noop=()=>{}
const byId=Object.fromEntries(JSON.parse(readFileSync('src/locations.json')).map(p=>[p.id,p]))
const state={mode:'orbit',ready:true,at:V(),pos:V()}
const c={V,state,ground,byId,photo:false,rad:Math.PI/180,innerWidth:1280,innerHeight:720,
 clamp:(x,l,h)=>Math.min(h,Math.max(x,l)),sensitivity:1,swipeSpeed:1,dragWorld:false,
 modeUI:noop,change:noop,tips:noop,note:noop,stopDialogs:noop,halt:noop,curtain:noop,saveWalk:noop}
runInNewContext(src.slice(src.indexOf('const dir=V()'),src.indexOf('function halt()'))+
 src.slice(src.indexOf('let beforeOrbit='),src.indexOf('function held(')),c)
let count=0
for(const p of Object.values(byId).filter(p=>p.mode!=='orbit')){
 c.jump(p.id)
 const old=state.pos.clone(),yaw=state.yaw,pitch=state.pitch
 c.enter('orbit')
 const a=state.yaw,b=state.pitch
 c.sensitivity=.5;c.steer(10,-10)
 const d=state.yaw-a
 assert(d>0&&state.pitch>b)
 c.sensitivity=2;c.steer(10,-10)
 assert(Math.abs(state.yaw-a-5*d)<1e-9)
 c.swipeSpeed=.5;c.steer(-10,10,false,true)
 assert(Math.abs(state.yaw-a-4*d)<1e-9)
 c.dragWorld=true;c.steer(-10,10,false,true);c.dragWorld=false
 assert(Math.abs(state.yaw-a-5*d)<1e-9)
 c.zoom(.4);c.steer(150,-70,true);c.enter('orbit');c.enter(p.mode)
 assert.equal(state.mode,p.mode);assert.equal(state.place,p.id)
 assert(state.pos.distanceTo(old)<1e-7&&yaw===state.yaw&&pitch===state.pitch,p.id)
 count++
}
c.jump('bed');c.enter('orbit');c.land(134.7,288.72,-3);c.enter('orbit');c.enter('walk')
assert(Math.abs(state.pos.x-134.7)<.02)
c.enter('fly');state.pos.set(600,600,40);c.enter('orbit');c.enter('walk')
assert.equal(state.mode,'orbit');c.enter('fly');assert.equal(state.pos.x,600)
console.log(count,'camera round trips, drag sign/gain, double tap and failed landing passed')
for(const [x,y,z] of [[-33.44,151.4,.32],[-82.24,151.88,.25],[102.64,192.44,-3],[132.60,192.44,-3]]){
 for(const fps of [15,30,60,120]) for(const dir of [-1,1]){
  const p=ground.trySnap({x:x-dir,y,z:z+1.63})
  for(let j=0;j<fps*1.5;j++)ground.move(p,{x:dir*2.42/fps,y:0},1/fps)
  assert((p.x-x)*dir>.65,JSON.stringify([x,y,fps,dir,p]))
 }
}
console.log('32 post bypass trials passed')
