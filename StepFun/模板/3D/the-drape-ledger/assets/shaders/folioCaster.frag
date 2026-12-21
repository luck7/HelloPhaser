precision highp float;

float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return noise(p)*.50+noise(p*2.13)*.27+noise(p*4.51)*.15+noise(p*9.77)*.08;}
vec3 spin(vec3 p,vec3 n,float a){return p*cos(a)+cross(n,p)*sin(a)+n*dot(n,p)*(1.-cos(a));}
vec3 worldBook(vec3 p){float c=.8910065,s=.4539905;vec3 b=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);return vec3(-.72,-2.18,1.03)+vec3(.970296*b.x-.241922*b.y,.241922*b.x+.970296*b.y,b.z);}
vec4 encodeZ(){float z=gl_FragCoord.z*255.;return vec4(floor(z)/255.,fract(z),0.,1.);}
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

 varying float alpha,ident,hero;varying vec2 st;uniform float widePass,time;
 void main(){if(alpha<.46)discard;trimTornPage(st,ident,widePass,time);
 if(widePass>.5&&time>31.65){float begin=mix(33.+hash(vec2(ident,6.))*.95,31.65,hero);
 if(smoothstep(begin,begin+2.55,time)*1.18>(1.-st.x)*.61+st.y*.18+fb(st*9.+ident*.31)*.24)discard;}
 gl_FragColor=encodeZ();}