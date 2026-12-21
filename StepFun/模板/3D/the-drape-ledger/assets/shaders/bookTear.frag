precision highp float;

float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return noise(p)*.50+noise(p*2.13)*.27+noise(p*4.51)*.15+noise(p*9.77)*.08;}
vec3 spin(vec3 p,vec3 n,float a){return p*cos(a)+cross(n,p)*sin(a)+n*dot(n,p)*(1.-cos(a));}
vec3 worldBook(vec3 p){float c=.8910065,s=.4539905;vec3 b=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);return vec3(-.72,-2.18,1.03)+vec3(.970296*b.x-.241922*b.y,.241922*b.x+.970296*b.y,b.z);}
uniform sampler2D shadowMap;varying vec3 sunCoord;
float sunOnPaper(){vec2 z=texture2D(shadowMap,vec2(sunCoord.x,.8*sunCoord.y)).rg;
 return smoothstep(-.00055,.00055,z.r+z.g/255.-sunCoord.z+.00052);}
uniform sampler2D leather,pages;varying vec2 texUV;varying float cover,opacity,turnLight,plate;
void main(){if(opacity<.025)discard;
 vec3 c=cover>.5?texture2D(leather,texUV).rgb:texture2D(pages,(texUV+vec2(mod(plate,4.),0.))/vec2(4.,2.)).rgb;
 vec2 edge=min(fract(texUV*vec2(16.,21.)),1.-fract(texUV*vec2(16.,21.)));
 float rim=1.-smoothstep(.018,.09,min(edge.x,edge.y));
 float sun=sunOnPaper();c*=mix(vec3(.90,.92,.96),vec3(1.10,1.04,.98),sun);
 gl_FragColor=vec4(c*turnLight+rim*vec3(.38,.23,.09),opacity);}