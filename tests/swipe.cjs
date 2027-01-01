const a=require('fs').readFileSync('src/app.mjs','utf8'),assert=require('node:assert/strict')
let state={yaw:0,pitch:0,zoom:1},innerWidth=390,innerHeight=844,swipeSpeed=1,dragWorld=false,change=()=>{},clamp=(x,l,h)=>Math.min(h,Math.max(x,l))
eval(a.slice(a.indexOf('function swipeCamera('),a.indexOf('let fpsT=')))
swipeCamera(100,-50);assert(state.yaw>0&&state.pitch>0);let y=state.yaw;swipeCamera(-100,50);assert(Math.abs(state.yaw)<1e-9)
innerHeight=390;innerWidth=844;swipeCamera(100,0);assert(Math.abs(state.yaw-y)<1e-9)
dragWorld=true;swipeCamera(100,0);assert(Math.abs(state.yaw)<1e-9)
swipeSpeed=.5;swipeCamera(100,9000);assert.equal(state.yaw,-y/2);assert.equal(state.pitch,1.48)
console.log('horizontal vertical inverse landscape sensitivity pitch OK')
// Two quick taps should only pick a landing from a flying or aerial view.
const noop=()=>{},fingers=new Map(),events={},landings=[],actions=[]
const view={addEventListener:(k,f)=>events[k]=f,focus:noop,setPointerCapture:noop,classList:{add:noop,remove:noop}}
const c={state:{ready:true,mode:'walk',place:'gate2',touch:true},fingers,view,document:{addEventListener:noop},
 $:()=>({}),reveal:noop,lockHelp:noop,photo:false,grabbed:false,performance:{now:()=>100},doubleTap:(...p)=>landings.push(p),
 byId:{gate2:{mode:'walk',title:'学校正门'}},menu:id=>actions.push(id),jump:id=>actions.push(id)}
require('node:vm').runInNewContext(a.slice(a.indexOf('function resetTarget('),a.indexOf('function keydown('))+
 a.slice(a.indexOf('function pointers('),a.indexOf('function controls('))+'pointers()',c)
function tap(){
 const p={pointerType:'touch',pointerId:1,clientX:195,clientY:422,button:0}
 view.onpointerdown(p)
 events.pointerup({...p,type:'pointerup'})
}
tap();tap();assert.equal(landings.length,0)
c.askReset({pointerType:'touch'});assert.deepEqual(actions,['resetView'])
c.reset();assert.deepEqual(actions,['resetView','gate2'])
for(const mode of ['orbit','fly']){
 c.state.mode=mode;tap();tap()
 assert.deepEqual(landings.pop(),[195,422])
}
console.log('Touch walking, landing from above and reset confirmation OK')
