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
