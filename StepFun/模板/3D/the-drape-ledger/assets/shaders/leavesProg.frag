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

float tearTime(vec2 tile,float layer,float second){
 float stamp=(1.-tile.x)*.89+tile.y*.34+noise(tile*9.)*.14;
 return mix(10.86,25.52,second)+stamp+(4.-layer)*.065;
}

void trimTornPage(vec2 uv,float id,float wide,float t){
 if((wide<.5&&t>10.85&&t<35.4)||(wide>.5&&id>67.5&&id<69.5&&t>25.51)){
  vec2 grid=vec2(16.,21.);vec2 centre=(floor(clamp(uv,0.,.9999)*grid)+.5)/grid;
  float layer=id>67.5?4.:clamp(id/67.*3.,0.,3.);
  if(t>tearTime(centre,layer,wide)+.09)discard;
 }
}

varying vec2 st;varying float ident,edge,shine,alpha,hero,heat;uniform sampler2D leather,pages;uniform float time,widePass;
void main(){
 if(alpha<.002)discard;
 trimTornPage(st,ident,widePass,time);
 float cover=step(67.5,ident)*(1.-step(69.5,ident));float extra=step(69.5,ident);
 float noiseValue=fb(st*9.+ident*.31);float vanish=0.;
 if(widePass>.5 && cover<.5){
  float begin=mix(31.65,33.0+hash(vec2(ident,6.))*.95,1.-hero);
  float end=begin+2.55;
  float progress=smoothstep(begin,end,time);
  float field=(1.-st.x)*.61+st.y*.18+noiseValue*.24+.06*noise(st*84.);
  vanish=field-progress*1.18;if(progress>.0001 &&vanish<0.)discard;
 } 
 if(alpha<.994&&noise(st*91.+ident*3.)>alpha)discard;
 vec2 uv=gl_FrontFacing?st:vec2(1.-st.x,st.y);float i=mod(ident,8.);
 vec3 c=texture2D(pages,(clamp(uv,.004,.996)+vec2(mod(i,4.),floor(i/4.)))/vec2(4.,2.)).rgb;
 c=c*mix(vec3(.95,.88,.77),vec3(.87,.75,.61),widePass)*shine;
 if(edge>.5)c=vec3(.70,.52,.32)*(.81+.19*sin(ident*1.7));
 if(cover>.5){
  vec3 src=texture2D(leather,uv).rgb;
  float gilt=smoothstep(.27,.74,src.r)*smoothstep(.055,.23,src.r-src.b);
  float halo=0.;for(int k=0;k<6;k++){float ang=float(k)*1.047;vec3 b=texture2D(leather,uv+vec2(cos(ang)*.007,sin(ang)*.005)).rgb;halo+=smoothstep(.28,.72,b.r)*smoothstep(.06,.23,b.r-b.b);}
  c=src*vec3(.91,.65,.54)+vec3(.82,.56,.24)*gilt*(.56+heat*.40)+vec3(.86,.46,.15)*halo*(.034+.025*heat);
  if(edge>.5)c=vec3(.095,.047,.035)+vec3(.28,.16,.07)*(.54+.46*heat);
 }
 if(extra>.5&&ident<80.5){
  float v=st.y,u=st.x*2.-1.;float shaft=.12*sin(v*3.1);
  float vane=max(0.,sin(clamp((v-.14)/.86,0.,1.)*3.14159));
  float barbs=.5+.5*cos((v*48.-abs(u-shaft)*6.6)*6.283);
  float form=pow(vane,.78)*(.83+.09*sign(u))-.075*barbs;
  if(abs(u-shaft)>max(.026*(1.-v),form))discard;
  c=mix(vec3(.66,.54,.39),vec3(.94,.89,.76),.23+.46*barbs+.23*shine);
 }
 if(widePass>.5 && cover<.5 && time>mix(31.65,33.0+hash(vec2(ident,6.))*.95,1.-hero)){
  c*=mix(.17,1.,smoothstep(.009,.09,vanish));
  c+=vec3(.91,.53,.20)*exp(-max(.0,vanish)*71.)*.98+vec3(.26,.115,.047)*exp(-max(.0,vanish)*25.);
 }
 float sun=sunOnPaper();c*=mix(vec3(.945,.95,.97),vec3(1.10,1.05,.99),sun);
 gl_FragColor=vec4(min(c*.94,vec3(.90,.865,.82)),1.);}