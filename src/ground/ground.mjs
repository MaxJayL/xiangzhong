/**
 * Three-dimensional foot placement for the Xiangshi campus. World units are
 * metres, Z up. No dependency on THREE, a physics engine or the renderer.
 *
 * const g = createGround()
 * await g.load(groundBytes)                 // Uint8Array, ArrayBuffer or URL
 * g.snap(camera.position)                   // enter walk mode or teleport
 * if (!g.trySnap(eye,36)) return          // keep flying; no local landing
 * g.jump()                                  // start a grounded jump
 * g.move(camera.position, {x:dx,y:dy}, dt)  // world displacement, dt in seconds
 * g.reset()                                 // forget the current floor for flight
 *
 * snap/move update and return a THREE.Vector3-like eye in place. When passed
 * arrays they return new [x,y,z] arrays. Supplying zero displacement while
 * g.settling is true advances jumps and settles the stair transition.
 * Before loading succeeds, snap is a no-op and move preserves eye altitude.
 */
const EMPTY = Number.NaN
const finite = Number.isFinite
const clamp = (v,a,b) => Math.min(b, Math.max(a,v))
const isList = x => Array.isArray(x) || ArrayBuffer.isView(x)
const readX = p => p.x ?? p[0]
const readY = p => p.y ?? p[1]
const readZ = p => p.z ?? p[2]
function put(p,x,y,z) {
  if (isList(p)) return [x,y,z]
  if (typeof p.set === 'function') p.set(x,y,z)
  else {p.x=x; p.y=y; p.z=z}
  return p
}

function decode(input) {
  let b = ArrayBuffer.isView(input)
    ? new Uint8Array(input.buffer,input.byteOffset,input.byteLength) : new Uint8Array(input)
  if (b.byteOffset & 3) b=b.slice()
  if (b.byteLength<64) throw new Error('可步行范围文件过短')
  const h=new Int32Array(b.buffer,b.byteOffset,16)
  const [magic,version,nx,ny,t,mm,x0,y0,nruns,nrows,step]=h
  if (magic!==0x32475358 || (version<2 || version>4) || t!==128 || nx%t || ny%t ||
      nx<=0 || ny<=0 || mm<=0 || nruns<=0 || step<=0 || nrows!==nx/t*ny+1 ||
      b.byteLength!==64+4*(nruns+nrows)) throw new Error('可步行范围版本或长度不匹配')
  const rows=new Uint32Array(b.buffer,b.byteOffset+64,nrows)
  const spans=new Uint32Array(b.buffer,b.byteOffset+64+4*nrows,nruns)
  if (rows[0]!==0 || rows[nrows-1]!==nruns) throw new Error('可步行范围索引不完整')
  for(let i=1;i<nrows;i++) if(rows[i]<rows[i-1]) throw new Error("可步行范围索引顺序错误")
  return {version,nx,ny,cols:nx/t,mm,x0:x0/1000,y0:y0/1000,cell:mm/1000,inv:1000/mm,step,rows,spans}
}

// A run is a pair of inclusive, tile-local X bytes and a signed height in cm.
// The top bit of the first byte marks an extra endpoint for a sloping run.
// The baked index is already in typed-array order, so spans can be sampled without expanding them.
// Version 4 reserves bit 15 for surfaces that support walking but not landing.
function at(a,ix,iy,z,capture,landing=false) {
  if (ix<0 || ix>=a.nx || iy<0 || iy>=a.ny) return EMPTY
  const row=(((iy>>7)*a.cols+(ix>>7))<<7)+(iy&127)
  const end=a.rows[row+1],u=ix&127
  let best=EMPTY, gap=capture+.001
  for(let i=a.rows[row];i<end;i++) {
    const q=a.spans[i]
    const left=q&127,right=(q>>>8)&127
    if((q&128) && i+1>=end) throw new Error("地面坡段缺少终点")
    const z1=q&128 ? a.spans[++i]|0 : q>>16
    if (u<left || u>right || (landing && (q&0x8000))) continue
    let h=q>>16
    if ((q&128) && right>left) h+=Math.round((z1-h)*(u-left)/(right-left))
    const dist=Math.abs(h-z)
    if (dist<gap) {
      best=h; gap=dist
      if (!dist) break
    }
  }
  return best
}

