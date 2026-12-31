// Use only axis-aligned, non-instanced opaque quads present
// in every LOD. A projected bounding box must fit behind one intact rectangle.
export function rectangles(stone,minArea=6){
 const out=[]
 for(const data of stone){
  if(data.id!==-1||data.instances||data.pass||!data.g.index)continue
  const f=data.g.index.array,p=data.g.attributes.position.array
  const count=data.range?data.range[0]:f.length
  for(let i=0;i+5<count;i+=3){
   if(f[i]!==f[i+3]||f[i+2]!==f[i+4])continue
   const a=3*f[i],b=3*f[i+1],c=3*f[i+2],d=3*f[i+5]
   // Diagonal must span both nonzero extents. The other corners must
   // be the two complementary pairs, sharing precisely that diagonal.
   let w=-1
   if(p[a]===p[b]&&p[a]===p[c]&&p[a]===p[d])w=0
   else if(p[a+1]===p[b+1]&&p[a+1]===p[c+1]&&p[a+1]===p[d+1])w=1
   else if(p[a+2]===p[b+2]&&p[a+2]===p[c+2]&&p[a+2]===p[d+2])w=2
   if(w===-1)continue
   const u=(w+1)%3,v=(w+2)%3
   const x=p[a+u],y=p[a+v],X=p[c+u],Y=p[c+v]
   const area=Math.abs((X-x)*(Y-y))
   if(area<minArea||Math.abs(X-x)<.75||Math.abs(Y-y)<.75)continue
   if(!((p[b+u]===x&&p[b+v]===Y&&p[d+u]===X&&p[d+v]===y)||
        (p[b+u]===X&&p[b+v]===y&&p[d+u]===x&&p[d+v]===Y)))continue
   const box=data.g.boundingBox.clone()
   box.min.set(Math.min(p[a],p[c]),Math.min(p[a+1],p[c+1]),Math.min(p[a+2],p[c+2]))
   box.max.set(Math.max(p[a],p[c]),Math.max(p[a+1],p[c+1]),Math.max(p[a+2],p[c+2]))
   out.push({w,u,v,z:p[a+w],x:Math.min(x,X),y:Math.min(y,Y),X:Math.max(x,X),Y:Math.max(y,Y),box,area,data,offset:i,ratio:0})
   i+=3
  }
 }
 return out
}
export function mask(walls,camera,view,max=80){
 const e=camera.position.toArray(),p=camera.matrixWorldInverse.elements
 const candidates=[],scored=[]
 const f=[-p[2],-p[6],-p[10]]
 for(const q of walls){
  const {w,u,v,x,y,X,Y}=q
  const h=q.z-e[w],ax=Math.abs(h)
  if(ax<.25||ax>140)continue
  const du=Math.max(0,x-e[u],e[u]-X),dv=Math.max(0,y-e[v],e[v]-Y)
  const d2=du*du+dv*dv+ax*ax
  const ratio=q.area*ax/(d2*Math.sqrt(d2))
  if(ratio<.003||!view.intersectsBox(q.box))continue
  q.ratio=ratio;scored.push(q)
 }
 scored.sort((a,b)=>b.ratio-a.ratio)
 for(let j=0;j<Math.min(max,scored.length);j++){
  const q=scored[j],{w,u,v,x,y,X,Y,ratio}=q
  const h=q.z-e[w],ax=Math.abs(h)
  const depth=f[w]*h+Math.min(f[u]*(x-e[u]),f[u]*(X-e[u]))+Math.min(f[v]*(y-e[v]),f[v]*(Y-e[v]))
  // Keep 2.5% relative depth separation plus 3 cm at the wall. This is
  // over 10 depth24 units even at near=.095 and far=3600.
  candidates.push({w,u,v,s:h<0?-1:1,h:ax,plane:q,n:ax*1.025+.03,x:(x+.015-e[u])/ax,y:(y+.015-e[v])/ax,X:(X-.015-e[u])/ax,Y:(Y-.015-e[v])/ax,depth,ratio})
 }


 const count=candidates.length
 for(const q of candidates){
  // Each edge defines an eye-relative half-space. Shrink the wall by
  // 15 mm plus a half milliradian, and expand the tested box by 10 mm.
  const guard=.0005
  q.mx=guard*Math.sqrt(1+q.x*q.x);q.mX=guard*Math.sqrt(1+q.X*q.X)
  q.my=guard*Math.sqrt(1+q.y*q.y);q.mY=guard*Math.sqrt(1+q.Y*q.Y)
 }
 const low=[0,0,0],high=[0,0,0]
 function hidden(box){
  const a=box.min,b=box.max
  low[0]=a.x-e[0]-.01;low[1]=a.y-e[1]-.01;low[2]=a.z-e[2]-.01
  high[0]=b.x-e[0]+.01;high[1]=b.y-e[1]+.01;high[2]=b.z-e[2]+.01
  const r=Math.max(-low[0],high[0])+Math.max(-low[1],high[1])+Math.max(-low[2],high[2])
  for(let j=0;j<count;j++){
   const q=candidates[j],w=q.w
   const n=q.s>0?low[w]:-high[w]
   if(n<q.n)continue
   const l=q.s>0?high[w]:-low[w]
   if(low[q.u]<(q.x<0?n:l)*q.x+q.mx*r||high[q.u]>(q.X<0?l:n)*q.X-q.mX*r||
      low[q.v]<(q.y<0?n:l)*q.y+q.my*r||high[q.v]>(q.Y<0?l:n)*q.Y-q.mY*r)continue
   // If the wall crosses the near clip, the ray to the nearest corner
   // must still hit the wall strictly in front of the near plane.
   if(q.depth<camera.near+.02){
    const depth=(f[0]>0?low[0]:high[0])*f[0]+(f[1]>0?low[1]:high[1])*f[1]+(f[2]>0?low[2]:high[2])*f[2]
    if(depth*q.h<l*(camera.near+.02))continue
   }
   return q.plane
  }
  return false
 }
 hidden.count=count
 return hidden
}



