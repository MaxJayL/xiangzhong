// 校园正交图。+Y 朝屏幕上方，比例和指针位置均以 CSS 像素计算。
export function createMap({canvas,image,places,read,go,land}){
  const g=canvas.getContext('2d',{alpha:false}), ink='#1c392f',paper='#fffcf4',red='#bd482e';
  const minX=-112,topY=461.5,W=315,H=510, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const pointers=new Map(),font='"PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif';
  let w=0,h=0,base=1,z=1,x=0,y=0,pins=[],labels=[],buttons=[],ruler,start,hot=null,key='';
  const inside=(p,r,m=0)=>Math.abs(p.x-r.x)<=r.w/2+m&&Math.abs(p.y-r.y)<=r.h/2+m;
  const overlap=(a,b,pad)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+pad&&Math.abs(a.y-b.y)<(a.h+b.h)/2+pad;
  const spot=(a,b,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(a,b,r,0,Math.PI*2);g.fill()};
  const box=(r,fill,radius=4)=>{
    g.fillStyle=fill;g.beginPath();g.roundRect(r.x-r.w/2,r.y-r.h/2,r.w,r.h,radius);g.fill();
  };
  const line=(a,b,u,v,color,width=1)=>{
    g.beginPath();g.moveTo(a,b);g.lineTo(u,v);g.strokeStyle=color;g.lineWidth=width;g.stroke();
  };
  function resize(){
    const cw=canvas.clientWidth,ch=canvas.clientHeight;
    if(!cw||!ch)return;
    const px=(w/2-x)/base,py=(h/2-y)/base;
    w=cw;h=ch;
    const d=Math.min(devicePixelRatio||1,2.5,Math.sqrt(2300000/(w*h)));
    const nw=Math.round(w*d),nh=Math.round(h*d);
    if(canvas.width!==nw)canvas.width=nw;
    if(canvas.height!==nh)canvas.height=nh;
    g.setTransform(nw/w,0,0,nh/h,0,0);
    g.textAlign='center';g.textBaseline='middle';g.lineCap='round';
    base=Math.max(.01,Math.min((w-16)/W,(h-16)/H));
    x=w/2-px*base;y=h/2-py*base;
    key='';draw();
  }
  function draw(){
    if(!w||!h)return;
    const {pos,yaw,place}=read(),s=base*z,mw=W*s,mh=H*s;
    x=mw<w?(w-mw)/2:clamp(x,w-mw,0);
    y=mh<h?(h-mh)/2:clamp(y,h-mh,0);
    const cx=x+(pos.x-minX)*s,cy=y+(topY-pos.y)*s;
    const next=[x,y,z,Math.round(cx*3),Math.round(cy*3),Math.round(yaw*300),place,hot].join('/');
    if(key===next)return;
    key=next;
    const compact=w<620||h<490,fs=compact?13:14,bar=compact?38:42;
    g.fillStyle='#f7f5ed';g.fillRect(0,0,w,h);
    g.drawImage(image,x,y,mw,mh);
    g.lineWidth=1;g.strokeStyle='#364e3930';g.strokeRect(x+.5,y+.5,mw-1,mh-1);
    // 视点超出图幅时用虚线环区分，三角箭头始终按实际视向绘制。
    const camera={x:clamp(cx,Math.max(13,x),Math.min(w-13,x+mw)),
                  y:clamp(cy,Math.max(13,y),Math.min(h-13,y+mh)),w:30,h:30};
    const off=cx<x||cx>x+mw||cy<y||cy>y+mh||cx<0||cx>w||cy<0||cy>h;
    const barY=camera.y>h-bar-27&&camera.x>w-3*bar-27?bar/2+12:h-bar/2-12;
    buttons=[-1,1,0].map((act,i)=>({x:w-12-(2.5-i)*bar,y:barY,w:bar,h:bar,act}));
    ruler={x:56,y:camera.x<119&&camera.y>h-64?30:h-30,w:89,h:37};
    const reserved=[camera,ruler,...buttons];
    pins=places.map((p,i)=>({id:p.id,i,title:p.title,x:x+(p.point[0]-minX)*s,
      y:y+(topY-p.point[1])*s,w:13,h:13,active:p.id===place}))
      .filter(p=>p.x>=0&&p.x<=w&&p.y>=0&&p.y<=h);
    reserved.push(...pins);
    g.font='500 '+fs+'px '+font;
    const limit=(h<400?5:compact?7:11)+Math.floor((z-1)*6);
    const rank=p=>p.active?-2:p.id===hot&&p.i>=limit?-1:p.i;
    const visible=pins.filter(p=>rank(p)<limit);
    // 横向画布按纵坐标排好两侧图例，相近标记的引线不互相穿插。
    if(x>143)for(const side of [-1,1]){
      const column=visible.filter(p=>(p.x<w/2?-1:1)===side).sort((a,b)=>a.y-b.y);
      let v=22;
      for(const p of column){
        const edge=side<0?x-17:x+mw+17;
        const free=b=>pins.every(q=>{
          const t=(q.x-p.x)/(edge-p.x);
          return t<.08||t>1||Math.abs(q.y-p.y-(b-p.y)*t)>8;
        });
        p.v=[0,-18,18,-30,30].map(d=>Math.max(p.y+d,v)).find(free)??Math.max(p.y,v);
        v=p.v+fs+20;
      }
      v=h-(x<252?bar+32:22);
      for(const p of column.reverse()){p.v=Math.min(p.v,v);v=p.v-fs-20}
    }
    labels=[];
    for(const p of visible.sort((a,b)=>rank(a)-rank(b))){
      const r={p,w:Math.min(w*.47,g.measureText(p.title).width+19),h:fs+13};
      const gap=Math.hypot(camera.x-p.x,camera.y-p.y)<24?24:14;
      const dir=p.x<w/2?-1:1,dx=r.w/2+gap,dy=r.h/2+gap;
      const tryAt=(u,v)=>{
        r.x=u;r.y=v;
        return u>r.w/2+5&&u<w-r.w/2-5&&v>r.h/2+4&&v<h-r.h/2-4&&
          !reserved.some(q=>overlap(q,r,3));
      };
      let found=false;
      if(p.v)r.rail=found=tryAt(dir<0?x-r.w/2-17:x+mw+r.w/2+17,p.v);
      if(!found)for(const [a,b] of [[1,0],[-1,0],[0,-1],[0,1],[1,-1],[1,1],[-1,-1],[-1,1],[0,-2],[0,2]]){
        if(tryAt(p.x+dir*a*dx,p.y+b*dy)){found=true;break}
      }
      if(found){labels.push(r);reserved.push(r)}
    }
    for(const r of labels){
      const a=clamp(r.p.x,r.x-r.w/2,r.x+r.w/2),b=r.rail?r.y:clamp(r.p.y,r.y-r.h/2+4,r.y+r.h/2-4);
      line(r.p.x,r.p.y,a,b,'#fffdf2d9',3);
      line(r.p.x,r.p.y,a,b,r.p.active?red:'#40574f',1.2);
    }
    for(const p of pins){
      const r=p.active||p.id===hot?7:5;
      spot(p.x,p.y,r+1,'#152b274a');spot(p.x,p.y,r,paper);spot(p.x,p.y,r-1.7,p.active?red:ink);
    }
    for(const r of labels){
      const selected=r.p.active||r.p.id===hot;
      g.shadowColor='#122b2133';g.shadowBlur=4;g.shadowOffsetY=1;
      box(r,selected?(r.p.active?red:ink):'#fffdf6f5');
      g.shadowColor='transparent';
      g.fillStyle=selected?paper:ink;g.fillText(r.p.title,r.x,r.y+.6,r.w-14);
    }
    g.save();g.translate(camera.x,camera.y);g.rotate(yaw);
    if(!off){
      g.beginPath();g.moveTo(0,0);g.arc(0,0,38,-2.12,-1.02);
      g.fillStyle='#ea562258';g.fill();
    }else{
      spot(0,0,13,paper);g.beginPath();g.arc(0,0,12,0,Math.PI*2);g.lineWidth=1.6;g.strokeStyle=red;
      g.setLineDash([3,3]);g.stroke();g.setLineDash([]);
    }
    g.beginPath();g.moveTo(0,-12);g.lineTo(8.6,8);g.lineTo(0,4.5);g.lineTo(-8.6,8);g.closePath();
    g.lineJoin='round';g.lineWidth=4;g.strokeStyle=paper;g.stroke();g.fillStyle=red;g.fill();g.restore();
    const meters=[100,50,20,10,5,2,1].find(d=>d*s<73)||1;
    const step=meters*s/2;
    box(ruler,'#fffdf4eb');g.fillStyle=ink;g.font='12px '+font;g.fillText(meters+' m',56,ruler.y-5);
    line(56-step,ruler.y+9,56+step,ruler.y+9,ink,1.5);
    for(const u of [56-step,56+step])line(u,ruler.y+5,u,ruler.y+9,ink,1.5);
    box({x:buttons[1].x,y:barY,w:3*bar,h:bar},'#fffcf4f7',6);
    for(const q of buttons){
      const u=q.x,v=q.y,color=(q.act<0&&z===1)||(q.act>0&&z===9)?'#adb3aa':ink;
      if(q.act) {
        line(u-6.5,v,u+6.5,v,color,1.6);
        if(q.act>0)line(u,v-6.5,u,v+6.5,color,1.6);
        line(u+bar/2,v-9,u+bar/2,v+9,'#c7cec5');
      }else for(const i of [-1,1])for(const j of [-1,1]){
        line(u+7*i,v+3*j,u+7*i,v+7*j,ink,1.6);line(u+3*i,v+7*j,u+7*i,v+7*j,ink,1.6);
      }
    }
  }

  function transform(p,q,factor){
    const next=clamp(z*factor,1,9),ratio=next/z;
    x=q.x+(x-p.x)*ratio;y=q.y+(y-p.y)*ratio;z=next;draw();
  }
  function local(e){
    const r=canvas.getBoundingClientRect();
    return {x:(e.clientX-r.left)*w/r.width,y:(e.clientY-r.top)*h/r.height};
  }
  const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
  function hit(p){
    const btn=buttons.find(b=>inside(p,b));
    if(btn)return btn;
    if(ruler&&inside(p,ruler))return {act:2};
    const tag=labels.find(r=>inside(p,r,1));
    if(tag)return tag.p;
    let nearest=null,d=13;
    for(const pin of pins)if(dist(p,pin)<d){d=dist(p,pin);nearest=pin}
    return nearest;
  }
  function gesture(){
    const [a,b]=pointers.values();
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:dist(a,b)}:a;
  }
  canvas.style.touchAction='none';
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    const p=local(e),d=e.deltaY*(e.deltaMode===1?18:e.deltaMode?240:1);
    transform(p,p,Math.exp(-clamp(d,-255,255)*(e.ctrlKey ? .007 : .002)));
  },{passive:false});
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    const p=local(e);
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,p);
    start=pointers.size===1?p:null;
  });
  canvas.addEventListener('pointermove',e=>{
    const p=local(e);
    if(!pointers.has(e.pointerId)){
      if(e.pointerType==='mouse'){
        const target=hit(p);
        canvas.style.cursor=target?'pointer':z>1?'grab':'crosshair';
        canvas.title=target?.title||'';
        const id=target?.id??null;
        if(id!==hot){hot=id;draw()}
      }
      return;
    }
    const a=gesture();
    pointers.set(e.pointerId,p);
    if(start&&dist(start,p)<6)return;
    start=null;hot=null;canvas.style.cursor='grabbing';
    const b=gesture();
    transform(a,b,a.d>8&&b.d>8?b.d/a.d:1);
  });
  function release(e){
    if(!pointers.delete(e.pointerId)||pointers.size)return;
    const p=local(e),tap=start&&e.type==='pointerup'&&dist(start,p)<8;
    start=null;canvas.style.cursor=z>1?'grab':'crosshair';
    if(!tap)return;
    const target=hit(p);
    if(target&&'act' in target){
      if(target.act===2)return;
      const at={x:w/2,y:h/2};
      transform(at,at,target.act?1.55**target.act:1/z);
    }else{
      const u=minX+(p.x-x)/(base*z),v=topY-(p.y-y)/(base*z);
      if(!target&&(u<minX||u>minX+W||v<topY-H||v>topY))return;
      hot=null;z=1;draw();
      if(target)go(target.id);
      else land(u,v);
    }
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,release);
  canvas.addEventListener('pointerleave',()=>{if(hot!==null){hot=null;draw()}});
  return {draw,resize};
}
