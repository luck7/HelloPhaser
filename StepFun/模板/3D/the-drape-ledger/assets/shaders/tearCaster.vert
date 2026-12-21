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

float tearTime(vec2 tile,float layer,float second){
 float stamp=(1.-tile.x)*.89+tile.y*.34+noise(tile*9.)*.14;
 return mix(10.86,25.52,second)+stamp+(4.-layer)*.065;
}

attribute vec2 uv,centre;attribute float layer;attribute vec4 seed;
varying vec3 sunCoord;
uniform float second;varying vec2 texUV;varying float cover,opacity,turnLight,plate;
void main(){
 cover=step(3.5,layer);texUV=uv;plate=layer;
 float t=time-tearTime(centre,layer,second);
 float u=smoothstep(0.,3.64+seed.z*.48,t);
 vec3 sizes=vec3(mix(.63,.66,cover),mix(.86,.89,cover),1.);
 float z=mix(-.008+layer*.022,.083,cover);
 vec3 q=vec3((centre-.5)*sizes.xy,z);
 vec3 centre3=mix(onStand(q+vec3(0,0,.084)),midBook(q,time),second);
 vec3 spine=mix(onStand(vec3(-.29,0.,.16)),focus,second);
 vec4 order=vec4(centre.y,.5+.45*sin(centre.x*4.+layer*.3),seed.y,seed.w);
 vec3 target=roomDrift(seed,time);
 vec3 pos=unwind(centre3,spine,target,u,order);
 vec2 delta=(uv-centre)*sizes.xy;
 vec3 piece=mix(onStand(q+vec3(delta,.084))-onStand(q+vec3(0,0,.084)),midBook(q+vec3(delta,0.),time)-midBook(q,time),second);
 float rotation=u*(5.+seed.y*6.5);
 piece=spin(piece,normalize(vec3(.2+seed.y,.3+seed.z,.52)),rotation)*(1.+.36*sin(u*3.14));
 opacity=smoothstep(-.05,.13,t)*(1.-smoothstep(4.1,5.7,t));
 turnLight=.80+.20*cos(rotation);
 sunCoord=sunClip(pos+piece).xyz*.5+.5;gl_Position=sunClip(pos+piece);
}