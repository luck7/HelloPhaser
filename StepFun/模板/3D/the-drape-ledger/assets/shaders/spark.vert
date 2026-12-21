precision highp float;

float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return noise(p)*.50+noise(p*2.13)*.27+noise(p*4.51)*.15+noise(p*9.77)*.08;}
vec3 spin(vec3 p,vec3 n,float a){return p*cos(a)+cross(n,p)*sin(a)+n*dot(n,p)*(1.-cos(a));}
vec3 worldBook(vec3 p){float c=.8910065,s=.4539905;vec3 b=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);return vec3(-.72,-2.18,1.03)+vec3(.970296*b.x-.241922*b.y,.241922*b.x+.970296*b.y,b.z);}
uniform mat4 VP;uniform vec2 crop;uniform float time;
uniform vec3 eye,camR,camU,camF;
vec4 proj(vec3 p){vec4 c=VP*vec4(p,1.);c.xy*=crop;return c;}
vec3 inView(float x,float y,float dist){return eye+dist*(camF+camR*x*.61+camU*y*.37);}

const vec3 focus=vec3(-.60,-1.85,1.74);
vec3 midBook(vec3 local,float t){
 float tilt=.10+1.28*smoothstep(23.5,25.45,t);
 float yaw=-.20+.30*smoothstep(19.,25.,t);
 local*=1.-.20*smoothstep(23.5,25.3,t);local=spin(local,vec3(1,0,0),tilt);
 local=spin(local,vec3(0,0,1),yaw);
 return focus+vec3(-local.y,local.x,local.z)+vec3(0,0,.017*sin(t*2.0));
}
vec3 onStand(vec3 p){return worldBook(vec3(p.x*.79,p.y*.83,p.z*.85+.041));}
vec3 assembled(vec2 uv,float index,float t){
 float n=index/67.;float spread=1.-smoothstep(18.3+n*.9,22.2+n*1.1,t);
 vec3 q=vec3((uv.x-.5)*.63,(uv.y-.5)*.86,(n-.5)*.13);
 q.z+=spread*(n-.32)*1.26+spread*.045*sin(uv.x*3.+n*9.+t*2.);
 q.x+=spread*.063*sin(n*7.+t*.6);q.y+=spread*.043*cos(n*6.+t*.8);
 q=spin(q,vec3(0,0,1),spread*(n-.5)*.33);
 return midBook(q,t);
}
float arrival(vec3 pos,vec2 st){
 return 10.70+distance(pos,vec3(-.72,-2.18,1.14))*.23+.45*noise(st*9.);
}

vec3 roomDrift(vec4 r,float t){
 // Each piece follows a different current through a fixed volume of the atelier.
 float phase=6.283*r.w;
 float x=mix(-3.12,3.55,r.x);
 float y=mix(-5.12,10.96,r.y);
 float z=mix(.76,4.48,r.z);
 float breeze=.47*t+.37*y+phase;
 return vec3(x+.42*sin(breeze)+.16*sin(t*.82+y),
             y+.48*cos(.31*t+x+phase)+.19*sin(.78*t+z),
             z+.29*sin(.63*t+.54*x+phase)+.10*cos(breeze));
}
vec3 releasePath(vec3 origin,vec3 end,float u,vec4 r){
 float arc=4.*u*(1.-u);
 return mix(origin,end,u)+arc*vec3(.46*sin(r.w*6.283),.58*cos(r.x*6.283),.48+.52*r.z);
}
vec3 unwind(vec3 p,vec3 spine,vec3 dest,float u,vec4 seed){
 float rad=(.24+3.55*u)*smoothstep(0.,.24,u);
 float theta=.62+seed.x*1.92+seed.y*.44+u*(9.9+1.25*seed.z);
 vec2 arc=vec2(cos(theta),sin(theta));
 vec3 spiral=spine+vec3(rad*arc.x,rad*(arc.y*.84+.53),u*(.94+.50*seed.y)+rad*.21*arc.x);
 return mix(mix(p,spiral,smoothstep(0.,.22,u)),dest,smoothstep(.60,1.,u));
}
attribute vec3 start;attribute vec2 sourceUV;attribute vec4 rnd;uniform float pixel;varying float intensity,temperature;
void main(){
 float tick=fract(time*(.43+rnd.w*.7)+rnd.y),a=rnd.x*6.283;
 vec3 p=worldBook(vec3((rnd.x-.5)*.50+.057*tick*sin(a+time), (rnd.z-.5)*.74,.14+tick*tick*(.38+.43*rnd.w)));
 float beat=smoothstep(4.85,6.95,time)*(1.-smoothstep(12.8,14.3,time));
 float gain=beat*step(rnd.z,.22)*sin(3.14159*tick);
 float bind=arrival(start,sourceUV);
 float peel=smoothstep(bind-1.35,bind+.6,time);
 if(time>9.0 && rnd.z>.23){
  vec3 plume=start+vec3(.045*sin(a+time*1.2),.03*cos(a+time),.16+.52*tick)*peel;
  p=releasePath(plume,roomDrift(rnd,time),smoothstep(bind,bind+2.25,time),rnd);
  gain=(smoothstep(bind-1.45,bind-.2,time)*(1.-smoothstep(17.5,19.7,time)))*(.54+.46*sin(time*1.02+a));
 }
 if(time>25.55){
  float disp=smoothstep(25.87,26.8+1.6*rnd.y,time);
  p=releasePath(focus,roomDrift(rnd.yzxw,time+3.),disp,rnd);p=mix(p,start,smoothstep(33.1+rnd.w,35.15+rnd.w*1.6,time));
  gain=disp*(1.-smoothstep(35.7+rnd.y,37.2+rnd.y*.4,time))*(.68+.32*sin(.92*time+a));
 }
 vec4 clip=proj(p);gl_Position=clip;
 gl_PointSize=clamp(pixel*(.55+2.9*pow(rnd.y,3.))/(.39*max(.32,clip.w)),1.,10.*pixel);
 intensity=gain*(.35+.50*pow(.5+.5*sin(time*1.45+rnd.w*70.),2.));temperature=rnd.y;}