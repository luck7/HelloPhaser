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
attribute vec4 seed;uniform float dayTime,pixel;varying float glow;varying vec3 sunUV;
void main(){
 vec3 p=mix(vec3(-3.55,-5.85,.42),vec3(2.55,11.8,4.78),seed.xyz);
 p+=vec3(.13*sin(dayTime*.31+seed.w*25.),.12*cos(dayTime*.23+seed.y*25.),.085*sin(dayTime*.49+seed.x*36.));
 glow=arcade(p)*(.21+.45*seed.w)*exp(-.25*(p.x+3.6));sunUV=sunClip(p).xyz*.5+.5;
 vec4 clip=proj(p);gl_Position=clip;gl_PointSize=clamp(pixel*(1.+seed.z*1.15)/max(.63,clip.w*.37),1.,3.4*pixel);}