const fs=require('fs'), assert=require('assert')
let jobs=[],ctx,removed=0,clock=0,letter=0,lines=0
const performance={now:()=>clock},devicePixelRatio=3,matchMedia=()=>({matches:false}),window={addEventListener(){},removeEventListener(){}},requestAnimationFrame=f=>jobs.push(f)
function effect(){return {addColorStop(){}}}
ctx=new Proxy({createLinearGradient:effect,createRadialGradient:effect,fillText(m){assert(m.includes('新年快乐'));letter++},lineTo(x,y){assert(Number.isFinite(x+y));lines++}},{get:(t,k)=>t[k]||(()=>{})})
let document={createElement:()=>({style:{},getContext:()=>ctx,setAttribute(){},remove(){removed++}}),getElementById:()=>({})}
let host={clientWidth:390,clientHeight:844,insertBefore(){},querySelector(){}}
let camera={ready:true,mode:'walk',place:'gate2',yaw:0,pitch:.1,lens:64,pos:{clone:()=>({}),distanceTo:()=>0}}
eval(fs.readFileSync('src/fireworks.mjs','utf8'))
for(const cam of [null,camera]){
 newYearSky(host,cam)
 for(let i=0;i<210 && jobs.length;i++){clock+=33;jobs.shift()(clock)}
 assert.equal(jobs.length,0)
}
assert(removed==2&&lines>5000&&letter>50)
newYearSky(host,camera);camera.yaw=1;jobs.shift()(clock+30);assert.equal(removed,3)
console.log({lines,letter,removed})