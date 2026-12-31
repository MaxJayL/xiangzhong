import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {createGround} from '../src/ground/ground.mjs'
const input=(i,file)=>readFileSync(process.argv[i] || new URL('../'+file,import.meta.url))
const release='dist/web/'
const raw=input(2,release+'campus/ground.bin')
const g=await createGround().load(raw[0]===31?gunzipSync(raw):raw)
const parse=(i,path)=>input(i,path).toString('utf8').trim().split(/\r?\n/).filter(Boolean)
  .map(r=>r.trim().split(/\s+/).map((s,k)=>k?Number(s):s))
const html=input(3,release+'walk.html').toString('utf8')
const catalog=html.match(/id="locations">([\s\S]*?)<\/script>/)
assert(catalog)
const sites=JSON.parse(catalog[1]).filter(c=>c.mode==='walk').map(c=>[c.id,...c.eye])
const paths=parse(4,'tests/paths.txt')
assert(sites.length&&paths.length)
let count=0
for(const [name,x,y,z] of sites){
  let p=g.trySnap([x,y,z])
  assert(p&&Math.hypot(p[0]-x,p[1]-y)<2.5,name+' landing')
  const origin=p
  // Walking -> flight -> walking in place, twice.
  for(const altitude of [0,.5,0]){
    g.reset()
    p=g.trySnap([p[0],p[1],p[2]+altitude])
    assert(p&&Math.hypot(...p.map((v,k)=>v-origin[k]))<.001,name+' mode change')
  }
  count++
}
console.log('Walk/fly/walk at',count,'locations passed')
let runs=0,errors=new Map()
for(const [name,h0,h1,step,x,y,...goals] of paths) {
  if(name==='!')continue
  for(const fps of [15,24,30,60,120]) for(const v of [2.42,6.32]){
    runs++
    const p=g.trySnap({x,y,z:h0+1.63})
    let ok=true,goal=[]
    for(let i=0;ok&&i<goals.length;i+=2){
      goal=goals.slice(i,i+2)
      const dx=goal[0]-p.x,dy=goal[1]-p.y
      const n=Math.ceil(Math.hypot(dx,dy)*fps/v)
      for(let k=0;k<n;k++)g.move(p,{x:dx/n,y:dy/n},1/fps)
      ok=Math.abs(p.x-goal[0])<.06&&Math.abs(p.y-goal[1])<.06
    }
    ok=ok&&Math.abs(g.floorZ-h1)<.06
    if(!ok){
      const row=errors.get(name) || {fail:0,goal,p,actualH:g.floorZ,expectedH:h1,fps,v}
      row.fail++;errors.set(name,row)
    }
  }
}
console.log(runs,'tests at 15/24/30/60/120 fps and walking/sprinting speed')
for(const [name,row] of errors)console.log(name,JSON.stringify(row))
assert.equal(errors.size,0)
