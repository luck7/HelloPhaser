precision highp float;

float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return noise(p)*.50+noise(p*2.13)*.27+noise(p*4.51)*.15+noise(p*9.77)*.08;}
vec3 spin(vec3 p,vec3 n,float a){return p*cos(a)+cross(n,p)*sin(a)+n*dot(n,p)*(1.-cos(a));}
vec3 worldBook(vec3 p){float c=.8910065,s=.4539905;vec3 b=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);return vec3(-.72,-2.18,1.03)+vec3(.970296*b.x-.241922*b.y,.241922*b.x+.970296*b.y,b.z);}

varying vec2 st,local;varying float light,heat,alpha,fibre;uniform sampler2D snapshot;
void main(){if(alpha<.035)discard;vec3 c=texture2D(snapshot,st).rgb;
 c=c*(.48+.57*light)+vec3(.10,.075,.042)*light;
 c+=vec3(.37,.22,.095)*heat*(.28+.45*fibre);
 if(fibre>.82){
  float nap=.5+.5*sin(local.y*7.+local.x*2.);
  c=mix(c,vec3(.68,.53,.40)*(.67+.33*light),.19)+nap*light*vec3(.064,.050,.034);
 }
 if(fibre>.962){
  float barb=.5+.5*cos(local.y*58.-abs(local.x)*10.);
  float shaft=exp(-abs(local.x-.035*sin(local.y*3.))*27.);
  c=vec3(.81,.73,.60)*(.59+.38*light)*(.74+.24*barb)+vec3(.18,.15,.09)*shaft;
 }
 float hem=smoothstep(.66,1.,max(abs(local.x),abs(local.y)));
 c+=vec3(.29,.17,.067)*hem*(.22+.78*heat)*light;
 gl_FragColor=vec4(min(c,vec3(.87,.82,.73)),alpha);}