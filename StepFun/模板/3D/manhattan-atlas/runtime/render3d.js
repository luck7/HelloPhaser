(() => {
'use strict';
const {tiles,size:T}=window.EveningMaterials;
const toRGB=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
function shadeColor(f){return .77+.12*Math.abs(f.n[1])+.16*Math.max(0,-f.n[0]*.87-f.n[2]*.48)}
const vert=`attribute vec3 pos;attribute vec2 uv;attribute vec3 col;attribute float mat;
uniform vec3 eye;uniform vec4 turn;uniform vec2 lens;uniform vec4 placement;uniform vec2 articular;
varying vec2 tex;varying vec3 tint;varying float layer;varying float depth;varying vec3 world;
void main(){vec3 q=pos;float swing=articular.y;float dy=q.y-.79;
q.y=.79+dy*cos(swing)-q.z*sin(swing);q.z=dy*sin(swing)+q.z*cos(swing);
float sn=sin(placement.w),cs=cos(placement.w);
world=vec3(q.x*cs+q.z*sn,q.y,-q.x*sn+q.z*cs)+placement.xyz;
vec3 v=world-eye;float x=v.x*turn.x+v.z*turn.y;float d=v.x*turn.y-v.z*turn.x;float y=v.y*turn.z-d*turn.w;d=d*turn.z+v.y*turn.w;
gl_Position=vec4(x*lens.x,y*lens.y,d*1.0008-.148,d);tex=uv;tint=col;layer=mat;depth=d;}`;
const frag=`precision highp float;
varying vec2 tex;varying vec3 tint;varying float layer;varying float depth;varying vec3 world;
uniform sampler2D atlas;uniform vec3 eye;uniform vec4 footprint[7];uniform vec4 lamp[12];uniform vec3 hue[12];uniform vec3 fog;uniform float clock;uniform float arrival;uniform float lite;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.54);}
void main(){
float m=floor(layer+.5),tile=m;vec2 local=fract(tex);
if(m>=1.&&m<=4.){float variant=floor(hash(floor(tex)+floor(world.xz*.012))*4.);if(variant>0.)tile=31.+(variant-1.)*4.+m;}
vec2 cell=vec2(mod(tile,8.),floor(tile/8.));vec2 coord=(cell+(local*510.+1.)/512.)*.125;
vec4 sampleColor=texture2D(atlas,coord);vec3 albedo=(m==0.||m==16.||m==17.||m==18.)?vec3(1.):sampleColor.rgb;vec3 viewDir=normalize(eye-world);if(m==28.&&sampleColor.a<.47)discard;
if(m==55.){vec3 ray=reflect(-viewDir,vec3(1.,0.,0.));float bearing=atan(ray.z,ray.x);float facet=floor(bearing*18.);float roof=.05+.36*hash(vec2(facet,19.));float wall=1.-smoothstep(roof-.012,roof+.012,ray.y);float pane=step(.87,fract(bearing*145.))*step(.60,fract(ray.y*44.));vec3 reflected=mix(vec3(.45,.49,.59),vec3(.20,.24,.33)+pane*vec3(.43,.31,.15),wall);float grazing=pow(1.-abs(viewDir.x),2.5);gl_FragColor=vec4(reflected,.065+.255*grazing);return;}
if(m==30.){float radius=length(local-.5)*2.;float alpha=pow(max(0.,1.-radius),4.2);gl_FragColor=vec4(tint,alpha*.59);return;}
if(m==16.){gl_FragColor=vec4(mix(min(vec3(1.),tint*1.14),fog,smoothstep(86.,180.,depth)*.32),1.);return;}
vec3 ambient=vec3(.39,.44,.57);vec3 c=albedo*tint*ambient;
if(m==28.)c=albedo*mix(tint,vec3(.6,.66,.62),.45)*vec3(.66,.73,.77);bool facade=m>=1.&&m<=4.;bool display=(m>=51.&&m<=58.)||m==48.||m==49.||m==44.||m==45.||m==8.||m==9.||m==10.||(m>=19.&&m<=27.);
if(facade||display){float e=smoothstep(.025,.24,albedo.r-albedo.b)*smoothstep(.32,.90,albedo.r);if(display)e=max(e,smoothstep(.65,.94,albedo.r)*.82);
c=mix(albedo*mix(tint,vec3(1.),.42)*vec3(.53,.57,.72),albedo*vec3(1.12,1.01,.91),e); }
// Light the painted letterforms in reading order, leaving the metal sign face exposed.
if(m==9.||(m>=19.&&m<=22.)){
 float fieldId=m==9.?50.:m+41.;
 vec2 origin=vec2(mod(fieldId,8.),floor(fieldId/8.));
 float sd=texture2D(atlas,(origin+(local*510.+1.)/512.)*.125).r;
 float edge=clamp(.036+.0013*depth,.036,.13);
 float letter=smoothstep(.5-edge,.5+edge,sd);
 float index=m==9.?floor(local.y*6.)/6.:floor(local.x*12.)/12.;
 float lit=smoothstep(index*.52,index*.52+.38,arrival);
 vec3 board=m==9.?vec3(.49,.19,.17):(m==19.?vec3(.23,.19,.225):m==20.?vec3(.21,.25,.27):m==21.?vec3(.29,.16,.195):vec3(.20,.20,.245));
 vec3 enamel=m==21.?vec3(.98,.77,.62):vec3(1.,.885,.705);float interior=m==9.?step(.062,local.x)*step(local.x,.938):step(.075,local.y)*step(local.y,.926);
 c=mix(c,mix(board,enamel*(.42+.58*lit)+vec3(.09,.045,.012)*sin(lit*3.14159),letter),interior);
}
if(m==17.)c=tint*vec3(.74,.76,.86)+vec3(.039,.06,.11)*pow(1.-abs(viewDir.y),4.);
if(m==18.)c=mix(vec3(.08,.12,.19),vec3(.51,.44,.49),pow(1.-abs(viewDir.y),5.))*.74;
bool ground=m==5.||m==6.||m==7.;
if(m==5.||m==6.){float shadow=0.;if(lite<.5){for(int j=0;j<7;j++){vec4 a=footprint[j];vec2 offset=(world.xz-a.xy)*a.zw;shadow=max(shadow,(1.-smoothstep(.46,1.22,length(offset)))*step(.01,a.z));}}c*=1.-shadow*.65;}if(m==6.)c*=vec3(.62,.65,.73);
float grain=albedo.r*.78+.32; if(m==7.)c=vec3(.072,.12,.19)+.25*albedo*grain;
if(lite>.5){for(int i=0;i<2;i++){vec3 l=lamp[i].xyz-world;float power=lamp[i].w/(1.+dot(l,l)*.62);float response=ground?.18:(facade||display?.12:(m==17.?.08:m==18.?.025:.24));c+=hue[i]*albedo*tint*power*response;}}
else{for(int i=0;i<12;i++){vec3 l=lamp[i].xyz-world;float squared=dot(l,l);float power=lamp[i].w;
float irradiance=power/(1.+squared*.62);
vec3 diffuse=albedo*tint;
float response=ground?.25:(facade||display?.14:(m==17.? .095:m==18.?.03:.28));
c+=hue[i]*diffuse*irradiance*response;
if(ground){vec2 along=normalize(eye.xz-lamp[i].xz+vec2(.0001));vec2 delta=world.xz-lamp[i].xz;
float across=abs(delta.x*along.y-delta.y*along.x),toward=dot(delta,along);
float width=m==7.?.4: .24;float lengthwise=m==7.?12.:6.5;
float ripple=m==7.?(.35+.65*pow(.5+.5*sin(world.z*11.+world.x*2.1+clock*1.1),3.)):grain*grain;
float streak=exp(-across/(width+.037*max(0.,toward)))*exp(-max(toward,0.)/lengthwise)*smoothstep(-1.1,.15,toward);
c+=hue[i]*power*streak*ripple*(m==7.?.50:m==5.?.075:.23)/(1.+.06*abs(l.y));}}}
float haze=smoothstep(22.,162.,depth)*.51;
c=min(c,vec3(.77))+vec3(.22)*(1.-exp(-max(c-vec3(.77),vec3(0.))/.24));gl_FragColor=vec4(mix(c,fog,haze),1.);}`;
function glRenderer(canvas){const g=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:false});if(!g)return null;
 const debug=g.getExtension('WEBGL_debug_renderer_info'),gpuName=debug?g.getParameter(debug.UNMASKED_RENDERER_WEBGL):'',softwareGPU=/swiftshader|llvmpipe|software/i.test(gpuName);
 const compile=(type,src)=>{const s=g.createShader(type);g.shaderSource(s,src);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));return s};
 const program=g.createProgram();g.attachShader(program,compile(g.VERTEX_SHADER,vert));g.attachShader(program,compile(g.FRAGMENT_SHADER,frag));g.linkProgram(program);if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));g.useProgram(program);
 const sheet=document.createElement('canvas'),ts=Math.min(T,g.getParameter(g.MAX_TEXTURE_SIZE)/8);sheet.width=sheet.height=ts*8;const ac=sheet.getContext('2d');tiles.forEach((c,i)=>{if(c)ac.drawImage(c,(i%8)*ts,Math.floor(i/8)*ts,ts,ts)});
 const texture=g.createTexture();g.bindTexture(g.TEXTURE_2D,texture);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,sheet);g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);const aniso=g.getExtension('EXT_texture_filter_anisotropic');if(aniso)g.texParameterf(g.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,g.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));sheet.width=sheet.height=1;
 const attrs=['pos','uv','col','mat'].map(k=>g.getAttribLocation(program,k));attrs.forEach(i=>g.enableVertexAttribArray(i));const un=Object.fromEntries(['eye','turn','lens','fog','placement','articular','lamp[0]','hue[0]','footprint[0]','clock','arrival','lite'].map(k=>[k,g.getUniformLocation(program,k)]));
 const cache=new WeakMap();function buffer(model,lite=false){let meshes=cache.get(model);if(!meshes){meshes={};cache.set(model,meshes)}const key=lite?'lite':'full';if(meshes[key])return meshes[key];const values=[],glass=[];const faces=lite?model.faces.filter(f=>{if(f.m!==0)return true;const [a,b,c]=f.p,ux=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],vx=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];return Math.hypot(ux[1]*vx[2]-ux[2]*vx[1],ux[2]*vx[0]-ux[0]*vx[2],ux[0]*vx[1]-ux[1]*vx[0])>=.02}):model.faces;for(const f of faces){const dest=f.m===55?glass:values;let shade=f.m===16?1:shadeColor(f);for(let k=1;k<f.p.length-1;k++)for(const j of [0,k,k+1])dest.push(...f.p[j],...f.uv[j],...f.c.map(v=>v*shade),f.m)}
 const handle=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,handle);const data=new Float32Array(values.length+glass.length);data.set(values);data.set(glass,values.length);g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);const mesh={handle,n:values.length/9,glass:glass.length/9};meshes[key]=mesh;return mesh}
 function bind(handle){g.bindBuffer(g.ARRAY_BUFFER,handle);[3,2,3,1].forEach((n,i)=>g.vertexAttribPointer(attrs[i],n,g.FLOAT,false,36,[0,12,20,32][i]))}
 const glowVbo=g.createBuffer();g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.clearColor(0,0,0,0);
 const draw=(b,cam,w,h,fov,t,actors,lights,liteMode)=>{if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;g.viewport(0,0,w,h);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
 g.uniform3f(un.eye,cam.x,cam.y,cam.z);g.uniform4f(un.turn,cam.cy,cam.sy,cam.cp,cam.sp);g.uniform2f(un.lens,h/w*fov,fov);g.uniform3f(un.fog,.34,.32,.40);g.uniform1f(un.clock,t%900);g.uniform1f(un.arrival,cam.arrival??1);g.uniform1f(un.lite,liteMode?1:0);
 const nearest=actors.filter(a=>a.model.faces.length>190).sort((a,b)=>(a.x-cam.x)**2+(a.z-cam.z)**2-(b.x-cam.x)**2-(b.z-cam.z)**2).slice(0,7);
 const footprints=new Float32Array(28);nearest.forEach((a,i)=>footprints.set([a.x,a.z,.90,a.model.faces.some(f=>f.m===45)?.21:.40],i*4));g.uniform4fv(un['footprint[0]'],footprints);
 const lightPos=new Float32Array(48),lightColor=new Float32Array(36);
 lights.slice(0,12).forEach((l,i)=>{lightPos.set([l.x,l.y,l.z,l.power*2.45],i*4);lightColor.set(toRGB(l.color),i*3)});g.uniform4fv(un['lamp[0]'],lightPos);g.uniform3fv(un['hue[0]'],lightColor);
 const useLite=!!liteMode;
 function draw(model,x=0,y=0,z=0,yaw=0,tilt=0){const mesh=buffer(model,useLite);bind(mesh.handle);g.uniform4f(un.placement,x,y,z,yaw);g.uniform2f(un.articular,0,tilt);g.drawArrays(g.TRIANGLES,0,mesh.n)}
 draw(b);for(const a of actors)draw(a.model,a.x,a.y,a.z,a.yaw,a.tilt||0);
 const building=buffer(b,useLite);if(building.glass){bind(building.handle);g.uniform4f(un.placement,0,0,0,0);g.uniform2f(un.articular,0,0);g.enable(g.BLEND);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);g.depthMask(false);g.drawArrays(g.TRIANGLES,building.n,building.glass);g.depthMask(true);g.disable(g.BLEND)}
 const vs=[];for(const l of (liteMode?lights.slice(0,24):lights)){const rgb=toRGB(l.color),r=l.size*1.7,dx=cam.x-l.x,dy=cam.y-l.y,dz=cam.z-l.z,len=Math.hypot(dx,dy,dz)||1;
 for(const [x,y] of [[-1,1],[1,1],[1,-1],[-1,1],[1,-1],[-1,-1]])vs.push(l.x+.09*dx/len+r*(x*cam.cy-y*cam.sy*cam.sp),l.y+.09*dy/len+r*y*cam.cp,l.z+.09*dz/len+r*(x*cam.sy+y*cam.cy*cam.sp),(x+1)*.4999,(1-y)*.4999,...rgb,30)}
 bind(glowVbo);g.bufferData(g.ARRAY_BUFFER,new Float32Array(vs),g.DYNAMIC_DRAW);g.uniform4f(un.placement,0,0,0,0);g.uniform2f(un.articular,0,0);g.enable(g.BLEND);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE,g.ONE,g.ONE_MINUS_SRC_ALPHA);g.depthMask(false);g.drawArrays(g.TRIANGLES,0,vs.length/9);g.depthMask(true);g.disable(g.BLEND)};draw.software=softwareGPU;return draw}