// Evaluate every continuous span in the search disc, not just a few rays.
// This also finds narrow open doors and the aisle beside a classroom desk.
function nearest(a,x,y,foot,maxRange) {
  if(!finite(foot) || !(maxRange>=0)) return null
  const fx=(x-a.x0)*a.inv,fy=(y-a.y0)*a.inv
  const iz=foot*100
  const first=at(a,Math.floor(fx),Math.floor(fy),iz,Infinity,true)
  if (finite(first) && (Math.abs(first-iz)<57 || foot>37)) return [x,y,first]
  let picked=null
  const airborne=foot>37
  for(const range of [1.28,4,13,36,Infinity]) {
    const limit=Math.min(range,maxRange),r=limit*a.inv,r2=limit*limit
    const j0=Math.max(0,Math.floor(fy-r)),j1=Math.min(a.ny-1,Math.floor(fy+r))
    const t0=Math.max(0,Math.floor((fx-r)/128)),t1=Math.min(a.cols-1,Math.floor((fx+r)/128))
    let score=Infinity
    for(let j=j0;j<=j1;j++) {
      const v=clamp(fy,j+.003,j+.997)
      const dy=(v-fy)*a.cell
      if (dy*dy>=score) continue
      for(let k=t0;k<=t1;k++) {
        const row=(((j>>7)*a.cols+k)<<7)+(j&127)
        for(let t=a.rows[row],end=a.rows[row+1];t<end;t++) {
          const q=a.spans[t],left=(k<<7)+(q&127),right=(k<<7)+((q>>>8)&127)
          if((q&128) && t+1>=end) throw new Error("地面坡段缺少终点")
          const z1=q&128 ? a.spans[++t]|0 : q>>16
          if(q&0x8000)continue
          const u=clamp(fx,left+.003,right+.997)
          let z=q>>16
          if((q&128) && right>left) z+=Math.round((z1-z)*(Math.floor(u)-left)/(right-left))
          const dx=(u-fx)*a.cell, d2=dx*dx+dy*dy
          if (d2>r2 || d2>=score) continue
          const dh=(z-iz)*.01
          // When descending from flight, prefer a lower level over snapping
          // through a ceiling to an almost equidistant upper floor.
          const cost=d2+(airborne ? -.000001*z+.004 : dh*dh*(dh>.5 ? 2.25:1))
          if (cost<score) {
            score=cost
            picked=[a.x0+u*a.cell,a.y0+v*a.cell,z]
          }
        }
      }
    }
    if (picked && (score<=r2 || range>=36)) return picked
    if (range>=maxRange) break
  }
  return picked
}

