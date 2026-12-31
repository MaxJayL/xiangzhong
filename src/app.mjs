// A brief silent celebration. Coordinates use CSS pixels. No extra render loop after the finale.
function newYearSky(host, camera=null){
 if(!host || matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const walk=!!camera, canvas=document.createElement('canvas'),g=canvas.getContext('2d')
 if(!g)return
 const w=host.clientWidth,h=host.clientHeight
 if(w<100||h<100)return
 const ratio=Math.min(1.55,devicePixelRatio||1,1500/w)
 const topH=Math.ceil(h*.49)
 canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(topH*ratio)
 canvas.setAttribute('aria-hidden','true')
 canvas.style.cssText='position:absolute;top:0;left:0;width:100%;height:'+topH+'px;pointer-events:none;'+(walk?'':'z-index:-1;')
 if(walk)host.insertBefore(canvas,document.getElementById('fade'))
 else host.insertBefore(canvas,host.querySelector('header'))
 g.scale(ratio,ratio)
 const mid=w*.5,R=Math.min(w*.19,h*.128),tall=h>w
 const palette=[['#fff8cc','#ffbc58','#f28833'],['#fff3d3','#ff8279','#ee3156'],['#fffbdf','#91eddf','#34a2bd'],['#fff6cf','#ffce84','#f48e36']]
 const show=walk?[[.12,.24,.229,.90,0],[.72,.77,.214,.82,1],[1.53,.53,.181,1,3],[2.46,.17,.235,.70,2],[2.66,.82,.239,.72,0],[3.13,.49,.20,1.08,1]]:
 [[0,.245,.18,.89,0],[.58,.75,.16,.83,1],[1.34,.47,.14,.81,3],[2.15,.16,.19,.74,1],[2.36,.84,.18,.79,2],[2.9,.56,.15,.95,0]]
 const shells=show.map(([time,fx,fy,size,p],id)=>{
  const points=[],n=tall?60:98
  for(let i=0;i<n;i++){
   const z=1-2*(i+.5)/n
   const angle=i*2.39996323+id+Math.random()*.045
   const r=size*R*Math.sqrt(1-z*z)*(.91+Math.random()*.16)
   const scale=i%5===0?.56:1
   points.push({x:r*Math.cos(angle)*scale,y:r*Math.sin(angle)*scale,z,seed:Math.random()*6.28,life:1.25+Math.random()*.82,c:palette[p][i%5===0?0:i%3===1?2:1]})
  }
  return {x:w*fx,y:Math.max(tall?92:48,h*fy),r:R*size,points,time,p}
 })
 const origin=walk?{yaw:camera.yaw,pitch:camera.pitch,pos:camera.pos.clone()}:null
 const initial=performance.now()
 let last=-100,ended=false
 function close(){if(ended)return;ended=true;canvas.remove();window.removeEventListener('pagehide',close);window.removeEventListener('resize',resize)}
 function resize(){if(Math.abs(w-host.clientWidth)>4)close()}
 window.addEventListener('pagehide',close);window.addEventListener('resize',resize)
 function glow(x,y,r,c,opacity){
  const f=g.createRadialGradient(x,y,0,x,y,r)
  f.addColorStop(0,'#fffde6');f.addColorStop(.19,c);f.addColorStop(1,c+'00')
  g.fillStyle=f;g.globalAlpha=opacity;g.fillRect(x-r,y-r,2*r,2*r)
 }
 function draw(now){
  if(ended)return
  const t=(now-initial)/1000
  if(t>6.2||document.hidden||(walk&&(!camera.ready||camera.place!=='gate2'||camera.mode!=='walk'||camera.clean||camera.pos.distanceTo(origin.pos)>3)))return close()
  requestAnimationFrame(draw)
  if(now-last<29)return
  last=now
  g.clearRect(0,0,w,topH)
  const f=Math.min(1,t*3,(6.2-t)*1.3)
  g.globalCompositeOperation='source-over'
  const shade=g.createLinearGradient(0,0,0,topH)
  shade.addColorStop(0,'#1a213f');shade.addColorStop(.43,'#513957');shade.addColorStop(.9,'#55294000')
  g.fillStyle=shade;g.globalAlpha=f*.68;g.fillRect(0,0,w,topH)
  g.save()
  if(walk){
   const focal=h/(2*Math.tan(camera.lens*Math.PI/360))
   const xx=-Math.tan(camera.yaw-origin.yaw)*focal,yy=Math.tan(camera.pitch-origin.pitch)*focal
   if(Math.abs(camera.yaw-origin.yaw)>.40||Math.abs(camera.pitch-origin.pitch)>.20){g.restore();return close()}
   g.translate(xx,yy)
  }
  g.lineCap='round'
  for(const q of shells){
   const a=t-q.time-.62
   if(a<-.62||a>2.15)continue
   const {x,y,r,p}=q
   if(a<0){
    const b=-a/.62
    for(let j=12;j>=0;j--){
     const k=b+j*.019
     if(k>1)continue
     const px=x+(mid-x)*.16*k,py=y+(h*.319-y)*k*(.52+.48*k)
     g.fillStyle=j?'#ffc374':'#fff8c9';g.globalAlpha=(1-j/13)*.98;g.fillRect(px-1,py,2,2.4)
     if(!j)glow(px,py,6,'#ffa73d',.86)
    }
    continue
   }
   g.globalCompositeOperation='lighter'
   if(a<.95)glow(x,y,r*(.28+a),palette[p][1],.52*Math.pow(1-a/.95,2))
   const spread=(s)=>1.12*(1-Math.exp(-2.55*s))
   const tail=Math.max(0,a-.068-.06*Math.exp(-3*a)),m=spread(a),m0=spread(tail)
   const drop=s=>R*.25*s*s
   for(const b of q.points){
    if(a>b.life)continue
    const k=1+b.z*.095*m
    const px=x+b.x*m*k+4*a*a,py=y+b.y*m*k+drop(a)
    const ox=x+b.x*m0*k+4*tail*tail,oy=y+b.y*m0*k+drop(tail)
    const alpha=Math.min(1,(b.life-a)*1.6)*(.82+.18*Math.sin(18*a+b.seed))
    g.strokeStyle=b.c;g.globalAlpha=alpha*.38;g.lineWidth=2.6
    g.beginPath();g.moveTo(ox,oy);g.lineTo(px,py);g.stroke()
    g.globalAlpha=alpha*.87;g.lineWidth=1;g.stroke()
    g.fillStyle='#fff5c9';g.globalAlpha=alpha;g.fillRect(px-.86,py-.86,1.72,1.72)
   }
   g.globalCompositeOperation='source-over'
  }
  g.restore()
  if(t>2.45){
   g.globalAlpha=Math.min(1,(t-2.45)*1.6,Math.max(0,(6.1-t)*1.6))
   g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff5ce';g.shadowColor='#391931';g.shadowBlur=8;g.shadowOffsetY=1
   const font=Math.min(34,w*.052,h*.047)
   g.font='600 '+font+'px "Songti SC",SimSun,serif'
   g.fillText('香中同学，新年快乐！',mid,Math.max(tall?114:54,h*(walk?.24:.195)))
   g.shadowBlur=0;g.shadowOffsetY=0
  }
 }
 requestAnimationFrame(draw)
}

import {V,Renderer} from './renderer.mjs'
import {load,pict} from './load.mjs'
import {createMap} from './map/map.mjs'
const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)]
const icon=k=>'<svg class="icon" aria-hidden="true"><use href="#i-'+k+'"/></svg>'
const toggle=(id,on)=>$(id).hidden=!on
const json=id=>JSON.parse($(id).textContent)
const next=()=>new Promise(ok=>requestAnimationFrame(ok))
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),rad=Math.PI/180
const catalog=json('locations'),thumbs=json('thumbs'),byId=Object.fromEntries(catalog.map(p=>[p.id,p]))
const pins=['gate2','yard2','field','bridge','p037C','lotus','gymin','ball','pool','libe','trio','dblock','stage','p109','eat','bed','grade','aisle','pingpong','grandsteps'].map(x=>byId[x])
const view=$('view'),keys=new Set(),fingers=new Map()
const state={mode:'orbit',place:'overview',yaw:0,pitch:0,pos:V(),at:V(),radius:600,lens:54,zoom:1,initial:true,ready:false,clean:false,labels:false,exposure:1,warm:false,touch:matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0}
const joy={x:0,y:0,z:0}
let renderer,ground,mapUI,loadedMap,pending=false,last=0,t0=0,tipTimer,noticeTimer,settleTimer,lastLabel=0
let still=false,photo=false,looking=false,grabbed=false,rev=0,forceMove=false,initStart=performance.now()
let swipeSpeed=1,dragWorld=false
try {
 const v=Number(localStorage.getItem('xz.swipe'))
 if(v>=.35 && v<=2)swipeSpeed=v
 dragWorld=localStorage.getItem('xz.drag')==='true'
}catch{}
function swipeCamera(dx,dy){
 const s=state
 const sign=dragWorld?-1:1
 const speed=1.57/Math.max(220,Math.min(360,Math.min(innerHeight,innerWidth)*.69))
 const gain=sign*speed*swipeSpeed*clamp(s.zoom,.35,1.2)
 s.yaw+=dx*gain
 s.pitch=clamp(s.pitch-dy*gain*.76,-1.48,1.48)
 s.initial=false
 change()
}
let fpsT=0,frames=0,rate=0,restoreTimer,sensitivity=1
const pressed=(el,on)=>el.setAttribute('aria-pressed',on?'true':'false')
for(const node of all('[data-icon]'))node.outerHTML=icon(node.dataset.icon)
for(const button of all('button[title]'))if(!button.textContent.trim())button.setAttribute('aria-label',button.title)
function button(id,action){$(id).addEventListener('click',action)}
function note(message,ms=2560){
 if(state.clean)return
 $('info').textContent=message
 $('info').classList.add('show')
 clearTimeout(noticeTimer)
 noticeTimer=setTimeout(()=>$('info').classList.remove('show'),ms)
}
function pointerUI(){
 document.body.toggleAttribute('data-locked',grabbed)
 toggle('look',state.mode!=='orbit'&&(!state.touch||matchMedia('(any-pointer:fine)').matches))
 pressed($('look'),grabbed)
 $('lookText').textContent=grabbed?'释放鼠标':'鼠标跟随'
 $('look').title=grabbed?'按 Esc 或 L 释放鼠标':'单击画面或按 L，移动鼠标直接转头'
 $('look').setAttribute('aria-label',$('look').title)
 $('look').querySelector('kbd').textContent=grabbed?'Esc':'L'
}
function releaseLook(){
 if(document.pointerLockElement===view)document.exitPointerLock()
}
function lockHelp(){
 if(!grabbed)note('浏览器未允许鼠标跟随。请在 Chrome 或 Edge 中打开，或拖动环顾。',4200)
}
function follow(){
 if(!state.ready||photo)return
 if(grabbed)return releaseLook()
 if(!view.requestPointerLock)return lockHelp()
 if(state.mode==='orbit')return note('步行或飞行时可用鼠标跟随')
 view.focus({preventScroll:true})
 try{view.requestPointerLock()?.catch(lockHelp)}catch(e){lockHelp()}
}
function leap(){
 if(!state.ready||photo||state.mode!=='walk')return
 if(ground.jump())change()
}
function tips(){
 const q=state.touch
 const look=grabbed?'鼠标转头　Esc 释放':'单击画面跟随鼠标'
 const text=state.mode==='orbit'?(q?'拖动旋转　双指缩放　双击落地':'拖动旋转　滚轮缩放　双击落地'):
  state.mode==='walk'?(q?'左手移动　右滑向右看':'WASD 移动　空格跳跃　Shift 快走　'+look):
  q?'左侧移动　右侧环顾　箭头升降':'WASD 飞行　E 升　Q 降　Shift 加速　'+look
 $('tip').textContent=text
 $('tip').classList.add('show')
 clearTimeout(tipTimer);tipTimer=setTimeout(()=>$('tip').classList.remove('show'),6100)
}
function modeUI(){
 const s=state
 document.body.dataset.mode=s.mode;document.body.dataset.place=s.place||''
 document.body.classList.toggle('touch',s.touch)
 $('touch').checked=s.touch
 for(const b of all('.mode button'))pressed(b,b.id===s.mode)
 toggle('labels',s.mode==='orbit')
 if(s.mode==='orbit'&&grabbed)releaseLook()
 pointerUI()
 toggle('leapPad',s.touch&&s.mode==='walk')
 toggle('swipeOptions',s.touch);toggle('mouseRate',!s.touch||matchMedia('(any-pointer:fine)').matches)
 toggle('altitude',s.mode==='fly')
 toggle('current',s.mode!=='orbit')
 toggle('pins',s.labels&&s.mode==='orbit')
 pressed($('labels'),s.labels)
 updateLocation()
 tips()
}
function updateLocation(){
 const s=state
 let place=byId[s.place]
 if(!place||s.pos.distanceToSquared(V(...place.eye))>17*17){
  let closest=65
  place=null
  for(const p of pins){
   const d=Math.hypot(s.pos.x-p.point[0],s.pos.y-p.point[1])
   if(d<closest){closest=d;place=p}
  }
 }
 $('address').textContent=place?.title||'校园'
}
function reveal(){
 if(!state.clean)return
 const el=$('restore')
 el.classList.remove('faint')
 clearTimeout(restoreTimer)
 restoreTimer=setTimeout(()=>el.classList.add('faint'),1800)
}
function clean(on){
 state.clean=on;$('hud').classList.toggle('off',on);$('hud').inert=on
 toggle('restore',on);if(on)reveal();else pinLayout();toggle('info',!on);toggle('meter',!on&&$('rate').checked)
}
const dir=V(),temp=V(),dest=V()
function heading(){
 const {yaw:a,pitch:b}=state,k=Math.cos(b)
 return dir.set(Math.sin(a)*k,Math.cos(a)*k,Math.sin(b))
}
function aim(v){
 state.yaw=Math.atan2(v.x,v.y)
 state.pitch=Math.atan2(v.z,Math.hypot(v.x,v.y))
}
function fov(){
 const x=innerWidth/innerHeight
 const base=state.lens
 const hf=2*Math.atan(Math.tan(base*rad*.5)/Math.min(1.86,Math.max(1.01,x)))/rad
 return clamp(hf*state.zoom,19,102)
}
function face(){
 const s=state
 if(s.mode==='orbit'){
  s.pos.copy(s.at).addScaledVector(heading(),-s.radius)
  return s.at
 }
 return dest.copy(s.pos).add(heading())
}
function fitOrbit(){
 const s=state,portrait=innerWidth/innerHeight<1.09
 s.mode='orbit';s.place='overview';s.initial=true;s.zoom=1.
 s.at.set(66,161,2)
 s.pos.set(429,-273,394)
 if(portrait){
  s.at.set(44,193,4);s.pos.set(101,-224,557)
 }
 aim(temp.copy(s.at).sub(s.pos))
 s.lens=portrait?65:53.13
 s.radius=s.pos.distanceTo(s.at)
 const ratio=innerWidth/innerHeight
 const ahead=heading().clone(),right=V(Math.cos(s.yaw),-Math.sin(s.yaw),0)
 const top=right.clone().cross(ahead),groundForward=V(Math.sin(s.yaw),Math.cos(s.yaw),0)
 const tan=Math.tan(fov()*rad*.5)
 const points=[[-110,-47,1],[201,-47,1],[201,418,2],[83,418,2],[83,461,25],[-39,461,24],[-39,216,4],[-110,216,23],[-100,0,13],[85,459,10],[5,443,35]]
 for(let k=0;k<10;k++){
  let x0=10,x1=-10,y0=10,y1=-10
  for(const q of points){
   let v=temp.set(...q).sub(s.at),d=(s.radius+ahead.dot(v))*tan
   const x=right.dot(v)/d/ratio,y=top.dot(v)/d
   x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
  }
  const margin=portrait?.808:innerHeight<550?.813:.862
  const mx=portrait?.956:.909
  s.at.addScaledVector(right,(x0+x1)*.434*tan*ratio*s.radius)
  s.at.addScaledVector(groundForward,(y0+y1)*.458*tan*s.radius/Math.max(.32,-Math.sin(s.pitch)))
  s.radius=clamp(s.radius*(.23+.77*Math.max((x1-x0)*.5/mx,(y1-y0)*.5/margin)),190,1600)
 }
 face()
}
function halt(){
 keys.clear();fingers.clear();joy.x=joy.y=joy.z=0
 view.classList.remove('moving');$('stick').firstElementChild.style.transform=''
 looking=false;forceMove=false
}
function curtain(){
 if(matchMedia('(prefers-reduced-motion:reduce)').matches||!state.ready)return
 $('fade').animate([{opacity:.7},{opacity:0}],{duration:295,easing:'ease-out'})
}
function stopDialogs(){
 for(const d of all('dialog[open]'))d.close()
}
function jump(id){
 if(photo||!state.ready)return
 const place=byId[id]||byId.overview,s=state
 stopDialogs();halt();ground.reset();curtain()
 if(place.mode==='orbit')fitOrbit()
 else{
  s.mode=place.mode;s.place=place.id;s.initial=false;s.zoom=1;s.lens=place.fov
  s.pos.set(...place.eye);aim(temp.set(...place.to).sub(s.pos))
  if(s.mode==='walk')ground.snap(s.pos)
 }
 modeUI();change()
}
function enter(mode){
 const s=state
 if(!s.ready||photo)return
 if(mode==='orbit')return jump('overview')
 if(s.mode===mode){tips();return}
 if(s.mode==='orbit'&&s.initial)return jump(mode==='walk'?'gate2':'raven')
 if(s.mode==='orbit'&&mode==='walk')return land(s.at.x,s.at.y,0.)
 if(s.mode==='orbit'){face();s.lens=78.;s.zoom=1.;s.initial=false}
 halt()
 if(mode==='walk'){
  if(!ground.trySnap(s.pos,36))return note('附近没有落脚点，请飞近校道再降落')
 }else ground.reset()
 s.mode=mode
 if(mode==='walk'){
  s.pitch=clamp(s.pitch,-.28,.36);s.lens=77;s.zoom=1.
  curtain()
 }
 if(s.place==='overview')s.place=null
 modeUI();change()
}
function land(x,y,z){
 if(photo)return
 stopDialogs();halt();curtain()
 const s=state
 s.pos.set(x,y,(z??(x>93&&y>176?-3.05:y>404?-1.4:.15))+1.63)
 ground.snap(s.pos)
 if(s.mode==='orbit')s.yaw=0
 s.mode='walk';s.place=null;s.pitch=.018;s.lens=78;s.zoom=1.;s.initial=false
 modeUI();change()
}
function doubleTap(x,y){
 if(!state.ready||photo)return
 const hit=renderer.pick(x,y)
 if(!hit)return note('请双击校园内的地面')
 if(hit.x< -112||hit.x>204||hit.y< -49||hit.y>462)return note('请在围墙内选择落脚点')
 land(hit.x,hit.y,hit.z)
}
function steer(dx,dy,pan=false){
 const s=state,orbit=s.mode==='orbit'
 if(orbit&&pan){
  let step=Math.tan(fov()*rad*.5)*s.radius*2/innerHeight
  s.at.x-=step*(dx*Math.cos(s.yaw)-dy*Math.sin(s.yaw))
  s.at.y+=step*(dx*Math.sin(s.yaw)+dy*Math.cos(s.yaw))
  s.at.x=clamp(s.at.x,-109,200);s.at.y=clamp(s.at.y,-47,459)
 }else{
  const mult=orbit?.0051:fov()*rad/(innerHeight*.88)
  s.yaw-=dx*mult
  s.pitch=clamp(s.pitch+dy*mult,-1.547,orbit?-.124:1.54)
 }
 s.initial=false
 change()
}
function zoom(factor){
 const s=state
 s.initial=false
 if(s.mode==='orbit')s.radius=clamp(s.radius*factor,12,1670)
 else s.zoom=clamp(s.zoom*factor,.445,1.38)
 change()
}
function held(...codes){return codes.some(k=>keys.has(k))?1:0}
function motion(dt){
 const s=state
 const dx=held('KeyD')-held('KeyA')+joy.x,dy=held('KeyW')-held('KeyS')+joy.y
 const dz=s.mode==='walk'?0:held('KeyE','Space')-held('KeyQ')+joy.z
 let mx=held('ArrowRight')-held('ArrowLeft'),my=held('ArrowUp')-held('ArrowDown')
 const boost=held('ShiftLeft','ShiftRight'),orbit=s.mode==='orbit'
 if(mx||my){
  s.yaw+=mx*dt*1.33
  s.pitch=clamp(s.pitch+my*dt*1.1,-1.549,orbit?-.12:1.536)
  s.initial=false
 }
 let active=!!(mx||my||dx||dy||dz)
 if(orbit){
  if(dx||dy||dz){
   const v=s.radius*dt*(boost?1.27:.47)
   s.at.x=clamp(s.at.x+v*(dx*Math.cos(s.yaw)+dy*Math.sin(s.yaw)),-111,202)
   s.at.y=clamp(s.at.y+v*(-dx*Math.sin(s.yaw)+dy*Math.cos(s.yaw)),-48,461)
   s.radius=clamp(s.radius-dz*v,12,1670)
   s.initial=false
  }
 }else if(s.mode==='walk'){
  if(dx||dy||ground.settling){
   const d=(boost?6.32:2.42)*dt/Math.max(1,Math.hypot(dx,dy))
   ground.move(s.pos,{x:(dx*Math.cos(s.yaw)+dy*Math.sin(s.yaw))*d,y:(dy*Math.cos(s.yaw)-dx*Math.sin(s.yaw))*d},dt)
   active=true
  }
 }else if(active){
  const step=dt*(boost?3.37:1)*clamp(6.6+Math.max(s.pos.z-8,0)*.253,6.6,82)/Math.max(1,Math.hypot(dx,dy,dz))
  s.pos.addScaledVector(heading(),step*dy)
  s.pos.x=clamp(s.pos.x+Math.cos(s.yaw)*step*dx,-528,625)
  s.pos.y=clamp(s.pos.y-Math.sin(s.yaw)*step*dx,-454,826)
  s.pos.z=clamp(s.pos.z+step*dz,-2.63,695)
 }
 return active
}
function pinLayout(){
 if($('pins').hidden||state.clean)return
 const w=innerWidth,h=innerHeight,small=w<650
 const used=[]
 for(const p of pins){
  const el=$('pin-'+p.id)
  const pt=temp.set(...p.point).project(renderer.camera)
  let x=Math.round((pt.x+1)*w*.5),y=Math.round((1-pt.y)*h*.5)
  if(Math.abs(pt.z)>1||y<85||x<20||x>w-20||y>h-64||used.length>=(small?7:13)){el.hidden=true;continue}
  el.hidden=false
  const hw=el.offsetWidth*.5,hh=el.offsetHeight
  let ok=false
  for(const stem of [12,30,57]){
   const rect=[x-hw,y-hh-stem,x+hw,y-3]
   if(rect[0]<5||rect[2]>w-5||rect[1]<78||used.some(a=>a[0]<rect[2]+3&&rect[0]<a[2]+3&&a[1]<rect[3]+1&&rect[1]<a[3]+1))continue
   used.push(rect);ok=true
   el.style.transform='translate('+Math.round(rect[0])+'px,'+rect[1]+'px)'
   el.style.setProperty('--stem',stem+'px')
   break
  }
  el.hidden=!ok
 }
}
function queue(){
 if(pending||!state.ready||document.hidden||photo)return
 pending=true;requestAnimationFrame(frame)
}
function change(){
 if(!state.ready||photo)return
 clearTimeout(settleTimer);rev++;still=false;renderer.phase=0;forceMove=true;queue()
}
function settle(){
 if(still||photo)return
 still=true;renderer.phase=0;queue()
}
function frame(t){
 pending=false
 if(!state.ready||document.hidden||photo)return
 const delta=last&&t-last<160?Math.min(100,t-last):16.7
 const active=motion(delta/1000)
 if(active||forceMove){
  if(still)renderer.phase=0
  still=false;clearTimeout(settleTimer)
 }
 if(!still&&last&&t-last<100)renderer.adapt(t-last)
 if(!still){
  if(!fpsT||t-last>140){fpsT=t;frames=0;rate=0}
  else if(t-fpsT>980){fpsT=t;frames=0}
  frames++
  if(t-fpsT>375)rate=Math.round((frames-1)*1000/(t-fpsT))
 }
 last=t;forceMove=false
 try{
  const target=face()
  renderer.draw(state.pos,target,fov(),still,state.exposure)
  const s=renderer.stats
  if(!still)pinLayout()
  if(t-lastLabel>225){updateLocation();lastLabel=t}
  if(!$('meter').hidden)$('meter').value=(still?'静止':rate>0?rate+' FPS':'移动中')+' · '+(s.tris/10000).toFixed(0)+' 万面'
  if(active||(still&&renderer.phase<renderer.samples))queue()
  else if(!still)settleTimer=setTimeout(settle,154)
 }catch(e){fail(e)}
}
function onSize(){
 if(!renderer||photo)return
 renderer.resize(innerWidth,innerHeight)
 if(state.mode==='orbit'&&state.initial)fitOrbit()
 if($('plan').open&&mapUI)mapUI.resize()
 change()
}