function visibleActors(list,c){return list.filter(a=>{const dx=a.x-c.x,dz=a.z-c.z;return dx*dx+dz*dz<11000&&(dx*c.sy-dz*c.cy)>-4})}
function lightList(b,dynamic,c){return [...b.lights,...dynamic].map(l=>{const dx=l.x-c.x,dz=l.z-c.z;return [l,(dx*dx+dz*dz+12)/(l.power+.3)*(dx*c.sy-dz*c.cy< -5?3:1)]}).sort((a,b)=>a[1]-b[1]).slice(0,125).map(item=>item[0])}
function worldFaces(b,actors){const all=b.faces.slice();for(const a of actors){const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw),s=Math.sin(a.tilt||0),c=Math.cos(a.tilt||0);
 for(const f of a.model.faces){all.push({...f,p:f.p.map(([x,y,z])=>{const Y=.79+(y-.79)*c-z*s,Z=(y-.79)*s+z*c;return [x*cs+Z*sn+a.x,Y+a.y,-x*sn+Z*cs+a.z]})})}}return all}

function cameraView(p,cam){const x=p[0]-cam.x,y=p[1]-cam.y,z=p[2]-cam.z;let d=x*cam.sy-z*cam.cy;return [x*cam.cy+z*cam.sy,y*cam.cp-d*cam.sp,d*cam.cp+y*cam.sp]}
function software(g,b,cam,w,h,focal,actors,lights){const polys=[];for(const f of worldFaces(b,actors)){let verts=f.p.map((p,i)=>[...cameraView(p,cam),...f.uv[i]]);if(verts.every(p=>p[2]<.12))continue;
 if(verts.some(p=>p[2]<.12)){const clipped=[];for(let i=0;i<verts.length;i++){const a=verts[i],end=verts[(i+1)%verts.length];if(a[2]>=.12)clipped.push(a);if((a[2]<.12)!==(end[2]<.12)){let t=(.12-a[2])/(end[2]-a[2]);clipped.push(a.map((v,j)=>v+(end[j]-v)*t))}}verts=clipped}
 const proj=verts.map(p=>[w/2+p[0]*focal/p[2],h/2-p[1]*focal/p[2],p[3],p[4]]);
 if(proj.every(p=>p[0]<0)||proj.every(p=>p[0]>w)||proj.every(p=>p[1]<0)||proj.every(p=>p[1]>h))continue;
 polys.push([verts.reduce((s,p)=>s+p[2],0)/verts.length,f,proj])}
 for(const l of lights.slice(0,65)){const p=cameraView([l.x,l.y,l.z],cam);if(p[2]>.15){const x=w/2+p[0]*focal/p[2],y=h/2-p[1]*focal/p[2],a=focal*l.size/p[2];polys.push([p[2]-.28,{glow:l,x,y,a},[]])}if(l.y<6){const ground=cameraView([l.x,.15,l.z],cam);if(ground[2]>1){polys.push([ground[2]-.3,{patch:l,x:w/2+ground[0]*focal/ground[2],y:h/2-ground[1]*focal/ground[2],a:Math.max(1,focal*2.6/ground[2])},[]])}}}
 polys.sort((a,b)=>b[0]-a[0]);for(const [d,f,pts] of polys){if(f.glow||f.patch){const light=f.glow||f.patch,rr=f.a;if(rr<.2)continue;g.save();g.translate(f.x,f.y);if(f.patch)g.scale(1,.17);let halo=g.createRadialGradient(0,0,0,0,0,rr);halo.addColorStop(0,light.color+(f.glow?'99':'41'));halo.addColorStop(.25,light.color+(f.glow?'50':'2b'));halo.addColorStop(1,light.color+'00');g.fillStyle=halo;g.fillRect(-rr,-rr,2*rr,2*rr);g.restore();continue}if(f.m===55){g.fillStyle='rgba(134,157,184,.105)';g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();continue}const emissive=f.m===16;const shade=emissive?1:shadeColor(f)*.58;g.fillStyle='rgb('+f.c.map(c=>Math.round(c*shade*255)).join(',')+')';g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();if(f.m!==28)g.fill();
 if(f.m&&f.m!==30&&f.m!==16&&f.m!==17&&d<140){let [a,bb,c]=pts;const ux=(bb[2]-a[2])*T,uy=(bb[3]-a[3])*T,vx=(c[2]-a[2])*T,vy=(c[3]-a[3])*T,det=ux*vy-uy*vx;if(Math.abs(det)<.001)continue;const e=bb[0]-a[0],v=c[0]-a[0],k=bb[1]-a[1],l=c[1]-a[1];let A=(e*vy-v*uy)/det,B=(k*vy-l*uy)/det,C=(v*ux-e*vx)/det,D=(l*ux-k*vx)/det;g.save();g.clip();g.setTransform(A,B,C,D,a[0]-A*a[2]*T-C*a[3]*T,a[1]-B*a[2]*T-D*a[3]*T);g.fillStyle=g.createPattern((f.m>=1&&f.m<=4?tiles[f.m+((Math.abs(Math.floor(f.center[0]+f.center[2]))%3)*4+31)]:null)||tiles[f.m],'repeat');g.globalAlpha=(f.m>=19||f.m===8||f.m===9||f.m===10)?.94:(f.m<=4?.80:.24);const us=pts.map(p=>p[2]*T),vs=pts.map(p=>p[3]*T);g.fillRect(Math.min(...us)-1,Math.min(...vs)-1,Math.max(...us)-Math.min(...us)+2,Math.max(...vs)-Math.min(...vs)+2);g.restore()}}}
