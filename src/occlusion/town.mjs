// Contiguous triangle runs, sharing the source vertex and index buffers.
// Applies only to the opaque, non-instanced town, with one LOD for all distances.
// The original draw is the parent of any extra contiguous ranges. Hiding the
// source stream automatically hides those children for all cameras.
export function townRanges(stream,data,{chunk=384,bridge=2400,max=5}={}){
 if(data.id!==-3||data.pass||data.instances||data.range||data.nt<2*chunk)return
 if(stream.lanes.length!==1||chunk<1||max<1)return
 const first=stream.lanes[0].mesh
 const g=first.geometry,p=g.attributes.position.array,index=g.index.array
 if(!index||index.length!==3*data.nt)return
 const bins=[]
 const meshes=[first]
 // Bounds come from the decoded Float32 vertices. Include a rounding margin.
 for(let start=0;start<index.length;start+=3*chunk){
  const end=Math.min(index.length,start+3*chunk)
  let a=Infinity,b=Infinity,c=Infinity,A=-Infinity,B=-Infinity,C=-Infinity
  for(let j=start;j<end;j++){
   const k=index[j]*3,x=p[k],y=p[k+1],z=p[k+2]
   if(x<a)a=x;if(x>A)A=x;if(y<b)b=y;if(y>B)B=y;if(z<c)c=z;if(z>C)C=z
  }
  const box=g.boundingBox.clone()
  box.min.set(a-.015,b-.015,c-.015)
  box.max.set(A+.015,B+.015,C+.015)
  bins.push({box,start,end})
 }
 function rangeMesh(){
  const clone=new g.constructor()
  clone.attributes=g.attributes;clone.index=g.index
  clone.boundingBox=g.boundingBox;clone.boundingSphere=g.boundingSphere
  const mesh=new first.constructor(clone,first.material)
  mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.renderOrder=first.renderOrder
  first.add(mesh);meshes.push(mesh)
  return mesh
 }
 const starts=new Int32Array(bins.length),ends=new Int32Array(bins.length)
 return function update(view,occluded=null){
  if(!first.visible)return
  let len=0
  for(const bin of bins){
   if(!view.intersectsBox(bin.box)||(occluded&&occluded(bin.box)))continue
   if(len===0||bin.start-ends[len-1]>3*bridge)starts[len++]=bin.start
   ends[len-1]=bin.end
  }
  // Fill only short or cheapest gaps. A merge can restore invisible faces,
  // never discard any visible face or draw the same face twice.
  while(len>max){
   let k=1,best=Infinity
   for(let j=1;j<len;j++){
    const gap=starts[j]-ends[j-1]
    if(gap<best){k=j;best=gap}
   }
   for(let j=k;j<len;j++){
    ends[j-1]=ends[j]
    if(j+1<len)starts[j]=starts[j+1]
   }
   len--
  }
  for(let j=0;j<len;j++){
   const mesh=meshes[j]||rangeMesh()
   mesh.geometry.setDrawRange(starts[j],ends[j]-starts[j]);mesh.visible=true
  }
  for(let j=len;j<meshes.length;j++)meshes[j].visible=false
 }
}