function menu(dialog){
 if(!state.ready||photo)return
 if($(dialog).open)return $(dialog).close()
 halt();stopDialogs();if(document.pointerLockElement)document.exitPointerLock()
 $(dialog).showModal()
}
function chooseArea(area){
 for(const b of $('tabs').children)pressed(b,b.dataset.name===area)
 for(const b of $('cards').children){
  b.hidden=area!=='全部'&&byId[b.dataset.place].area!==area
  b.setAttribute('aria-current',b.dataset.place===state.place?'true':'false')
 }
 $('cards').scrollTop=0
}
function setupPlaces(){
 for(const p of pins){
  const b=document.createElement('button')
  b.id='pin-'+p.id;b.className='pin';b.textContent=p.title
  b.onclick=()=>jump(p.id);b.hidden=true
  $('pins').append(b)
 }
 for(const area of ['全部',...new Set(catalog.map(p=>p.area))]){
  const b=document.createElement('button')
  b.textContent=area;b.dataset.name=area;b.onclick=()=>chooseArea(area)
  $('tabs').append(b)
 }
 for(const p of catalog){
  const b=document.createElement('button');b.dataset.place=p.id
  const label={walk:'步行',fly:'飞行',orbit:'鸟瞰'}[p.mode]
  b.title=p.title+' · '+label
  const image=thumbs[p.id]?'<img draggable="false" alt="" src="data:image/webp;base64,'+thumbs[p.id]+'">':'<div class="placeimg">'+p.title+'</div>'
  b.innerHTML=image+'<span>'+p.title+icon(p.mode==='orbit'?'sky':p.mode)+'</span>'
  b.onclick=()=>jump(p.id);$('cards').append(b)
 }
}
function openList(){
 chooseArea('全部');menu('list')
}
async function openMap(){
 menu('plan')
 if(!mapUI){
  if(!loadedMap)loadedMap=pict('campusMap')
  const image=await loadedMap
  mapUI=createMap({canvas:$('atlas'),image,places:pins,read:()=>state,go:jump,land})
 }
 if($('plan').open)mapUI.resize()
}
function setQuality(q){
 renderer.setQuality(q)
 const tag={fast:'流畅',auto:'自动',fine:'精致'}
 $('qTag').textContent=tag[q]
 for(const b of all('[data-q]'))pressed(b,b.dataset.q===q)
 $('qualityNote').textContent={fast:'减少远处小物件和反射，适合移动较慢的设备。',auto:'移动时自动调节分辨率，停下后细化画面。',fine:'远处保留更多细节，停下后增加采样，适合拍照。'}[q]
 change()
}
function setLight(warm){
 state.warm=warm;renderer.lighting(warm)
 for(const b of all('[data-sun]'))pressed(b,Number(b.dataset.sun)===Number(warm))
 change()
}
function resetOptions(){
 setQuality('fine');setLight(true);$('swipe').value=100;$('dragWorld').checked=false;$('swipe').oninput()
 $('exposure').value=100;$('exposure').oninput()
 $('sens').value=100;$('sens').oninput()
 $('rate').checked=false;$('rate').onchange()
 state.touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;modeUI()
}
async function full(){
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
  else note('浏览器未提供全屏功能，可以隐藏界面。')
 }catch(e){note('当前浏览器不支持全屏，请尝试 F11。')}
}
async function shot(){
 if(!state.ready||photo)return
 halt();photo=true;clearTimeout(settleTimer)
 const pos=state.pos.clone(),target=face().clone(),angle=fov(),scale=state.exposure
 note('正在保存清晰截图…',15000)
 await next()
 try{
  const r=renderer,w=innerWidth,h=innerHeight
  // Supersample directly from the scene, independently of the moving canvas resolution.
  const ratio=Math.min((r.lite?2210:3840)/Math.max(w,h),Math.sqrt((r.lite?2.65e6:9.6e6)/(w*h)))
  const a=Math.round(w*ratio),b=Math.round(h*ratio)
  const old=r.preset
  if(!r.lite)r.preset='fine'
  r.widthPx=a;r.heightPx=b;r.gl.setSize(a,b,false);r.focus.setSize(a,b);r.sum.setSize(a,b)
  r.phase=0;r.mark=null
  try{
   const n=r.lite?3:9
   for(let k=0;k<n;k++){await next();r.draw(pos,target,angle,true,scale)}
   const blob=await r.capture()
   if(!blob||blob.size<2048)throw Error('未取到画布')
   const link=document.createElement('a')
   const url=URL.createObjectURL(blob)
   link.href=url;link.download='香市中学_'+($('address').textContent||'校园')+'_'+a+'x'+b+'.png'
   link.click();setTimeout(()=>URL.revokeObjectURL(url),20000)
   note('已生成 '+a+' × '+b+' 截图')
  }finally{r.preset=old}
 }catch(e){
  note('浏览器未能保存截图，请检查下载权限。')
 }finally{photo=false;onSize()}
}
function switchLabels(){state.labels=!state.labels;modeUI();pinLayout()}
function reset(){
 if(state.place&&state.mode===byId[state.place].mode)jump(state.place)
 else jump('overview')
}
function keydown(e){
 if((e.code==='Escape'||e.key==='Escape')&&document.pointerLockElement===view){
  releaseLook();return
 }
 if(!state.ready||photo||e.altKey||e.ctrlKey||e.metaKey)return
 if(document.querySelector('dialog[open]'))return
 if(e.target?.matches?.('input,textarea'))return
 if(e.code==='Space'&&state.mode==='walk'){
  e.preventDefault();if(!e.repeat)leap();return
 }
 if(e.code==='Space'&&e.target?.matches?.('button'))return
 if(e.code==='Escape'){if(state.clean)clean(false);return}
 const action={
  Digit1:()=>enter('orbit'),Digit2:()=>enter('walk'),Digit3:()=>enter('fly'),
  KeyG:openList,KeyM:openMap,KeyR:reset,KeyF:full,KeyH:()=>clean(!state.clean),
  KeyB:switchLabels,KeyP:shot,Slash:()=>menu('manual'),F1:()=>menu('manual'),
  KeyL:follow,
  Equal:()=>zoom(.88),Minus:()=>zoom(1/.88)
 }
 if(action[e.code]){
  e.preventDefault()
  if(!e.repeat)action[e.code]()
  return
 }
 if(/^(ArrowUp|ArrowDown|ArrowLeft|ArrowRight|KeyA|KeyW|KeyS|KeyD|KeyQ|KeyE|ShiftLeft|ShiftRight|Space)$/.test(e.code)){
  e.preventDefault()
  if(!e.repeat){keys.add(e.code);change()}
 }
}
function pointers(){
 let lastTap=null
 const span=()=>{const [a,b]=[...fingers.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0}
 view.onpointerdown=e=>{
  if(!state.ready||photo)return
  reveal();view.focus({preventScroll:true})
  if(e.pointerType==='touch'&&!state.touch){state.touch=true;modeUI()}
  if(grabbed)return
  view.setPointerCapture(e.pointerId);view.classList.add('moving')
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,pan:e.button===2||e.shiftKey,time:performance.now(),multi:false})
  if(fingers.size>1)for(const f of fingers.values())f.multi=true
 }
 view.onpointermove=e=>{
  if(photo||grabbed)return
  const q=fingers.get(e.pointerId)
  if(!q)return
  const prev=span(),dx=e.clientX-q.x,dy=e.clientY-q.y
  q.x=e.clientX;q.y=e.clientY
  if(fingers.size>1){
   const now=span();if(prev>8&&now>8)zoom(prev/now)
  }else if(e.pointerType==='touch'&&state.mode!=='orbit'){
   if(!q.moved && Math.hypot(q.x-q.x0,q.y-q.y0)<2)return
   q.moved=true
   swipeCamera(dx,dy)
  }else steer(dx,dy,q.pan)
 }
 const release=e=>{
  const q=fingers.get(e.pointerId);fingers.delete(e.pointerId)
  if(!fingers.size)view.classList.remove('moving')
  if(q&&e.type==='pointerup'&&!q.multi&&!q.pan&&Math.hypot(q.x-q.x0,q.y-q.y0)<6&&performance.now()-q.time<370){
   if(e.pointerType==='mouse'&&e.button===0&&state.mode!=='orbit'&&!grabbed){
    lastTap=null;follow();return
   }
   if(lastTap&&performance.now()-lastTap.time<395&&Math.hypot(q.x-lastTap.x,q.y-lastTap.y)<28){
    lastTap=null;doubleTap(q.x,q.y)
   }else lastTap={...q,time:performance.now()}
  }
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(name,release)
 view.onwheel=e=>{e.preventDefault();if(state.ready&&!photo)zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1?.039:.00126),-.33,.33)))}
 view.oncontextmenu=e=>e.preventDefault()
 document.addEventListener('pointerlockchange',()=>{
  grabbed=document.pointerLockElement===view
  fingers.clear();view.classList.remove('moving');lastTap=null
  pointerUI();tips()
  if(grabbed){if(state.mode==='orbit'||document.querySelector('dialog[open]'))releaseLook();else note('移动鼠标转头，按 Esc 释放鼠标')}
  else{halt();change();$('info').classList.remove('show')}
 })
 document.addEventListener('pointerlockerror',lockHelp)
 document.addEventListener('mousemove',e=>{if(grabbed&&state.ready&&!photo&&(e.movementX||e.movementY)){
  const factor=clamp(innerHeight*.0022,.95,3.3)*sensitivity
  steer(-e.movementX*factor,-e.movementY*factor)
 }})
 const stick=$('stick')
 const update=e=>{
  if(!stick.hasPointerCapture(e.pointerId)||photo)return
  const d=stick.getBoundingClientRect(),r=d.width*.35
  let x=(e.clientX-d.x-d.width*.5)/r,y=(e.clientY-d.y-d.height*.5)/r
  let k=Math.max(1,Math.hypot(x,y));x/=k;y/=k
  joy.x=x;joy.y=-y;stick.firstElementChild.style.transform='translate('+x*r+'px,'+y*r+'px)';change()
 }
 stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);update(e)};stick.onpointermove=update
 const resetStick=()=>{stick.firstElementChild.style.transform='';joy.x=joy.y=0;change()}
 stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=resetStick
 for(const [name,value] of [['rise',1],['sink',-1]]){
  const b=$(name)
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);joy.z=value;change()}
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{joy.z=0;change()}
 }
}
function controls(){
 for(const mode of ['walk','fly','orbit'])button(mode,()=>enter(mode))
 button('places',openList);button('map',openMap);button('current',openList)
 button('look',follow)
 $('leap').onclick=e=>{if(!e.detail)leap()}
 $('leap').onpointerdown=e=>{e.preventDefault();leap()}
 const sw=$('swipe'),inv=$('dragWorld')
 sw.value=Math.round(swipeSpeed*100);inv.checked=dragWorld
 $('swVal').value=sw.value+'%'
 inv.onchange=sw.oninput=()=>{
  swipeSpeed=Number(sw.value)/100;dragWorld=inv.checked
  $('swVal').value=sw.value+'%'
  try{localStorage.setItem('xz.swipe',String(swipeSpeed));localStorage.setItem('xz.drag',String(dragWorld))}catch{}
 }
 $('sens').oninput=()=>{sensitivity=Number($('sens').value)/100;$('sValue').value=$('sens').value+'%'}
 button('full',full);button('shot',shot);button('hide',()=>clean(true));button('restore',()=>clean(false))
 button('help',()=>menu('manual'));button('brand',()=>jump('overview'))
 button('home',reset);button('labels',switchLabels);button('settings',()=>menu('tuning'))
 button('resetOptions',resetOptions)
 for(const b of all('[data-close]'))b.onclick=()=>b.closest('dialog').close()
 for(const dialog of all('dialog')){
  dialog.onclick=e=>{
   if(e.target!==dialog)return
   const bounds=dialog.getBoundingClientRect()
   if(e.clientX<bounds.x||e.clientX>bounds.right||e.clientY<bounds.y||e.clientY>bounds.bottom)dialog.close()
  }
  dialog.onclose=()=>{if(!document.querySelector('dialog[open]'))view.focus({preventScroll:true})}
 }
 for(const b of all('[data-q]'))b.onclick=()=>setQuality(b.dataset.q)
 for(const b of all('[data-sun]'))b.onclick=()=>setLight(b.dataset.sun==='1')
 $('rate').onchange=()=>{toggle('meter',$('rate').checked&&!state.clean);change()}
 $('touch').onchange=()=>{state.touch=$('touch').checked;halt();modeUI()}
 $('exposure').oninput=()=>{
  state.exposure=Number($('exposure').value)/100
  $('ev').value=$('exposure').value+'%';change()
 }
 window.addEventListener('keydown',keydown)
 window.addEventListener('pointermove',e=>{if(state.clean&&innerWidth-e.clientX<132&&innerHeight-e.clientY<125)reveal()})
 window.addEventListener('keyup',e=>{if(keys.delete(e.code))change()})
 window.addEventListener('blur',()=>{releaseLook();halt();change()})
 window.addEventListener('resize',onSize)
 document.addEventListener('visibilitychange',()=>{halt();if(!document.hidden)change()})
 document.addEventListener('fullscreenchange',()=>{
  $('full').innerHTML=icon(document.fullscreenElement?'exit':'full')
  $('full').title=document.fullscreenElement?'退出全屏 (F)':'进入全屏 (F)'
  $('full').setAttribute('aria-label',$('full').title)
 })
 if(!document.fullscreenEnabled)toggle('full',false)
 pointers()
}
function fail(e){
 console.error(e)
 state.ready=false;document.body.dataset.ready='error'
 $('loading').classList.remove('done');$('loading').hidden=false
 $('loadingText').textContent='三维加载失败，请重试或用系统浏览器打开。也可以先看校园相册。'
 $('progress').style.width='0'
 toggle('retry',true)
}
async function init(){
 button('retry',()=>location.reload())
 view.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(Error('图形设备暂停'))})
 const meter=x=>{$('progress').style.width=Math.round(x*100)+'%'}
 meter(.04)
 if(!window.WebGL2RenderingContext)throw Error('WebGL 2')
 const data=await load(x=>{meter(x);$('loadingText').textContent='首次载入约 23 MB，请稍候 · '+Math.round(x*100)+'%'})
 ground=data.ground
 $('loadingText').textContent='正在计算光影'
 renderer=new Renderer(view,data)
 renderer.resize(innerWidth,innerHeight)
 setupPlaces();fitOrbit()
 const dest=new URLSearchParams(location.search).get('place')
 state.ready=true
 jump(Object.prototype.hasOwnProperty.call(byId,dest)?dest:'gate2')
 setQuality('fine');setLight(true)
 const to=face()
 renderer.draw(state.pos,to,fov(),false,state.exposure)
 meter(.98)
 await next()
 renderer.draw(state.pos,face(),fov(),true,state.exposure)
 await next()
 state.ready=true;document.body.dataset.ready='true'
 modeUI();controls();view.focus({preventScroll:true})
 if(__DEV__)window.inspectWalk={state,renderer,jump,ground,land,enter,face,fov,change,modeUI,initMS:Math.round(performance.now()-initStart)}
 meter(1);$('loadingText').textContent='校园已就绪'
 $('loading').classList.add('done')
 if(state.place==='gate2')setTimeout(()=>newYearSky($('stage'),state),610)
 setTimeout(()=>{if(state.ready){$('loading').hidden=true;$('loading').querySelector('img').removeAttribute('src')}},600)
 still=true;queue()
}
init().catch(fail)

