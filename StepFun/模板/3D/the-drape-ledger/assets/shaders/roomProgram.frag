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

uniform sampler2D photo0,photo1,photo2,photo3,photo4,photo5,shadowMap,metric;uniform float phase,liftShot,dayTime,shadowPixel;uniform vec3 visitor;
varying vec3 normal;varying float fabric;
uniform mat4 cameras[7];uniform vec4 eyes[7];varying vec3 color,world;
float shadowTap(vec2 uv,float receiver){
 vec2 packedZ=texture2D(shadowMap,uv).rg;
 return smoothstep(-.00026,.00026,packedZ.r+packedZ.g/255.-receiver);
}
float daylight(vec3 p,vec3 n){
 vec3 s=sunClip(p+n*.009).xyz*.5+.5;
 vec2 uv=vec2(s.x,.8*s.y);vec2 px=shadowPixel*vec2(1.,.8);
 float z=s.z-.00046-.00050*(1.-abs(dot(n,ray)));
 float sun=(shadowTap(uv,z)*2.+shadowTap(uv+px*vec2(1.4,.55),z)+shadowTap(uv+px*vec2(-1.4,-.55),z)+shadowTap(uv+px*vec2(.55,-1.4),z)+shadowTap(uv+px*vec2(-.55,1.4),z))/6.;
 vec2 dynamicUV=vec2(s.x*.25,.8+s.y*.2);
 return sun*mix(.37,1.,shadowTap(dynamicUV,s.z-.0013));
}
void main(){
 vec3 sum=vec3(0.);float weights=0.;vec3 viewRay=normalize(world-visitor);
 vec3 c;
 if(liftShot>.5){
  vec4 clip=cameras[0]*vec4(world,1.);
  c=texture2D(photo0,clip.xy/clip.w*.5+.5).rgb;
 }else{
 for(int j=0;j<6;j++){
  vec4 clip=cameras[j]*vec4(world,1.);if(clip.w<=.06)continue;
  vec2 p=clip.xy/clip.w*.5+.5;float border=min(min(p.x,1.-p.x),min(p.y,1.-p.y));if(border<0.)continue;
  float idx=eyes[j].w;vec2 atlas=(clamp(p,vec2(.001),vec2(.999))+vec2(mod(idx,4.),floor(idx/4.)))/vec2(4.,8.);
  vec4 packedDepth=texture2D(metric,atlas);float z=dot(packedDepth.ra,vec2(256.,1.))*48./257.;
  float tol=.033+.0065*clip.w;float err=abs(clip.w-z);
  float ok=1.-smoothstep(tol,tol*3.,err);if(ok<=.0)continue;
  float agreement=max(.06,dot(normalize(world-eyes[j].xyz),viewRay));
  float dist=length(visitor-eyes[j].xyz);
  float weight=ok*smoothstep(0.,.04,border)*(.08+.92*pow(agreement,3.))/(.10+dist*dist*.27);
  vec3 sampled=vec3(0.);if(j==0)sampled=texture2D(photo0,p).rgb;else if(j==1)sampled=texture2D(photo1,p).rgb;else if(j==2)sampled=texture2D(photo2,p).rgb;else if(j==3)sampled=texture2D(photo3,p).rgb;else if(j==4)sampled=texture2D(photo4,p).rgb;else sampled=texture2D(photo5,p).rgb;
  weight*=max(.025,weight)*clamp(length(vec3(cameras[j][0].x,cameras[j][1].x,cameras[j][2].x)),.6,2.5);
  sum+=weight*sampled;weights+=weight;
 }
 c=mix(color,sum/max(.000001,weights),smoothstep(.0003,.028,weights));}
 float a=10.1+min(5.,distance(world,vec3(-.72,-2.18,1.14))*.40);
 float dusk=smoothstep(a,a+2.8,phase)*(1.-smoothstep(33.6+(a-10.)*.43,35.1+(a-10.)*.43,phase));
 vec3 n=normalize(normal+.00001);float facing=max(dot(n,-ray),0.);
 float visibility=daylight(world,n);
 float direct=visibility*facing;
 float warmth=.95+.05*sin(dayTime*.19+world.y*.31);
 c*=mix(vec3(.94,.956,.981),vec3(1.135,1.069,.996),direct);
 c+=vec3(.105,.070,.028)*direct*warmth*(.28+.72*sqrt(max(c,vec3(0.))));
 vec3 h=normalize(-ray-viewRay);float sheen=pow(max(dot(n,h),0.),fabric>1.5?49.:16.);
 c+=vec3(.14,.106,.061)*sheen*visibility*(fabric>.5&&fabric<2.5?.85:.20);
 float path=min(10.,length(world-visitor));
 float mist=0.;for(int i=0;i<4;i++){
  vec3 p=visitor+viewRay*(path*(float(i)+.5)*.25);
  vec3 s=sunClip(p).xyz*.5+.5;
  mist+=arcade(p)*shadowTap(vec2(s.x,s.y*.8),s.z-.0005)*exp(-.21*max(p.x+3.7,0.));
 }
 c+=vec3(.027,.022,.014)*(.25*mist)*path*.64;
 if(dusk>.0001){float ash=noise(world.xy*6.4+world.z*4.1)*.12;c=mix(c,c*vec3(.21,.23,.26),smoothstep(ash,.88+ash,dusk));c+=vec3(.18,.115,.055)*sin(dusk*3.14159)*(.3+.7*ash);}
 float lantern=max(1.-smoothstep(11.7,13.25,phase),smoothstep(35.3,36.8,phase));
 float distanceToBook=length((world-vec3(-.72,-2.18,1.14))*vec3(1.02,1.,1.3));
 c+=lantern*vec3(.29,.145,.041)*exp(-3.7*distanceToBook)*(1.-c*.65);
 c*=.96;c-=vec3(.065)*smoothstep(.71,1.,max(c.r,max(c.g,c.b)));gl_FragColor=vec4(max(c,vec3(0.)),1.);
}