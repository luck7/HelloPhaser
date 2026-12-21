precision highp float;

float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return noise(p)*.50+noise(p*2.13)*.27+noise(p*4.51)*.15+noise(p*9.77)*.08;}
vec3 spin(vec3 p,vec3 n,float a){return p*cos(a)+cross(n,p)*sin(a)+n*dot(n,p)*(1.-cos(a));}
vec3 worldBook(vec3 p){float c=.8910065,s=.4539905;vec3 b=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);return vec3(-.72,-2.18,1.03)+vec3(.970296*b.x-.241922*b.y,.241922*b.x+.970296*b.y,b.z);}
uniform sampler2D shadowMap;varying vec3 sunUV;varying float glow;
 void main(){vec2 d=gl_PointCoord*2.-1.;float r=dot(d,d);if(r>=1.||glow<.012)discard;
 vec2 z=texture2D(shadowMap,vec2(sunUV.x,sunUV.y*.8)).rg;
 float lit=smoothstep(-.0006,.0006,z.r+z.g/255.-sunUV.z+.0004);
 gl_FragColor=vec4(vec3(.99,.84,.61),glow*lit*(1.-r)*(1.-r));}