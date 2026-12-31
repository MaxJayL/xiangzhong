// One pass of local contact shading, edge smoothing and film response.
// Jittered static frames accumulate in a separate colour buffer.
export const screenVS=`
varying vec2 vUv;
void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,.0,1.);}
`
export const composeFS=`
varying vec2 vUv;
uniform sampler2D frame;
uniform sampler2D depth;
uniform vec2 pixel;
uniform vec2 proj;
uniform vec2 clipZ;
uniform float settle;
uniform float detail;
uniform float pass;
uniform float opacity;
float lum(vec3 c){return dot(c,vec3(.25,.6,.15));}
float viewDepth(vec2 st){
 float t=textureLod(depth,st,.0).r;
 return clipZ.x*clipZ.y/(clipZ.y+(clipZ.x-clipZ.y)*t);
}
vec3 pos(vec2 st){
 float d=viewDepth(st);
 return vec3((st*2.-1.)*proj*d,-d);
}
float shade(){
 vec3 p=pos(vUv);
 float z=-p.z;
 if(z>1250.||z<.1)return 1.;
 vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
 vec3 x0=p-pos(vUv-dx),x1=pos(vUv+dx)-p;
 vec3 y0=p-pos(vUv-dy),y1=pos(vUv+dy)-p;
 vec3 a=abs(x0.z)<abs(x1.z)?x0:x1;
 vec3 b=abs(y0.z)<abs(y1.z)?y0:y1;
 vec3 n=cross(a,b);n*=inversesqrt(max(1.e-19,dot(n,n)));
 float phase=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))+pass*.618);
 float radius=clamp(.14+z*.025,.14,17.);
 float width=clamp(radius/(2.*proj.y*pixel.y*z),4.,55.);
 float occlusion=0.;
 vec2 k=vec2(cos(phase),sin(phase));
 for(int i=0;i<12;i++){
  float t=(float(i)+.5)/12.;
  k=mat2(-.73737,.67549,-.67549,-.73737)*k;
  vec2 offset=k*(1.51+width*t*t)*pixel;
  vec3 r=pos(vUv+offset)-p;
  float rr=dot(r,r);
  float intensity=max(.0,(dot(n,r)-(.00148+.00031*z))*inversesqrt(rr+1e-7)-.112);
  occlusion+=intensity*max(0.,1.-rr/(radius*radius));
 }
 return clamp(1.-occlusion*mix(.154,.117,smoothstep(57.,412.,z))*(1.-smoothstep(900.,1250.,z)),.59,1.);
}
void main(){
 vec3 m=texture2D(frame,vUv).rgb;
 vec3 l=texture2D(frame,vUv-vec2(pixel.x,0.)).rgb;
 vec3 r=texture2D(frame,vUv+vec2(pixel.x,0.)).rgb;
 vec3 b=texture2D(frame,vUv-vec2(0.,pixel.y)).rgb;
 vec3 t=texture2D(frame,vUv+vec2(0.,pixel.y)).rgb;
 vec3 avg=.25*(l+r+b+t);
 if(settle<.5){
  float low=min(min(lum(l),lum(r)),min(lum(t),lum(b)));
  float high=max(max(lum(l),lum(r)),max(lum(t),lum(b)));
  if(high-low>.102){
   vec2 v=vec2(lum(t)-lum(b),lum(l)-lum(r));
   v=v/max(.001,length(v));
   m=mix(m,.5*(texture2D(frame,vUv+.52*v*pixel).rgb+texture2D(frame,vUv-.52*v*pixel).rgb),detail>1.5?.475:.71);
  }
  if(detail>1.5)m*=mix(1.,shade(),.542);
 }else if(detail>.5){
  m+=clamp((m-avg)*.162,vec3(-.036),vec3(.036));
  m*=shade();
 }
 // Slight warm print response, with luminous, neutral whites.
 m=(m-.5)*1.024+.5;
 m=mix(vec3(lum(m)),m,.971);
 m+=.0045*(1.-min(1.,dot((vUv-.5)*1.3,(vUv-.5)*1.3)));
 gl_FragColor=vec4(clamp(m,.0,1.),opacity);
}
`
export const passFS=`
varying vec2 vUv;
uniform sampler2D sampleMap;
void main(){gl_FragColor=vec4(texture2D(sampleMap,vUv).rgb,1.);}
`
