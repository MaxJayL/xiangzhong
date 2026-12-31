// Metric Z-up geometry. All paint values and photographs arrive as encoded sRGB.
export const vs=`
attribute vec4 paint;
attribute float ao;
attribute vec3 soft;
varying vec4 tint;
varying vec3 world;
varying vec3 smoothNormal;
varying vec2 leaf;
flat varying float recipe;
void main(){
 vec4 p=vec4(position,1.);
 vec3 shadeNormal=soft;
 #ifdef USE_INSTANCING
 p=instanceMatrix*p;
 shadeNormal=mat3(instanceMatrix)*shadeNormal;
 #endif
 world=p.xyz;
 smoothNormal=shadeNormal;
 leaf=uv;
 tint=vec4(paint.rgb,ao);
 recipe=floor(paint.a*255.+.5);
 gl_Position=projectionMatrix*(viewMatrix*p);
}
`
const mask=`
uniform sampler2D sprigs;
uniform sampler2D clusters;
vec4 sprig(float k,vec2 uv){
 vec4 b;
 if(k>21.5)b=texture2D(clusters,uv,-.40);
 else b=texture2D(sprigs,uv,-.37);
 float blur=length(fwidth(uv));
 float cutoff=.42-.135*smoothstep(.004,.022,blur);
 if(b.a<cutoff)discard;
 return b;
}
`
export const depthFS=mask+`
varying vec2 leaf;
flat varying float recipe;
void main(){
 if(recipe==17.||recipe==3.) discard;
 if(recipe==21. || recipe==22.){vec4 b=sprig(recipe,leaf);}
 gl_FragColor=vec4(1.);
}
`
const weather=`
uniform sampler2D daylight;
uniform sampler2D evening;
uniform vec3 sun;
uniform float gold;
uniform float skyRot;
const float PI=3.141592653589793;
vec3 skyPhoto(vec3 ray) {
 float a=atan(ray.y,ray.x)-skyRot;
 vec2 tc=vec2(.5-a*(.5/PI),asin(clamp(ray.z,.0,1.))*2./PI);
 vec3 rgb;
 if(gold>.5)rgb=textureLod(evening,tc,.36).rgb;
 else rgb=textureLod(daylight,tc,.36).rgb;
 float hot=max(dot(ray,sun),0.);
 rgb+=mix(vec3(.076,.09,.12),vec3(.466,.278,.069),gold)*pow(hot,36.)+.65*pow(hot,7200.);
 rgb=mix(rgb,mix(rgb,vec3(.81,.88,.966),.167),1.-gold);
 return min(vec3(1.),rgb);
}
vec3 horizon(){
 return mix(vec3(.875,.901,.923),vec3(.951,.814,.692),gold);
}
`
export const skyVS=`
uniform mat4 skyMatrix;
varying vec3 dir;
void main(){
 vec4 w=skyMatrix*vec4(position.xy,0.,1.);
 dir=w.xyz;
 gl_Position=vec4(position.xy,1.,1.);
}
`
export const skyFS=weather+`
varying vec3 dir;
void main(){
 vec3 rd=normalize(dir);
 vec3 sky=skyPhoto(rd);
 sky=mix(horizon(),sky,smoothstep(-.012,.109,rd.z));
 gl_FragColor=vec4(sky,1.);
}
`
export const fs=`
precision highp sampler2DShadow;
`+weather+mask+`
uniform sampler2D stone;
uniform sampler2D soil;
uniform sampler2DShadow fullShadow;
uniform sampler2DShadow nearShadow;
uniform mat4 fullVP;
uniform mat4 nearVP;
uniform vec4 steps;
uniform float localShadow;
uniform float quality;
uniform float mirror;
uniform sampler2D waterImage;
uniform float waterZ;
uniform mat4 waterVP;
uniform float brightness;
varying vec3 world;
varying vec3 smoothNormal;
varying vec2 leaf;
varying vec4 tint;
flat varying float recipe;

// PCF on cached sun projections, with slope-scaled world-space bias
float visibility(vec3 P,vec3 N,float footprint,float dx,mat4 texVP,sampler2DShadow map,float side){
 float q=abs(dot(N,sun));
 vec3 sampleP=P+N*side*(.0022+footprint*(1.49-1.08*q))+sun*(.37*footprint);
 vec3 t=(texVP*vec4(sampleP,1.)).xyz*.5+.5;
 float edge=max(abs(t.x-.5),abs(t.y-.5));
 if(edge>.498||t.z<.001||t.z>.998)return 1.;
 if(quality<.5)return texture(map,t);
 float a=texture(map,t+vec3(-.65,.24,0.)*dx);
 a+=texture(map,t+vec3(.26,.64,0.)*dx);
 a+=texture(map,t+vec3(.66,-.22,0.)*dx);
 a+=texture(map,t+vec3(-.29,-.65,0.)*dx);
 return a*.25;
}
float sunlit(vec3 P,vec3 N,float d){
 float side=dot(N,sun)<.0?-1.:1.;
 float result=1.;
 if(localShadow>.5 && d<39.){
  float light=visibility(P,N,steps.z,steps.w,nearVP,nearShadow,side);
  result=light;
  if(d>31.)result=mix(light,visibility(P,N,steps.x,steps.y,fullVP,fullShadow,side),smoothstep(31.,39.,d));
 }else result=visibility(P,N,steps.x,steps.y,fullVP,fullShadow,side);
 return result;
}
float hash(vec2 q){
 vec3 v=fract(q.xyx*vec3(.1031,.1030,.0973));
 v+=dot(v,v.yzx+33.332);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
// Integrated coverage near tile boundaries. Thin lines fade into their average, avoiding moiré.
float joints(vec2 tc,float gap){
 vec2 px=max(fwidth(tc),vec2(.00001));
 vec2 line=abs(fract(tc+.5)-.5);
 vec2 w=vec2(gap);
 vec2 a=1.-smoothstep(w-px*.65,w+px*.65,line);
 a*=min(vec2(1.),2.*w/px);
 a=mix(a,2.*w,smoothstep(.37,1.22,px));
 return max(a.x,a.y);
}
float laneError(float r){
 float x=r-36.5;
 return abs(x-clamp(floor(x/1.22+.5),0.,8.)*1.22);
}
float windowNoise(vec3 ray,vec3 w){
 float panes=noise(floor(w.xy*2.)+w.z*.07);
 return .78+.18*panes+.07*smoothstep(.0,.3,ray.z);
}
vec3 glaze(vec3 ray){
 vec3 sky=skyPhoto(ray);
 vec3 foliage=mix(vec3(.055,.117,.084),vec3(.20,.25,.23),smoothstep(-.6,.03,ray.z));
 return mix(foliage,sky*sky,smoothstep(-.065,.31,ray.z));
}
void main(){
 float k=recipe;
 vec3 w=world;
 vec3 V=cameraPosition-w;
 float d=max(.001,length(V));V/=d;
 vec3 facet=cross(dFdx(w),dFdy(w));facet*=inversesqrt(max(dot(facet,facet),1e-25));
 if(mirror>.5 && (w.z<=waterZ+.009||k==3.))discard;
 vec3 N=facet;
 if(dot(smoothNormal,smoothNormal)>.2){
  vec3 m=normalize(smoothNormal);
  N=normalize(mix(facet,dot(m,facet)<0.?-m:m,.927));
 }
 bool spray=k==21.||k==22.;
 bool tree=k==4.||spray;
 bool farTown=k>=24.;
 vec3 srgb=tint.rgb;
 if(spray)srgb*=sprig(k,leaf).rgb;
 float ao=clamp(tint.a,.0,1.);
 vec3 base=pow(max(srgb,vec3(.002)),vec3(2.18));
 vec3 ray=reflect(-V,N);
 float nl=max(0.,dot(N,sun));
 float nv=max(.0,dot(V,N));
 float fres=pow(clamp(1.-nv,.0,1.),3.);
 float vis=1.;
 if(nl>.0 || tree||k==3.)vis=sunlit(w,facet,d);
 float up=.5+.5*N.z;
 float farMix=smoothstep(75.,155.,d);
 float grain=.0;
 float sheen=.0;
 vec2 uv=abs(facet.z)>.64?w.xy:abs(facet.x)>abs(facet.y)?w.yz:w.xz;
 vec2 dd=max(fwidth(uv),vec2(1e-6));
 if(!farTown && (d<170.||k==18.) && quality>.1){
  float amp=1.-farMix;
  if(k==5.||k==6.||k==0.||k==10.||k==11.||k==12.||k==13.){
   vec3 a=texture2D(stone,uv/(k==5.?3.38:2.76),-.23).rgb-.5;
   if(k==5.){
    vec2 r=(mat2(.808,.589,-.589,.808))*uv;
    float stain=noise(r*.44)*.65+noise(r*1.713)*.35;
    grain=a.r*1.18+a.b*.58+.312*(stain-.5)+.247*(texture2D(stone,r*.153).r-.5);
    sheen=.016;
   }else if(k==6.||k==0.){
    float trace=noise(uv*vec2(2.55,.317))*.72+noise(uv*vec2(6.27,.28))*.28;
    grain=k==6.?a.g*1.145+a.b*.342+(trace-.5)*.215:a.b*.404;
   }else{
    vec2 period=k==10.?vec2(.1,.05):k==11.?vec2(.05,.1):k==12.?vec2(.131):vec2(.473);
    vec2 tc=(uv+.000452)/period;
    float seam=joints(tc,k==13.?.0047:k==12.?.013:.019);
    float spat=1.-smoothstep(.26,.82,max(dd.x/period.x,dd.y/period.y));
    float shade=(hash(floor(tc))-.5)*.069*spat;
    float streak=noise(uv*vec2(3.6,.317))-.5;
    grain=a.g*.646+a.b*.276+shade+streak*.113;
    grain-=seam*(k==13.?.362:.302);
    sheen=(1.-seam)*(k==13.?.041:.028);
   }
   base*=max(.34,1.+amp*grain);
  }else if(k==8.||k==18.){
   float ground=texture2D(soil,w.xy*.477,-.43).r-.5;
   float fleck=texture2D(soil,w.yx*1.13).r-.5;
   float grass=noise(w.xy*.274)*.63+noise(w.xy*.89)*.26+noise(w.xy*4.1)*.11;
   base*=max(.2,1.+amp*(ground*2.43+fleck*1.72+.694*(grass-.51)));
   if(k==18.){
    float patches=noise(w.xy*.084)*.455+noise(w.xy*.212)*.24+grass*.305;
    vec3 turf=mix(vec3(.118,.161,.073),vec3(.327,.273,.122),smoothstep(.197,.729,patches));
    turf=mix(turf,vec3(.315,.183,.090),.84*smoothstep(.55,.771,patches+.16*grass));
    base=turf*max(.18,1.+amp*(ground*2.49+fleck*1.74+.66*(grass-.5)));
   }
  }else if(k==9.||k==19.){
   float bark=texture2D(soil,uv/vec2(1.62,2.44)).b-.5;
   base*=max(.23,1.+(bark*1.71+noise(uv*vec2(24.,3.))*.29-.145)*amp);
  }else if(k==14.||k==16.){
   float grit=texture2D(soil,uv*.467).g-.5;
   float age=noise(uv*.463)*.65+noise(uv*1.947)*.35;
   base*=max(.63,1.+amp*(grit*1.7+.557*(age-.5)));
  }else if(k==15.){
   vec2 p=uv*vec2(.92,21.1);
   base*=1.+amp*((noise(p)-.5)*.143+(texture2D(stone,uv*vec2(.32,2.73)).b-.5)*.42);
   sheen=.022;
  }
 }
 // Reconstruct the subpixel lane coverage of the 400 m track from the same
 // radius and tangent marks as the close-up painted mesh. Preserve the near numbers.
 if(k==14. && w.z> -3.015&&w.z< -2.985&&d>39.&&abs(w.x-144.6)<46.28&&abs(w.y-324.6)<88.46){
  vec2 off=abs(w.xy-vec2(144.6,324.6));
  off.y=max(0.,off.y-42.195);
  float nearest=laneError(length(off));
  if(off.y<22.85)nearest=min(nearest,laneError(off.x));
  float wide=clamp(.064+length(dd)*.47,.091,.727);
  float lane=clamp((1.-nearest/wide)*.067/wide,.0,.81);
  float age=noise(w.xy*.094)*.71+noise(w.xy*.295)*.29;
  vec3 rubber=vec3(.274,.043,.039)*(.825+.371*age);
  base=mix(base,mix(rubber,vec3(.806,.73,.6),lane),smoothstep(39.,97.,d));
 }
 // Vary reflected fill, not chroma, as walls and the ground approach one another.
 vec3 dome=mix(vec3(.342,.321,.287),vec3(.607,.69,.807),up);
 vec3 lit=mix(vec3(1.116,.991,.843),vec3(1.421,.769,.382),gold);
 dome*=mix(vec3(1.),vec3(.87,.79,.806),gold);
 vec3 sky=dome*(.269+.731*ao*ao);
 vec3 sunbeam=lit*(nl*vis*(.844+.156*ao));
 vec3 shade=sky+sunbeam;
 if(tree){
  float back=max(0.,-dot(N,sun));
  float hot=pow(max(dot(-V,sun),0.),3.);
  float diff=.497+.503*ao;
  shade=sky*(.34+.72*ao)+lit*(.79*nl+.442*back*(1.+.267*hot))*(.184+.816*vis)*diff+.047;
  if(k==22.)shade=sky*.987+lit*(.214+.426*vis)*(.61+.39*ao);
  if(k==21.){
   if(srgb.g>srgb.r)base*=vec3(1.025,1.068,.946);
   float tip=smoothstep(.38,1.,ao)*(.45+.55*vis);
   base*=mix(vec3(.964,.993,1.056),vec3(1.18,1.083,.954),tip);
  }
  if(srgb.r>srgb.g*1.72&&srgb.r>.54)base*=vec3(1.255,1.16,1.12);
  sheen=.012;
 }
 if(farTown){
  shade=dome*.752+lit*(nl*.798*vis+.012);
  if(k==26.)shade=vec3(.406,.466,.558)+lit*(nl*.382*vis+.129);
 }
 // Soft indoor fill based on the actual room footprints, ceiling height and painted luminaires.
 float interior=.0;
 if(w.x>54.45 && w.x<64.14 && w.z>11.53 && w.z<15.35 && w.y>59.39 && w.y<68.22){
  float dz=abs(14.75-w.z);
  float dx=abs(abs(w.x-59.25)-2.11);
  float dy=max(0.,abs(w.y-63.82)-2.61);
  interior=1.047/(1.+.044*(dx*dx+dy*dy+dz*dz));
 }
 if(!farTown&&!tree&&d<122.){
  // Localised bounce from lamp clusters. All extents are from the projected room geometry.
  if(w.y>324.98&&w.y<360.3&&w.x>9.53&&w.x<70.86&&w.z<20.3){
   if(w.z>10.06)interior=.451;
   else if(w.y<346.63&&w.x>14.75)interior=.522;
  }
  if(w.y>59.43&&w.y<68.03&&w.x>44.72&&w.x<54.48&&w.z<3.68&&w.z>.246){
   vec2 lamp=mod(w.xy-vec2(46.29,61.06)+vec2(1.1,1.31),vec2(2.2,2.62))-vec2(1.1,1.31);
   interior=.883/(1.+.122*dot(lamp,lamp)+.048*(3.25-w.z)*(3.25-w.z));
  }
  if(w.x< -36.4&&w.x> -86.9&&w.z>.13&&w.z<8.46&&w.y>25.37){
   float r=length(w.xy-vec2(-61.70,25.33));
   if(r>8.98&&r<25.27)interior=.63-.126*cos((r-8.9)*.79);
  }
  if(w.x>48.32&&w.x<89.12&&w.y>141.08&&w.y<190.31&&w.z>.83&&w.z<9.88){
   vec2 panel=mod(w.xy-vec2(53.18,143.78)+vec2(3.14,3.39),vec2(6.28,6.78))-vec2(3.14,3.39);
   interior=.336+.425/(1.+.117*dot(panel,panel));
  }
  if(w.x> -103.03&&w.x< -93.63&&abs(w.y-172.63)<1.89&&w.z>10.36&&w.z<13.456)
   interior=.715-.067*cos((w.x+94.)*2.);
  if(w.x> -29.51&&w.x<26.51&&w.y>166.45&&w.y<205.87&&w.z>1.01&&w.z<12.67){
   float court=length((w.xy-vec2(-1.5,184.3))*vec2(.613,1.));
   interior=.333+.287*(1.-smoothstep(6.,23.,court))+.19*smoothstep(194.,199.,w.y);
  }
  if(w.y>412.56&&w.y<419.96){
   if(w.z<1.85&&w.z> -1.17&&w.x> -5.24&&w.x<2.42)interior=.757-.115*abs(w.y-416.46);
   else if(w.z>2.21&&w.z<15.75&&w.x> -20.5&&w.x<23.46)interior=.724-.132*cos((w.x-.84)*1.37);
  }
  interior*=1.-smoothstep(90.,122.,d);
 }
 if(w.x>121.&&w.x<161.8&&w.y>8.8&&w.y<35.7&&w.z>.3&&w.z<13.)interior=max(interior,.716);
 shade+=vec3(1.,.945,.856)*interior*(.23+.81*ao)*(.69+.355*up);
 if(tree){
  float gray=dot(base,vec3(.28,.545,.175));
  base=mix(vec3(gray),base,.78);
  base*=mix(vec3(.958,.906,.81),vec3(.742,.715,.747),smoothstep(.097,.31,gray)*step(srgb.r,srgb.g));
  if(srgb.r>.64&&srgb.r>srgb.g*1.33)base*=vec3(.927,.952,.97);
 }
 if(k==5.)base*=.883;
 if(k==8.)base*=vec3(.94,.882,.985);
 vec3 c=base*shade;
 if(k==7.)c+=base*1.34;
 float alpha=1.;
 if(k==2.||k==17.){
  ray.z+=(noise(uv*.923)-.5)*.039;
  vec3 reflected=glaze(ray);
  float glint=(.076+.283*fres)*windowNoise(ray,w);
  if(k==17.){
   alpha=clamp(.298+.43*fres+.091*vis*nl,.31,.81);
   c=mix(base*(.24+.49*shade),reflected*vec3(.80,.939,.915),.19+.41*fres);
  }else c=mix(c*vec3(.68,.789,.882),reflected*vec3(.77,.901,.912),glint);
  sheen=.31;
 }else if(k==1.||k==20.){
  float amount=(k==1.?.097:.074)+.238*fres;
  c=mix(c,glaze(ray)*(.29+.67*ao)*mix(vec3(1.),srgb,k==20.?.86:.45),amount);
  sheen=k==20.?.223:.18;
 }else if(k==3.){
  bool pool=(w.y>300. && w.y<360.);
  vec2 q=w.xy;
  vec2 ripple=vec2(noise(q*vec2(3.4,9.7)),noise(q*vec2(7.7,4.3)))-.5;
  float wave=noise(q*vec2(4.724,1.423))-.5;
  float rim=.066+.794*pow(max(.0,1.-nv),2.6);
  vec3 img=glaze(normalize(ray+vec3(ripple*.071,wave*.11)));
  if(waterZ>-40.&&abs(waterZ-w.z)<.34&&mirror<.5){
   vec4 p=waterVP*vec4(w.xy,waterZ,1.);
   vec2 st=p.xy*.5/p.w+.5;
   st+=ripple*vec2(.012,.024);
   img=texture2D(waterImage,clamp(st,vec2(.001),vec2(.999))).rgb;
   img=pow(img,vec3(2.2));
   rim=clamp(.275+rim*.788+wave*.139,.177,.865);
  }
  c=(pool?vec3(.015,.156,.241):base*(.80+.453*vis)+vec3(.003,.018,.019))*(.944+.169*wave);
  c=mix(c,img*vec3(.831,.947,.94),rim);
  if(pool)alpha=.826+.162*rim;
  sheen=.29;
 }
 if(sheen>.0001)c+=lit*sheen*vis*pow(max(.0,dot(ray,sun)),k==20.?33.:k==1.?45.:83.);
 c=max(vec3(.0007),c*brightness);
 // Gentle film shoulder maintains white detail in the sun while keeping charcoal lettering distinct.
 c=min(c,vec3(.616))+vec3(.384)*(1.-exp(-max(c-.616,vec3(0.))/.459));
 c=pow(c,vec3(1./2.2));
 float gap=max(.0,d-21.);
 float flight=smoothstep(35.,330.,cameraPosition.z);
 gap*=mix(.842,.058,flight);
 float distanceToCampus=length(max(abs(w.xy-vec2(45.5,206.5))-vec2(156.,254.),vec2(0.)));
 if(farTown)gap+=distanceToCampus*.74;
 float extinction=1.-exp(-gap*(farTown?.00108:.00068));
 c=mix(c,horizon(),extinction);
 c*=1.-.053*flight;
 gl_FragColor=vec4(c,alpha);
}
`