function create(){const gpuCanvas=document.createElement('canvas');let gpu;try{gpu=glRenderer(gpuCanvas)}catch{gpu=null}gpuCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();gpu=null});gpuCanvas.addEventListener('webglcontextrestored',()=>{try{gpu=glRenderer(gpuCanvas)}catch{gpu=null}});
 function paint(out,b,camera,scale=1){const rect=out.getBoundingClientRect();if(!rect.width||!rect.height)return;
 const lite=!!gpu?.software&&(rect.height>rect.width*1.25||Math.max(rect.width,rect.height)>1000),ratio=Math.min(devicePixelRatio||1,gpu?2:1.15)*scale,cap=gpu?(lite?480:2304):1280;const factor=Math.min(ratio,cap/Math.max(rect.width,rect.height));const w=Math.max(1,Math.round(rect.width*factor)),h=Math.max(1,Math.round(rect.height*factor));if(out.width!==w)out.width=w;if(out.height!==h)out.height=h;
 const g=out.getContext('2d'),c={...camera,cy:Math.cos(camera.yaw),sy:Math.sin(camera.yaw),cp:Math.cos(camera.pitch),sp:Math.sin(camera.pitch)};const fov=1.42,focal=h*.5*fov,sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,b.sky[0]);sky.addColorStop(.45,'#82718a');sky.addColorStop(.71,b.sky[1]);sky.addColorStop(1,'#c39a98');g.fillStyle=sky;g.fillRect(0,0,w,h);
 const sun=cameraView([c.x+89,c.y+34,c.z-170],c);if(sun[2]>1){const x=w/2+sun[0]*focal/sun[2],y=h/2-sun[1]*focal/sun[2],r=focal*9/sun[2];const halo=g.createRadialGradient(x,y,r*.4,x,y,r*4);halo.addColorStop(0,'#ffe0b566');halo.addColorStop(1,'#ffe0b500');g.fillStyle=halo;g.fillRect(x-r*4,y-r*4,r*8,r*8);g.fillStyle='#ffe0b4';g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
 const t=camera.sceneTime||0,traffic=Evening.pose(b,t),actors=visibleActors(traffic.meshes,c),lights=lightList(b,traffic.lights,c);
 if(gpu){gpu(b,c,w,h,fov,t,actors,lights,lite);g.drawImage(gpuCanvas,0,0)}else software(g,b,c,w,h,focal,actors,lights)}
 return {paint,get hardware(){return !!gpu}}}
window.AtlasRenderer={create};
})();
