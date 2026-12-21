precision highp float;

float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return noise(p)*.50+noise(p*2.13)*.27+noise(p*4.51)*.15+noise(p*9.77)*.08;}
vec3 spin(vec3 p,vec3 n,float a){return p*cos(a)+cross(n,p)*sin(a)+n*dot(n,p)*(1.-cos(a));}
vec3 worldBook(vec3 p){float c=.8910065,s=.4539905;vec3 b=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);return vec3(-.72,-2.18,1.03)+vec3(.970296*b.x-.241922*b.y,.241922*b.x+.970296*b.y,b.z);}
uniform vec3 ray,tangent,skyUp;
vec4 sunClip(vec3 p){
 vec3 q=p-vec3(.15,2.95,2.1);
 return vec4(dot(q,tangent)/11.7,dot(q,skyUp)/6.8,dot(q,ray)/13.,1.);
}
float arcade(vec3 p){
 float reach=(p.x+3.70)/ray.x;
 vec2 w=p.yz-reach*ray.yz;
 float bay=mod(w.x+4.60+1.54,3.08)-1.54;
 float arch=1.31-length(vec2(bay,max(w.y-3.09,0.)));
 float sash=min(abs(bay)-.025,min(abs(w.y-2.17),abs(w.y-3.09))-.026);
 return smoothstep(-.035,.065,min(arch,sash))*smoothstep(.46,.58,w.y)
       *smoothstep(-6.21,-6.08,w.x)*(1.-smoothstep(11.98,12.16,w.x))*step(0.,reach);
}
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

attribute vec2 uv;attribute float id,side,offsetZ;varying vec2 st;varying float ident,edge,shine,alpha,hero,heat;
varying vec3 sunCoord;
uniform float widePass,reform;
void main(){st=uv;ident=id;edge=side;hero=1.-step(.5,abs(id-31.));
 float cover=step(67.5,id)*(1.-step(69.5,id));float extra=step(69.5,id);
 float top=step(68.5,id);float layer=min(id,67.);float n=layer/67.;
 float k=hash(vec2(id+.51,24.)),h=hash(vec2(4.,id+.735)),w=hash(vec2(id+4.7,7.1));
 vec3 q=vec3((uv.x-.5)*mix(.63,.66,cover),(uv.y-.5)*mix(.86,.89,cover),mix((n-.5)*.13,mix(-.075,.083,top),cover)+offsetZ*mix(.0021,.011,cover));
 vec3 pos=onStand(q+vec3(0,0,.084));
 float release=smoothstep(12.3,12.6,time);
 alpha=max(1.-release,reform)*(1.-extra);shine=.96;heat=smoothstep(4.5,6.4,time)*(1.-smoothstep(10.7,13.,time));
 if(widePass>.5){
  pos=assembled(uv,layer,time);float spread=1.-smoothstep(18.3+n*.9,22.2+n*1.1,time);
  pos+=vec3(0,0,offsetZ*.0021);
  alpha=smoothstep(17.25+n*2.15,18.55+n*2.25,time)*(1.-extra);
  if(cover>.5){
   float arrival=smoothstep(21.8+top*.6,23.7+top*.6,time);
   float theta=(1.-smoothstep(22.85,24.55,time))*1.12*top;
   vec3 hinge=vec3(-.33,0.,q.z);
   q=hinge+spin(q-hinge,vec3(0,-1,0),theta);q.z+=(1.-arrival)*mix(-.25,.45,top);
   pos=midBook(q,time);alpha=arrival*(1.-smoothstep(26.85,27.1,time));
  }
  heat=smoothstep(23.55,25.5,time);
  if(cover<.5){
   float scatter=smoothstep(25.90+k*.40,27.6+k*1.05,time);
   float flight=max(0.,time-26.);
   float firstLeaf=1.-step(.5,abs(id-45.));
   float openingLeaf=firstLeaf*smoothstep(25.99,27.,time)*(1.-smoothstep(28.8,30.4,time));
   float heroTime=hero*smoothstep(28.5,31.55,time);
   vec4 driftSeed=vec4(k,w,h,fract(id*.618));
   vec3 center=mix(roomDrift(driftSeed,time),inView(.16+.04*sin(flight),-.03,1.32),heroTime);
   center=mix(center,inView(-.31,-.05,1.9),openingLeaf);
   float u=uv.x-.5,v=uv.y-.5;
   float feather=extra*(1.-step(80.5,id));float len=mix(mix(.30,.64,k),.59,heroTime);float width=mix(.70,.21,feather);
   float wobble=flight*(.41+.29*w)+id*1.78;
   vec3 leaf=vec3(u*width,v,.17*u*u+.11*sin(v*3.+wobble)*u+.08*cos(uv.x*4.+wobble)*v)*len;
   leaf=spin(leaf,vec3(1,0,0),mix(.63*sin(wobble*.68),.22,heroTime));
   leaf=spin(leaf,vec3(0,1,0),mix(1.55*sin(wobble*.85),-.28,heroTime));
   leaf=spin(leaf,vec3(0,0,1),mix(mix(.70*sin(wobble*.48)+(.5-k)*.8,.22,openingLeaf),-.18,heroTime));
   vec3 dest=center+camR*leaf.x+camU*leaf.y+camF*leaf.z;
   pos=unwind(pos,focus,dest,scatter,driftSeed);shine=mix(.9,.47+.53*abs(cos(wobble*.69)),scatter);
   alpha=max(alpha,scatter)*smoothstep(17.2,17.9,time);
   heat=0.;
  }
 }
 sunCoord=sunClip(pos).xyz*.5+.5;gl_Position=sunClip(pos);}