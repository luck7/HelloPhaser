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
attribute vec2 pos;varying vec2 local;uniform float mode;
void main(){local=pos*vec2(.57,.70);vec3 q=vec3(local,.170);
vec3 p=mode<.5?onStand(q):midBook(vec3(local,.084),time);
gl_Position=proj(p);}