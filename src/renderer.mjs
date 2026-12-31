import * as T from 'three'
import {townRanges} from './occlusion/town.mjs'
import {rectangles,mask} from './occlusion/walls.mjs'
import {vs,fs,depthFS,skyVS,skyFS} from './shaders.mjs'
import {screenVS,composeFS,passFS} from './post.mjs'
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const M=()=>new T.Matrix4(),U=value=>({value}),clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const angle=Math.PI/180,center=V(46,207,6)
function target(w=1,h=w,depth=false,compare=false){
 let dt
 if(depth){
  dt=new T.DepthTexture(w,h,T.UnsignedIntType)
  if(compare){
   dt.compareFunction=T.LessEqualCompare
   dt.magFilter=T.LinearFilter
   dt.minFilter=T.LinearFilter
  }
 }
 return new T.WebGLRenderTarget(w,h,{depthBuffer:depth,depthTexture:dt||null,stencilBuffer:false,
  generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
}
function shader(vertexShader,fragmentShader,uniforms,extras={}){
 const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,side:T.DoubleSide,forceSinglePass:true,...extras})
 mat.defaultAttributeValues.soft=[0,0,0]
 return mat
}
function quad(material){
 const sc=new T.Scene(),p=new T.Mesh(new T.PlaneGeometry(2,2),material)
 p.frustumCulled=false
 sc.add(p);return sc
}
function transform(a){
 if(!a)return M()
 return M().set(...a,0,0,0,1)
}
function geometry(src){
 const g=new T.BufferGeometry()
 g.attributes=src.attributes;g.index=src.index
 g.boundingBox=src.boundingBox;g.boundingSphere=src.boundingSphere
 return g
}
// Share attribute buffers across the draw ranges. At most three matrix streams per grove.
// Matrix updates are skipped if the LOD, instance order and visible count did not change.
class Stream{
 constructor(scene,pool,mats,instanced,forest=false){
  const n=mats.length
  this.forest=forest
  this.inst=instanced
  this.slots=[]
  this.transforms=new Float32Array(n*16)
  this.nodes=[]
  this.planes=new T.Box3()
  this.sphere=new T.Sphere()
  const lanes=new Map()
  const bounds=new T.Box3()
  for(const row of pool){
   const key=row.data.g.uuid+':'+row.start+':'+row.count
   if(row.count===0){this.slots.push(null);continue}
   if(lanes.has(key)){this.slots.push(lanes.get(key));continue}
   const g=geometry(row.data.g)
   bounds.union(g.boundingBox)
   g.setDrawRange(row.start,row.count)
   const mesh=instanced?new T.InstancedMesh(g,row.mat,n):new T.Mesh(g,row.mat)
   mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.visible=false
   mesh.renderOrder=forest?2:row.data.id===-3?3:0
   if(instanced)mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   scene.add(mesh)
   const lane={mesh,count:0,dirty:false,ids:new Int32Array(n).fill(-1)}
   this.slots.push(lane);lanes.set(key,lane)
  }
  this.lanes=[...lanes.values()]
  for(let i=0;i<n;i++){
   const m=transform(mats[i]);m.toArray(this.transforms,i*16)
   const box=bounds.clone().applyMatrix4(m)
   this.nodes.push({box,id:i,prev:-1})
   this.planes.union(box)
  }
  this.planes.getBoundingSphere(this.sphere)
  this.active=false
 }
 hide(){
  if(!this.active)return
  for(const lane of this.lanes)lane.mesh.visible=false
  this.active=false
 }
 begin(){
  this.active=true
  for(const lane of this.lanes){lane.count=0;lane.dirty=false}
 }
 insert(n,level){
  const lane=this.slots[level]
  if(!lane)return
  const idx=lane.count++
  if(this.inst&&lane.ids[idx]!==n.id){
   const array=lane.mesh.instanceMatrix.array
   for(let j=0;j<16;j++)array[idx*16+j]=this.transforms[n.id*16+j]
   lane.ids[idx]=n.id;lane.dirty=true
  }
 }
 end(){
  for(const lane of this.lanes){
   lane.mesh.visible=lane.count>0
   if(this.inst&&lane.count>0){
    lane.mesh.count=lane.count
    if(lane.dirty)lane.mesh.instanceMatrix.needsUpdate=true
   }
  }
 }
}
function limits(cls){
 // metres to near, middle and final disappearance; measured from the real object bounds
 return [[4.5,12,53],[4,19,1150],[22,77,1100],[16,46,1080],[10,31,460],[3.2,7.4,18],[10,44,610],[38,114,1500]][cls]
}
export class Renderer{
 constructor(canvas,assets){
  const r=this.gl=new T.WebGLRenderer({canvas,antialias:false,alpha:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false})
  r.autoClear=false;r.info.autoReset=false
  r.debug.onShaderError=(gl,prog,v,f)=>{
   this.broken=true
   console.error(gl.getProgramInfoLog(prog),gl.getShaderInfoLog(v),gl.getShaderInfoLog(f))
  }
  this.canvas=canvas
  this.scene=new T.Scene()
  this.scene.matrixWorldAutoUpdate=false
  const context=r.getContext(),gpu=context.getExtension('WEBGL_debug_renderer_info')
  const desc=gpu?context.getParameter(gpu.UNMASKED_RENDERER_WEBGL):''
  this.software=/swiftshader|llvmpipe|software|basic render/i.test(desc)
  this.phone=/Android|iPhone|iPad/i.test(navigator.userAgent)||navigator.deviceMemory<4
  this.integrated=/intel|iris|radeon\s*(?:tm)?\s*graphics/i.test(desc)
  this.lite=this.phone||this.software
  this.fastGPU=!this.lite&&!this.integrated&&/GeForce RTX|Radeon RX|Apple M[2-9]/i.test(desc)
  this.waters=assets.stone.filter(s=>s.pass===2).map(s=>s.g.boundingBox)
  this.preset='fine';this.scale=this.lite?.72:this.integrated?.88:1
  this.camera=new T.PerspectiveCamera(48,1,.08,2700)
  this.camera.up.set(0,0,1)
  this.frustum=new T.Frustum()
  this.viewProj=M()
  const high=this.lite?2048:4096,near=this.lite?1024:2048
  this.full=target(high,high,true,true);this.close=target(near,near,true,true)
  this.motion=target(2,2,true);this.focus=target(2,2,true);this.sum=target(2)
  this.reflect=target(2,2,true)
  this.time=0;this.phase=0;this.mark=null
  const t=assets.textures
  for(const texture of Object.values(t))texture.anisotropy=Math.min(r.capabilities.getMaxAnisotropy(),this.lite?2:4)
  this.u={
   stone:U(t.stone),soil:U(t.soil),daylight:U(t.day),evening:U(t.late),
   sprigs:U(t.atlas),clusters:U(t.canopy),skyMatrix:U(M()),
   sun:U(V()),skyRot:U(0),gold:U(0),brightness:U(1.045),quality:U(1),
   fullShadow:U(this.full.depthTexture),nearShadow:U(this.close.depthTexture),
   nearVP:U(M()),fullVP:U(M()),localShadow:U(0),
   steps:U(new T.Vector4(832/high,1.093/high,116/near,1.121/near)),
   mirror:U(0),waterZ:U(-100),waterImage:U(null),waterVP:U(M())
  }
  this.sky=quad(shader(skyVS,skyFS,this.u,{depthTest:false,depthWrite:false}))
  this.depth=shader(vs,depthFS,{sprigs:this.u.sprigs,clusters:this.u.clusters},{colorWrite:false})
  this.post={
   frame:U(null),depth:U(null),clipZ:U(new T.Vector2()),proj:U(new T.Vector2()),
   pixel:U(new T.Vector2()),settle:U(0),detail:U(1),opacity:U(1),pass:U(0)
  }
  this.composite=quad(shader(screenVS,composeFS,this.post,{depthTest:false,depthWrite:false,transparent:true}))
  this.present=quad(shader(screenVS,passFS,{sampleMap:U(this.sum.texture)},{depthTest:false,depthWrite:false}))
  this.staticMat=shader(vs,fs,this.u)
  this.glassMat=shader(vs,fs,this.u,{transparent:true,depthWrite:false})
  this.poolMat=shader(vs,fs,this.u,{transparent:true,depthWrite:true})
  this.forestMat=shader(vs,fs,this.u)
  this.list=[];this.canLand=[]
  this.walls=rectangles(assets.stone)
  for(const data of assets.stone){
   const mat=[this.staticMat,this.glassMat,this.poolMat][data.pass]
   const counts=data.range||Array(4).fill(data.nt*3)
   const pool=counts.map((count,j)=>({data,mat,count,start:data.id===-2?(j===3?counts[0]+counts[2]:j===2?counts[0]:0):0}))
   const stream=new Stream(this.scene,pool,data.instances||[null],!!data.instances)
   stream.outside=data.id===-3
   if(stream.outside)stream.town=townRanges(stream,data)
   stream.pass=data.pass
   this.list.push(stream)
   if(!data.pass&&!stream.outside)this.canLand.push(stream)
  }
  for(const [[a,b,c,cls],mats] of assets.garden){
   const pool=[a,b,c].map(i=>{
    const data=assets.trees.get(i)
    return {data,mat:this.forestMat,count:data.nt*3,start:0}
   })
   const stream=new Stream(this.scene,pool,mats,true,true)
   stream.cls=cls;stream.reach=limits(cls)
   this.list.push(stream)
  }
  this.scene.updateMatrixWorld(true)
  this.lighting(false)
  this.setQuality('fine')
 }
 get strength(){return this.preset==='fine'?2:this.preset==='fast'||this.lite?0:1}
 setQuality(preset){
  this.preset=preset;this.frameCost=[]
  this.scale=preset==='fast'?.72:preset==='fine'?1.14:this.lite?.72:this.integrated?.86:1.
  this.mark=null;this.dirty=true;this.phase=0
  if(this.width)this.resize(this.width,this.height)
 }
 lighting(warm){
  const u=this.u
  const az=warm?-132:39.5,el=warm?21.2:47.8125,a=az*angle,e=el*angle
  u.sun.value.set(Math.cos(a)*Math.cos(e),Math.sin(a)*Math.cos(e),Math.sin(e))
  u.skyRot.value=(az+(warm?37.3535:34.18945))*angle
  u.gold.value=warm?1:0
  this.dirty=true;this.mark=null;this.phase=0
 }
 resize(w,h){
  this.width=w;this.height=h
  const quality=this.strength
  const cap=quality===0?1.81e6:quality===1?4.34e6:9.61e6
  const dpr=Math.min(Math.sqrt(cap/(w*h)),Math.max(devicePixelRatio,quality===0?1:quality===1?1.17:1.42))
  this.widthPx=Math.round(w*dpr)
  this.heightPx=Math.round(h*dpr)
  this.gl.setSize(this.widthPx,this.heightPx,false)
  this.focus.setSize(this.widthPx,this.heightPx)
  this.sum.setSize(this.widthPx,this.heightPx)
  this.motionSize();this.phase=0
 }
 motionSize(){
  const px=this.strength===0?1.22e6:this.strength===1?(this.fastGPU?3.77e6:2.08e6):this.fastGPU?7.24e6:3.82e6
  const ms=(this.strength===2&&!this.lite||this.fastGPU&&this.strength===1&&this.scale>=.9)?Math.min(this.gl.capabilities.maxSamples,4):0
  if(ms!==this.motion.samples){
   this.motion.dispose();this.motion.samples=ms
  }
  const ratio=Math.min(this.scale,Math.sqrt(px/(this.width*this.height)))
  this.motion.setSize(Math.round(this.width*ratio),Math.round(this.height*ratio))
 }
 adapt(delta){
  if(this.preset!=='auto'||delta>120||delta<=.01)return
  const times=this.frameCost;times.push(delta)
  if(times.length<28)return
  times.sort((a,b)=>a-b)
  const med=times[14];times.length=0
  const old=this.scale
  if(med>26)this.scale=clamp(old-.16,.59,1.)
  else if(med<17.35)this.scale=clamp(old+.08,.59,1.)
  if(Math.abs(old-this.scale)>.04)this.motionSize()
 }
 cull(camera,ref,mode){
  // 0 main, 1 distant cached sun, 2 local cached sun, 3 reflection.
  this.viewProj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const view=this.frustum.setFromProjectionMatrix(this.viewProj)
  const global=mode===1,local=mode===2,mirror=mode===3
  const blocked=mode===0&&this.walls&&camera.position.z<45?mask(this.walls,camera,view):null
  const quality=this.strength
  const q=(quality===0?.61:quality===1?1:1.42)*(mirror?.635:1)
  const far=global||local
  const relief=quality>0
  for(const s of this.list){
   if((far&&(s.pass||(local&&(s.outside||s.cls===1))))||(mirror&&s.pass===2)||!view.intersectsBox(s.planes)){
    s.hide();continue
   }
   if(local&&s.planes.distanceToPoint(ref)>120){s.hide();continue}
   if(mirror&&s.planes.distanceToPoint(ref)>224){s.hide();continue}
   s.begin()
   for(const n of s.nodes){
    if(s.nodes.length>1&&!view.intersectsBox(n.box))continue
    const d=global?800:n.box.distanceToPoint(ref)
    let lvl
    if(s.forest){
     const [near,mid,horizon]=s.reach
     const inside=s.cls!==1
     if(d>horizon&&(!global||s.cls===5))continue
     if(global)lvl=((s.cls===2||s.cls===7)&&relief)?1:0
     else if(local)lvl=d<near*.85*q&&inside?2:d<mid*q?1:0
     else{
      const mult=(inside?q:Math.min(1,q))
      lvl=d<near*mult+(n.prev===2?1.4:0)?2:d<mid*mult+(n.prev>0?3:0)?1:0
      if(s.cls===1&&lvl>1)lvl=1
     }
    }else if(global)lvl=0
    else{
     lvl=d<29*q+(n.prev===3?2:0)?3:d<68*q+(n.prev>=2?3:0)?2:d<159*q+(n.prev>=1?8:0)?1:0
     if(local&&lvl>2&&d>18)lvl=2
     if(mirror&&lvl>2)lvl=2
    }
    if(mode===0)n.prev=lvl
    if(blocked&&!s.forest&&!s.outside&&blocked(n.box))continue
    s.insert(n,lvl)
   }
   s.end()
   if(s.town)s.town(view)
  }
 }
 displayCamera(pos,to,fov,offset=[0,0],w=this.widthPx,h=this.heightPx){
  const c=this.camera
  c.position.copy(pos);c.fov=fov;c.lookAt(to)
  c.near=clamp((pos.z-27)*.033,.095,13.5)
  c.far=3600;c.aspect=w/h
  c.setViewOffset(w,h,offset[0],offset[1],w,h)
  c.updateMatrixWorld(true)
  return c
 }
 shade(pos,near){
  const u=this.u,r=this.gl,focus=near?pos:center,radius=near?58:416
  const cam=new T.OrthographicCamera(-radius,radius,radius,-radius,1,1460)
  cam.up.set(0,0,1);cam.position.copy(focus).addScaledVector(u.sun.value,670)
  cam.lookAt(focus);cam.updateMatrixWorld(true)
  this.cull(cam,focus,near?2:1)
  ;(near?u.nearVP:u.fullVP).value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  this.scene.overrideMaterial=this.depth
  r.setRenderTarget(near?this.close:this.full);r.clear();r.render(this.scene,cam)
  r.setRenderTarget(null);this.scene.overrideMaterial=null
  if(near)this.mark=pos.clone()
  else this.dirty=false
 }
 setSky(c){
  this.u.skyMatrix.value.copy(c.matrixWorld).setPosition(0,0,0).multiply(c.projectionMatrixInverse)
 }
 mirrorHeight(pos){
  const {x,y,z}=pos
  if(z>24||z<-.2)return -100
  if(x>94&&x<202&&y>40&&y<96&&z>.61)return .365
  if(x>23&&x<56&&y>417&&y<461)return -.729
  if(x>11&&x<70&&y>321&&y<352&&z>3.4&&z<9.9)return 3.174
  if(x>-50&&x<-27&&y>13&&y<31&&z>.7)return .341
  return -100
 }
 reflection(cam,settled){
  const r=this.gl,u=this.u,buf=this.reflect
  const mirror=cam.clone();const v=cam.getWorldDirection(V())
  mirror.position.z=2*u.waterZ.value-cam.position.z
  v.z=-v.z;mirror.lookAt(v.add(mirror.position));mirror.updateMatrixWorld(true)
  u.waterVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  u.waterImage.value=null
  u.mirror.value=1;this.setSky(mirror)
  const resolution=settled?(this.strength===2?1.43:1.):this.strength===2?.82:.56
  const dpr=Math.min(resolution,(settled?this.strength===2?2850:1920:1420)/Math.max(this.width,this.height))
  buf.setSize(Math.round(this.width*dpr),Math.round(this.height*dpr))
  this.cull(mirror,cam.position,3)
  r.setRenderTarget(buf);r.clear();r.render(this.sky,mirror);r.render(this.scene,mirror)
  r.setRenderTarget(null)
  u.waterImage.value=buf.texture;u.mirror.value=0
 }
 draw(pos,to,fov,settled=false,exposure=1){
  const r=this.gl,u=this.u
  r.info.reset()
  if(!settled)this.phase=0
  const buffer=settled?this.focus:this.motion
  const w=buffer.width,h=buffer.height
  let frame=settled?this.phase:0
  const jitter=[[0,0],[-.25,.27],[.27,-.25],[.39,.39],[-.396,-.4],[-.428,.034],[.31,.056],[.037,-.391],[.06,.43],[.457,-.441],[-.467,.426],[.13,-.174]]
  const camera=this.displayCamera(pos,to,fov,jitter[frame%jitter.length],w,h)
  const q=this.strength,close=pos.z<55&&(q>0||settled&&!this.software)
  u.brightness.value=exposure
  u.quality.value=q>0||settled?1.:.44
  if(this.dirty)this.shade(pos,false)
  if(close&&(!this.mark||this.mark.distanceToSquared(pos)>14*14))this.shade(pos,true)
  u.nearShadow.value=close?this.close.depthTexture:this.full.depthTexture
  u.localShadow.value=close?1.:0.
  const reflect=q>0&&(settled||q===2||this.fastGPU&&this.scale>.75)
  if(frame===0){
   u.waterZ.value=reflect?this.mirrorHeight(pos):-100.
   if(u.waterZ.value>-40.){
    this.viewProj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.viewProj)
    if(this.waters.some(box=>this.frustum.intersectsBox(box)))this.reflection(camera,settled)
    else u.waterZ.value=-100.
   }
  }
  this.setSky(camera)
  const post=this.post
  if(frame===0)this.cull(camera,pos,0)
  const before=r.info.render.triangles
  r.setRenderTarget(buffer);r.clear()
  r.render(this.sky,camera);r.render(this.scene,camera)
  this.stats={tris:r.info.render.triangles-before,calls:r.info.render.calls,pixels:w*h,scale:this.scale,frame}
  post.frame.value=buffer.texture;post.depth.value=buffer.depthTexture
  post.clipZ.value.set(camera.near,camera.far)
  post.proj.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
  post.pixel.value.set(1/w,1/h);post.opacity.value=1/(frame+1)
  post.settle.value=settled?1:0;post.detail.value=settled?(q>0?1.:0.):buffer.samples>0?2.:0.;post.pass.value=frame
  r.setRenderTarget(settled?this.sum:null)
  if(!frame)r.clear()
  r.render(this.composite,camera)
  if(settled){
   r.setRenderTarget(null);r.render(this.present,camera)
   this.phase++
  }
  if(this.broken)throw Error('显卡未能编译着色器，请检查浏览器图形加速。')
 }
 get samples(){return this.strength===0?2:this.strength===1?6:11}
 ray(x,y){
  const a=V(x/this.width*2-1,1-y/this.height*2,.1).unproject(this.camera)
  return a.sub(this.camera.position).normalize()
 }
 pick(x,y){
  const rc=new T.Raycaster(this.camera.position,this.ray(x,y),.075,2410)
  const targets=[]
  for(const s of this.canLand){
   if(!s.active||!rc.ray.intersectsBox(s.planes))continue
   for(const lane of s.lanes)if(lane.mesh.visible){
    if(s.inst)lane.mesh.boundingSphere=s.sphere
    targets.push(lane.mesh)
   }
  }
  const hits=rc.intersectObjects(targets,false)
  return hits.length?hits[0].point:null
 }
 capture(){
  // Use the final accumulated frame. Read synchronously so preserveDrawingBuffer can remain disabled.
  const r=this.gl
  r.setRenderTarget(null);r.render(this.present,this.camera)
  return new Promise(ok=>this.canvas.toBlob(ok,'image/png'))
 }
}