export function createGround() {
  let grid=null,epoch=0,hasFoot=false,settling=false
  let px=0,py=0,h=0,shown=0
  const gravity=9.81,launch=Math.sqrt(2*gravity*.68)
  let airborne=false,foot=0,vz=0

  function reset() {hasFoot=false;settling=false;airborne=false;foot=vz=0}
  function jump() {
    if (!grid || !hasFoot || airborne)return false
    foot=h*.01;vz=launch;airborne=settling=true
    return true
  }

  // Integrate in world space. The floor under a jump can descend a flight
  // of stairs, but cannot pull the camera down or promote it to a higher deck.
  function fall(sec) {
    foot+=(vz-.5*gravity*sec)*sec
    vz-=gravity*sec
    if (vz<=0 && foot<=h*.01) {foot=h*.01;vz=0;airborne=false}
  }
  async function load(source) {
    const id=++epoch
    if (typeof source==='string' || (typeof URL!=='undefined' && source instanceof URL)) {
      const res=await fetch(source)
      if (!res.ok) throw new Error('可步行范围读取失败 '+res.status)
      source=await res.arrayBuffer()
    }
    const next=decode(source)
    if (id===epoch) { grid=next;reset() }
    return api
  }

  /** Closest walkable floor altitude in metres, or NaN if obstructed.
   * footZ is a height at the soles, not an eye height or storey number. */
  function floor(x,y,footZ=0) {
    const a=grid
    if(!a || !finite(x) || !finite(y) || !finite(footZ))return EMPTY
    return .01*at(a,Math.floor((x-a.x0)*a.inv),Math.floor((y-a.y0)*a.inv),footZ*100,Infinity)
  }

  /** Try a landing within maxRange horizontal metres. On failure, leave both
   * the input and old walker unchanged and return null. On success return the
   * adjusted eye (a new array if the input was an array). */
  function trySnap(eye,maxRange=36,eyeHeight=1.63) {
    const x=readX(eye),y=readY(eye),z=readZ(eye)
    if (!grid || !finite(x) || !finite(y) || !finite(z) || !finite(eyeHeight))return null
    const p=nearest(grid,x,y,z-eyeHeight,maxRange)
    if (!p)return null
    reset()
    px=p[0];py=p[1];h=p[2];shown=h*.01+eyeHeight;hasFoot=true
    return put(eye,px,py,shown)
  }

  // Legacy teleports can search the entire grid. Use trySnap after flight.
  function snap(eye,eyeHeight=1.63) {
    const landed=trySnap(eye,Infinity,eyeHeight)
    if(landed)return landed
    reset()
    return put(eye,readX(eye),readY(eye),readZ(eye))
  }

  function probe(ix,iy) {
    const z=at(grid,ix,iy,h,Math.max(grid.step,58))
    if (airborne && z>h && z>foot*100+.01)return EMPTY
    if (!airborne && z-h>grid.step)return EMPTY
    return z
  }

  // A segment shorter than half a cell can cross at most one edge per axis.
  // In the diagonal case disallow squeezing through two touching obstacles.
  function advance(ix,iy,dx,dy) {
    const a=grid
    const x=px+dx,y=py+dy
    const i=Math.floor((x-a.x0)*a.inv),j=Math.floor((y-a.y0)*a.inv)
    if (i===ix && j===iy) {px=x;py=y;return true}
    const z=probe(i,j)
    if (!finite(z))return false
    if (i!==ix && j!==iy && !finite(probe(i,iy)) && !finite(probe(ix,j)))return false
    if (!airborne && h-z>a.step) {
      foot=h*.01;vz=0;airborne=settling=true
    }
    px=x;py=y;h=z
    return true
  }

  // A front-on post has no tangent. Take one checked sideways substep
  // only when the grid shows a short, level corridor around its end.
  function edgeAssist(ix,iy,dx,dy) {
    if(airborne)return false
    const across=Math.abs(dx)>=Math.abs(dy)
    const fx=across?Math.sign(dx):0,fy=across?0:Math.sign(dy)
    const beyond=probe(ix+fx*12,iy+fy*12)
    if(!finite(beyond)||Math.abs(beyond-h)>18)return false
    const side=dy*fx-dx*fy<0?-1:1
    for(let offset=1;offset<=7;offset++)for(let sign=side,k=0;k<2;k++,sign=-sign){
      const sx=-fy*sign,sy=fx*sign
      let clear=true
      for(let d=1;d<=offset+10;d++){
        const f=Math.max(0,d-offset),a=Math.min(offset,d)
        const z=probe(ix+sx*a+fx*f,iy+sy*a+fy*f)
        if(!finite(z)||Math.abs(z-h)>18){clear=false;break}
      }
      if(!clear)continue
      const length=Math.hypot(dx,dy)
      return advance(ix,iy,sx*length,sy*length)
    }
    return false
  }

  // Estimate the tangent from nearby clear cells. This keeps motion along
  // a curved or diagonal wall instead of alternating between the world axes.
  function slide(ix,iy,dx,dy) {
    let nx=0,ny=0
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++) {
      const squared=i*i+j*j
      if (!squared || squared>5) continue
      if (finite(probe(ix+i,iy+j)))continue
      nx-=i/squared; ny-=j/squared
    }
    const d=nx*nx+ny*ny
    if (d>.05) {
      const inward=(dx*nx+dy*ny)/d
      const u=dx-inward*nx,v=dy-inward*ny
      if (inward<0 && u*u+v*v>.003*(dx*dx+dy*dy) && advance(ix,iy,u,v)) return true
    }
    if(Math.min(Math.abs(dx),Math.abs(dy))<.15*Math.max(Math.abs(dx),Math.abs(dy))
       && edgeAssist(ix,iy,dx,dy))return true
    if (Math.abs(dx)>Math.abs(dy)) {
      if (dx && advance(ix,iy,dx,0))return true
      if (dy && advance(ix,iy,0,dy))return true
    } else {
      if (dy && advance(ix,iy,0,dy))return true
      if (dx && advance(ix,iy,dx,0))return true
    }
    return false
  }

  /** Walk by deltaXY in metres, not metres/second. Eye height changes only
   * affect the view. Collision follows the unsmoothed physical tread. */
  function move(eye,deltaXY,dt=1/60,eyeHeight=1.63) {
    const x=readX(eye),y=readY(eye),z=readZ(eye)
    const dx=readX(deltaXY)||0,dy=readY(deltaXY)||0
    if (!finite(dx) || !finite(dy) || !finite(x) || !finite(y) || !finite(z))return put(eye,x,y,z)
    if (!grid) return put(eye,x+dx,y+dy,z)
    if (!hasFoot || Math.abs(px-x)+Math.abs(py-y)>.0001 || Math.abs(z-shown)>.36) {
      snap(eye,eyeHeight)
      if (!hasFoot)return put(eye,x,y,z)
    }
    const a=grid
    const sec=finite(dt)?clamp(dt,0,.18):1/60
    const startedAirborne=airborne
    const carry=airborne?shown-foot-eyeHeight:0
    if (dx || dy) {
      const count=Math.ceil(Math.hypot(dx,dy)*a.inv*2.12)
      const u=dx/count,v=dy/count
      const steps=Math.min(count,4096)
      for(let step=0;step<steps;step++) {
        if (airborne)fall(sec/steps)
        const i=Math.floor((px-a.x0)*a.inv),j=Math.floor((py-a.y0)*a.inv)
        if (!advance(i,j,u,v) && !slide(i,j,u,v)) {
          if (airborne)fall(sec*(steps-step-1)/steps)
          break
        }
      }
    } else if (airborne)fall(sec)
    const goal=h*.01+eyeHeight
    if (airborne)shown=foot+eyeHeight+carry*Math.exp(-18*sec)
    else {
      // If the remaining fraction of this frame took another stair, ease
      // from the exact landing height, not the previous airborne position.
      const previous=startedAirborne ? foot+eyeHeight : shown
      shown=goal+clamp((previous-goal)*Math.exp(-18*sec),-.185,.12)
    }
    settling=airborne||Math.abs(shown-goal)>.0015
    if (!settling)shown=goal
    return put(eye,px,py,shown)
  }

  const api={load,reset,snap,trySnap,move,floor,jump,
    get anchored(){return hasFoot},
    get floorZ(){return hasFoot?h*.01:EMPTY},
    get footZ(){return hasFoot?(airborne?foot:h*.01):EMPTY},
    get airborne(){return airborne},
    get ready(){return grid!==null},
    get settling(){return settling},
    get stats(){return grid?{version:grid.version,stepCm:grid.step,cell:grid.cell,runs:grid.spans.length,bytes:grid.spans.byteLength+grid.rows.byteLength+64}:null}
  }
  return api
}

