import * as T from 'three'
import {createGround} from './ground/ground.mjs'

import {gunzipSync} from 'three/examples/jsm/libs/fflate.module.js'
function chunk(path){
 const el=document.getElementById('embedded-'+path)
 if(!el)throw Error('未能载入'+path)
 const data=el.textContent
 if(path!=='campusMap.webp')el.remove()
 return data
}
async function decompress(id){
 const encoded=chunk(id+(id.endsWith('.bin')?'':'.bin'))
 const raw=atob(encoded),z=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)z[i]=raw.charCodeAt(i)
 if(window.DecompressionStream && Blob.prototype.stream){
  const stream=new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))
  return await new Response(stream).arrayBuffer()
 }
 return gunzipSync(z).buffer
}
export async function pict(id){
 const img=new Image()
 const ready=new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject})
 img.src='data:image/webp;base64,'+chunk(id.replace(/^a-/,'')+'.webp')
 await ready
 return img
}
async function texture([id,fmt]){
 const img=await pict('a-'+id,fmt)
 const t=new T.Texture(img)
 t.name=id
 if(id!=='atlas'&&id!=='canopy')t.wrapS=T.RepeatWrapping
 if(id==='stone'||id==='soil')t.wrapT=T.RepeatWrapping
 t.anisotropy=4
 t.minFilter=T.LinearMipmapLinearFilter
 t.magFilter=T.LinearFilter
 t.needsUpdate=true
 return [id,t]
}
const vec=(x,y,z)=>new T.Vector3(x,y,z)
function unpack(buffer,info){
 const [id,off,n,m,origin,span,flags,range,instances]=info
 let at=off
 const g=new T.BufferGeometry()
 const pos=new Float32Array(n*3)
 for(let k=0;k<3;k++){
  let stream=new Uint16Array(buffer,at,n),d=span[k]/65535,a=origin[k],sum=0
  for(let i=0;i<n;i++){
   sum=(sum+stream[i])&65535
   pos[3*i+k]=a+d*sum
  }
  at+=n*2
 }
 g.setAttribute('position',new T.BufferAttribute(pos,3))
 if(flags&1){
  const uv=new Uint16Array(n*2)
  for(let k=0;k<2;k++){
   const s=new Uint16Array(buffer,at,n)
   let tot=0
   for(let i=0;i<n;i++){tot=(tot+s[i])&65535;uv[2*i+k]=tot}
   at+=n*2
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2,true))
 }
 const paint=new Uint8Array(n*4)
 for(let j=0;j<4;j++){
  const s=new Uint8Array(buffer,at,n)
  for(let i=0;i<n;i++)paint[4*i+j]=s[i]
  at+=n
 }
 g.setAttribute('paint',new T.BufferAttribute(paint,4,true))
 g.setAttribute('ao',new T.BufferAttribute(new Uint8Array(buffer,at,n),1,true))
 at+=n
 if(flags&2){
  const norm=new Int8Array(3*n)
  for(let j=0;j<3;j++){
   const s=new Int8Array(buffer,at,n)
   for(let i=0;i<n;i++)norm[3*i+j]=s[i]
   at+=n
  }
  g.setAttribute('soft',new T.BufferAttribute(norm,3,true))
 }
 at=(at+3)&~3
 const idx=n<65535?new Uint16Array(buffer,at,m*3):new Uint32Array(buffer,at,m*3)
 for(let i=1;i<idx.length;i++)idx[i]+=idx[i-1]
 at+=idx.byteLength
 g.setIndex(new T.BufferAttribute(idx,1))
 const lo=vec(...origin),size=vec(...span),hi=lo.clone().add(size)
 g.boundingBox=new T.Box3(lo,hi)
 g.boundingSphere=new T.Sphere(lo.clone().addScaledVector(size,.5),size.length()*.5+.001)
 return {g,id,range,instances,pass:flags>>2,nt:m,bytes:at}
}
export async function load(progress){

 const ground=createGround()
 const meta=JSON.parse(new TextDecoder().decode(await decompress('scene')))
 const maps=Promise.all(meta.textures.map(texture))
 const land=decompress('ground').then(data=>ground.load(data))
 const garden=meta.garden
 const stone=[],trees=new Map(),chunks=meta.parts
 let total=0
 const jobs=[]
 function start(i){if(i<chunks.length)jobs[i]=decompress(chunks[i][0]).catch(error=>({error}))}
 for(let i=0;i<5;i++)start(i)
 for(let index=0;index<chunks.length;index++){
  const [key,list]=chunks[index]
  const buf=await jobs[index];jobs[index]=null;if(buf.error)throw buf.error;start(index+5)
  let end=0
  for(const rec of list){
   const o=unpack(buf,rec)
   if(o.id>=0)trees.set(o.id,o);else stone.push(o)
   end=o.bytes
   total+=o.nt
  }
  if(buf.byteLength-end>3)throw Error('数据段未读完 '+key)
  progress((index+1)/chunks.length*.8+.09)
 }
 await land
 const textures=Object.fromEntries(await maps)
 if(!ground.ready||!stone.length||!trees.size)throw Error('校园模型载入不完整')
 progress(.92)
 return {stone,trees,garden,ground,textures,total}
}
