/* Each district is a walkable architectural study, built in metres. */
(() => {
'use strict';
const MAT={solid:0,glass:1,iron:2,brick:3,stone:4,paving:5,road:6,water:7,shop:8,apollo:9,marquee:10,stripe:11,metal:12,park:13,roof:14,glassGold:15};
const colors={iron:'#434252',light:'#edd4b1',trim:'#c7a68d',stone:'#a99a99',dark:'#515465'};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const normalize=v=>{const l=Math.hypot(...v)||1;return v.map(n=>n/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((n,i)=>n-b[i]);
function random(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
class Block{
 constructor(id){this.id=id;this.faces=[];this.lights=[];this.walls=[];this.steps=[];this.seed=random(3219+id);this.start={x:1.2,z:24,yaw:0,pitch:.075};this.bounds=[-34,34,-61,42];this.sky=[['#887fa5','#f2c7ad'],['#8993aa','#e5c7b6'],['#74799c','#e2b6ad'],['#99a4ae','#efcfb6'],['#9585a4','#e9b998']][id];}
 face(points,color,mat=0,uv=null){const n=normalize(cross(sub(points[1],points[0]),sub(points[2],points[0])));const len=(a,b)=>Math.hypot(...sub(a,b));
 const scale=({1:4.6,2:4,3:4.2,4:3.4,5:3.5,6:7,7:8,8:4,11:2.5,12:3.3,13:4,14:4,15:4.6})[mat]||1;
 if(!uv){const u=mat===9||mat===10?1:len(points[0],points[1])/scale,v=mat===9||mat===10?1:len(points[0],points.at(-1))/scale*(mat===1?.60:1);uv=[[0,0],[u,0],[u,v],[0,v]]}
 const center=points[0].map((_,i)=>points.reduce((s,p)=>s+p[i],0)/points.length);
 this.faces.push({p:points,uv:uv.slice(0,points.length),c:rgb(color),n,m:mat,center});}
 box(x,y,z,w,h,d,col,mat=0,opts={}){const X=x+w,Y=y+h,Z=z+d;const p=(a,b,c)=>[a,b,c];const f=(v,m=mat,c=col)=>this.face(v,c,m);
 f([p(x,Y,Z),p(X,Y,Z),p(X,y,Z),p(x,y,Z)]);f([p(X,Y,z),p(x,Y,z),p(x,y,z),p(X,y,z)]);
 f([p(x,Y,z),p(x,Y,Z),p(x,y,Z),p(x,y,z)]);f([p(X,Y,Z),p(X,Y,z),p(X,y,z),p(X,y,Z)]);
 f([p(x,Y,z),p(X,Y,z),p(X,Y,Z),p(x,Y,Z)],opts.top??(mat===0?0:14),opts.topColor||col);
 if(opts.solid)this.walls.push([x,X,z,Z]);}
 floor(x,z,w,d,y,col,mat){this.face([[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]],col,mat)}
 beam(a,b,thick,col){const dir=normalize(sub(b,a)),u=normalize(cross(dir,Math.abs(dir[1])>.88?[1,0,0]:[0,1,0])).map(v=>v*thick*.5),v=normalize(cross(dir,u)).map(v=>v*thick*.5);
 const ring=p=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([k,l])=>p.map((n,i)=>n+k*u[i]+l*v[i]));const ra=ring(a),rb=ring(b);for(let i=0;i<4;i++)this.face([ra[i],ra[(i+1)%4],rb[(i+1)%4],rb[i]],col)}
 spindle(x,y,z,levels,col,sides=12){for(let j=1;j<levels.length;j++){let [h0,r0]=levels[j-1],[h1,r1]=levels[j];for(let i=0;i<sides;i++){let a=i*2*Math.PI/sides,b=(i+1)*2*Math.PI/sides;const pt=(h,r,ang)=>[x+r*Math.cos(ang),y+h,z+r*Math.sin(ang)];this.face([pt(h0,r0,a),pt(h0,r0,b),pt(h1,r1,b),pt(h1,r1,a)],col)}}}
}
function lamp(b,x,z){b.box(x-.12,.12,z-.12,.24,.32,.24,'#4e5156');b.box(x-.055,.43,z-.055,.11,3.35,.11,'#565862');b.beam([x,3.75,z],[x+.48,3.95,z],.095,'#52525d');b.box(x+.33,3.78,z-.13,.49,.13,.26,'#ffe0ab',16,{top:16});Evening.glow(b,x+.57,3.8,z,'#ffd69d',.62,1.45);}
function bench(b,x,z){for(let j=0;j<4;j++)b.box(x,.48,z+j*.14,1.85,.085,.11,'#986e57');for(let j=0;j<2;j++)b.box(x,.73+j*.19,z+.49,1.85,.14,.075,'#ad8064');for(const off of [.2,1.52])b.box(x+off,.13,z,.10,.84,.48,'#55515a');}
function tree(b,x,z,h){return Evening.tree(b,x,z,h)}
// A façade is modelled in local coordinates along the frontage, height, and depth.
function frontage(b,origin,along,out,length,h,style,brick,returnFace=false){
 const point=(u,y,p)=>[origin[0]+along[0]*u+out[0]*p,y,origin[1]+along[1]*u+out[1]*p];
 const face=(v,col,mat=0,uv)=>b.face(v.map(([u,y,p])=>point(u,y,p)),col,mat,uv);
 const span=(lo,hi,bot,top,p,col,mat=0,uv)=>{if(hi>lo&&top>bot)face([[lo,top,p],[hi,top,p],[hi,bot,p],[lo,bot,p]],col,mat,uv)};
 const slab=(a,l,y,height,depth,thick,col,mat=0)=>{const p=point(a,y,depth),q=point(a+l,y,depth+thick);b.box(Math.min(p[0],q[0]),y,Math.min(p[2],q[2]),Math.abs(q[0]-p[0]),height,Math.abs(q[2]-p[2]),col,mat)};
 const bar=(a,c,w,col)=>b.beam(point(...a),point(...c),w,col);
 const wall=brick?['#b88872','#aa7d70','#c49a83','#aa807b'][style]:['#c9bfac','#d8c4ae','#bdb2ae','#c8b6a5'][style];
 const trim=brick?'#d3bba5':'#ddcbb4',metal=style===2?'#575962':'#6a6668',reveal='#837978',wallMat=brick?46:47;
 const rows=Math.max(2,Math.floor((h-3.5)/3.3)),floorH=(h-3.5)/rows,cols=length>11?4:3,bay=length/cols,outer=.30;
 const texture=(u0,u1,bottom,top,p=outer)=>span(u0,u1,bottom,top,p,wall,wallMat,[[u0/2.9,-top/2.9],[u1/2.9,-top/2.9],[u1/2.9,-bottom/2.9],[u0/2.9,-bottom/2.9]]);
 function opening(cx,cy,width,height,arched,oriel,lamp){
 const a=cx-width/2,c=cx+width/2,top=cy+height,lip=.04;const glass=lamp?48:49;
 const glazed=(ax,bx,ay,by,bp,ep)=>face([[ax,by,bp],[bx,by,ep],[bx,ay,ep],[ax,ay,bp]],'#f8ecdc',glass,[[0,0],[1,0],[1,1],[0,1]]);
 // Stone reveal and projecting sill remain legible when viewed along the wall.
 face([[a,cy,outer],[a,top,outer],[a,top,lip],[a,cy,lip]],reveal);
 face([[c,top,outer],[c,cy,outer],[c,cy,lip],[c,top,lip]],reveal);
 face([[a,top,outer],[c,top,outer],[c,top,lip],[a,top,lip]],'#877e80');
 slab(a-.11,width+.22,cy-.13,.13,.02,.52,trim);
 if(oriel){const l=a+.25,r=c-.25,front=.95;glazed(a,l,cy,top,.32,front);glazed(l,r,cy,top,front,front);glazed(r,c,cy,top,front,.32);
 for(const [u,p] of [[a,.32],[l,front],[r,front],[c,.32]])bar([u,cy,p],[u,top,p],.065,metal);
 for(const v of [cy,cy+height*.55,top]){bar([a,v,.32],[l,v,front],.085,trim);bar([l,v,front],[r,v,front],.085,trim);bar([r,v,front],[c,v,.32],.085,trim)}
 face([[a,top,.28],[l,top,front],[r,top,front],[c,top,.28]],'#ad9c92');face([[a,cy,.30],[l,cy,front],[r,cy,front],[c,cy,.30]],'#776f72');
 }else{glazed(a,c,cy,top,lip,lip);for(const u of [a+.035,c-.035,cx])bar([u,cy,lip+.025],[u,top,lip+.025],u===cx?.05:.077,metal);
 bar([a,cy+height*.52,lip+.045],[c,cy+height*.52,lip+.045],.068,metal)}
 if(arched){const rise=Math.min(.53,width*.28),n=9;for(let j=0;j<n;j++){const aa=j*Math.PI/n,bb=(j+1)*Math.PI/n;
 const arc=(ang,k,depth)=>[cx+(width/2+k)*Math.cos(ang),top+(rise+k)*Math.sin(ang),depth];
 face([arc(aa,0,outer+.04),arc(bb,0,outer+.04),arc(bb,.14,outer+.10),arc(aa,.14,outer+.10)],j===4?'#e2cdb1':trim);
 face([[cx,top,lip],arc(aa,0,lip),arc(bb,0,lip)],'#867969',0);
 if(j%2===0)bar([cx,top,lip+.03],arc(aa,0,lip+.03),.028,metal);
 // Fill the spandrel outside the arc. The actual fanlight stays recessed.
 const A=arc(aa,.13,outer),B=arc(bb,.13,outer);face([A,B,[B[0],top+rise+.16,outer],[A[0],top+rise+.16,outer]],wall,wallMat)}
 }else if(style!==2){slab(a-.10,width+.20,top+.03,.13,.16,.28,trim)}
 }
 for(let j=0;j<rows;j++){const floor=3.5+j*floorH,cy=floor+.50,ht=floorH*(style===0?.60:.63);
 for(let k=0;k<cols;k++){const cx=(k+.5)*bay,ww=bay*(style===1?.64:style===2?.77:.59),a=cx-ww/2,c=cx+ww/2,arch=(style===0||style===3)&&j===rows-1;
 texture(k*bay,a,floor,floor+floorH);texture(c,(k+1)*bay,floor,floor+floorH);texture(a,c,floor,cy);
 texture(a,c,cy+ht+(arch?Math.min(.53,ww*.28)+.16:0),floor+floorH);
 opening(cx,cy,ww,ht,arch,style===1&&!returnFace&&(k===1||k===cols-2),((j*13+k*7+style+Math.round(origin[1]))%7+7)%7<3);
 }
 if(style===2){slab(0,length,floor-.11,.13,.15,.25,trim);for(let k=0;k<=cols;k++)slab(Math.max(.03,Math.min(length-.24,k*bay-.10)),.21,floor,.92*floorH,.25,.20,'#aba19a')}
 }
 if(returnFace){const cx=length*.46,w=1.58,top=2.81,base=.52;
 texture(0,cx-w/2,0,3.5);texture(cx+w/2,length,0,3.5);texture(cx-w/2,cx+w/2,top,3.5);
 slab(cx-w/2-.18,.17,.35,top-.2,.14,.39,trim);slab(cx+w/2+.01,.17,.35,top-.2,.14,.39,trim);
 for(let i=0;i<2;i++){const lo=cx-w/2+i*w/2;span(lo,lo+w/2-.012,base,top,.045,'#716064',0);span(lo+.083,lo+w/2-.09,1.05,top-.30,.05,'#f3dac1',48,[[0,0],[1,0],[1,1],[0,1]]);bar([lo+w*.37,1.24,.087],[lo+w*.37,1.59,.087],.030,'#c0a880')}
 for(let s=0;s<3;s++)slab(cx-w/2-.21,w+.42,.14,s*.12+.13,.21,(3-s)*.27,'#b3a39b');
 slab(cx-w/2-.32,w+.64,top+.09,.18,.10,.61,trim);for(const u of [cx-w/2-.22,cx+w/2+.22])bar([u,top-.22,.19],[u,top+.09,.54],.07,metal);
 }else{for(const u of [.2,length-.35])slab(u,.18,.25,3.1,.14,.35,trim)}
 slab(-.13,length+.26,h-.32,.13,.16,.31,trim);slab(-.16,length+.32,h-.10,.18,.10,.48,'#cbb8a4');slab(-.19,length+.38,h+.11,.10,.10,.53,trim);
 for(let u=.27;u<length-.16;u+=.53)slab(u,.14,h-.10,.16,.36,.11,trim);
 if(style===3&&!returnFace){const half=length*.20,c=length*.50;face([[c-half,h+.2,.33],[c,h+1.65,.33],[c+half,h+.2,.33]],wall,wallMat);for(const s of [-1,1])bar([c+s*half,h+.24,.4],[c,h+1.65,.4],.16,trim)}
}
// Historic corner blocks interrupt the taller office streets at the podium line.
function cornerBlock(b,x,z,w,d,h,side,brick){
 const height=Math.min(15.4,h*.85),wall=brick?'#bf9785':'#cfc0ab',edge=side<0?x+w:x;
 b.box(x,0,z,w,height,d,wall,brick?3:4,{solid:true});
 frontage(b,[edge,z],[0,1],[-side,0],d,height,brick?1:0,brick);
 frontage(b,[x,z+d],[1,0],[0,1],w,height,brick?1:0,brick,true);
 const low=[[x-.18,height+.25,z-.18],[x+w+.18,height+.25,z-.18],[x+w+.18,height+.25,z+d+.18],[x-.18,height+.25,z+d+.18]];
 const top=low.map(([a,y,c])=>[a+(a<x+w/2?1.12:-1.12),y+2.65,c+(c<z+d/2?1.12:-1.12)]);
 for(let i=0;i<4;i++){let k=(i+1)%4;b.face([low[i],low[k],top[k],top[i]],'#91a29c',12);b.beam(top[i],top[k],.13,'#a8b1a6')}
 b.face(top,'#87958f',14);
 for(let j=1;j<=3;j++){const dz=z+d*j/4,front=edge-side*.07,X=edge+side*.68,base=height+.40,apex=base+1.75;
 const pt=(xx,yy,zz)=>[xx,yy,zz];b.face([pt(front,base,dz-.57),pt(front,base,dz+.57),pt(front,base+1.12,dz+.57),pt(front,apex,dz),pt(front,base+1.12,dz-.57)],'#b4aea0',0,[[0,1],[1,1],[1,.4],[.5,0],[0,.4]]);
 b.face([pt(front-side*.025,base+1.12,dz-.41),pt(front-side*.025,base+1.12,dz+.41),pt(front-side*.025,base+.11,dz+.41),pt(front-side*.025,base+.11,dz-.41)],'#d3c5a7',j===2?48:49,[[0,0],[1,0],[1,1],[0,1]]);
 for(const s of [-1,1]){b.face([pt(front,base+1.1,dz+s*.62),pt(front,apex,dz),pt(X,apex,dz),pt(X,base+1.1,dz+s*.62)],'#95a39f');b.beam(pt(front,base+1.10,dz+s*.62),pt(front,apex,dz),.065,'#d3c7b0')}}
 for(const dz of [.18,.72]){b.box(x+w*.28,height+2.48,z+d*dz,.67,1.56,.73,'#ac8d80',46);b.box(x+w*.28-.065,height+3.99,z+d*dz-.065,.80,.12,.86,'#beac9d')}
}

function sculptTower(b,x,z,w,d,h,glass){
 if((b.id===0&&x===12&&(z===11||z===-23))||(b.id===2&&((x===-23&&z===10)||(x===10&&z===-26)))){cornerBlock(b,x,z,w,d,h,x<0?-1:1,z<0);return}
 const style=Math.abs(Math.round(z*1.37+x*.43))%4,shade=['#c4b6b0','#b0bdc7','#d2c1aa','#c6b4b5'][style],material=style===0||style===2||!glass?4:1;
 const shell=(X,Y,Z,W,H,D,mat,col,solid=false)=>b.box(X,Y,Z,W,H,D,col,mat,{solid});
 if(z< -72){const a=style*.065*w;shell(x,0,z,w,h*.70,d,material,shade,true);shell(x+a,h*.70,z+a,w-2*a,h*.30,d-2*a,material,shade);if(style%2===0)shell(x+w*.26,h,z+d*.25,w*.44,2.1,d*.42,12,'#968f99');return}
 const baseH=Math.min(6.6,h*.31),cap=style===2?h*.23:h*.14;
 shell(x,0,z,w,baseH,d,style===1?8:4,shade,true);
 const recess=style===1?.19:style===2?.84:.46;
 const l=x+recess,r=z+recess,W=w-2*recess,D=d-2*recess;
 shell(l,baseH,r,W,h-baseH-cap,D,material,shade);
 const step=style===2?1.05:style===0?.72:.32;
 shell(l+step,h-cap,r+step,W-2*step,cap,D-2*step,material,shade);
 for(const Y of [baseH,h-cap])shell(l-.15,Y-.21,r-.15,W+.30,.22,D+.30,0,'#ac9b98');
 // Vertical mullions, ribs and shadows wrap the street corners.
 const pitch=style===1?1.25:2.12;
 for(let u=.16;u<W;u+=pitch)shell(l+u,baseH,r+D-.005,style===1?.06:.16,h-baseH-cap,style===1?.12:.26,0,style===1?'#76808b':'#bcae9e');
 for(const side of [-1,1])for(let v=.2;v<D;v+=pitch)shell(side<0?l-.10:l+W,baseH,r+v,.12,h-baseH-cap,.11,0,'#b7a8a4');
 if(style===1){for(let Y=baseH+3.1;Y<h-cap-.3;Y+=3.1)shell(l-.06,Y,r-.06,W+.12,.095,D+.12,0,'#8e919a')}
 if(style===3){const y=h-1.1;for(let i=0;i<3;i++)shell(l+W*.18+i*.27,y+i*.55,r+D*.2+i*.27,W*.64-.54*i,.6,D*.60-.54*i,12,'#a89aa0')}
 else{shell(l+W*.27,h,r+D*.23,W*.41,1.7,D*.42,12,'#9e9396');if(style===2)b.spindle(l+W*.5,h+1.7,r+D*.44,[[0,.30],[1.5,.21],[4.4,.04]],'#a7a1a7',8)}
}
function bridgeCraft(b){const z0=-5,z1=-32,length=27;for(const x of [-2.07,2.07]){for(let i=0;i<24;i++){let t=i/24,q=(i+1)/24,za=z0-length*t,zb=z0-length*q;
 const A=bridgeY(za),B=bridgeY(zb),arch=f=>-.88+2.04*Math.sin(f*Math.PI);
 b.beam([x,arch(t),za],[x,arch(q),zb],.16,'#85968e');b.beam([x,A-.1,za],[x,arch(t),za],.052,'#788781');
 if(i%2===0){const cy=A+.51,cz=za-.52;for(let k=0;k<10;k++){let a=k*2*Math.PI/10,c=(k+1)*2*Math.PI/10;b.beam([x,cy+Math.sin(a)*.18,cz+Math.cos(a)*.25],[x,cy+Math.sin(c)*.18,cz+Math.cos(c)*.25],.038,'#9ea49a')}}
 }}for(const z of [z0,z1])for(const x of [-2.22,2.22]){b.box(x-.27,-.25,z-.48,.54,.79,.96,'#bcae9e',47);b.box(x-.33,.54,z-.52,.66,.13,1.04,'#cbbdad',47)}}


function tower(b,x,z,w,d,h,glazed=true){sculptTower(b,x,z,w,d,h,glazed)}
function classic(b,x,z,w,d,h,side,harlem){const wall=(harlem?['#ddab8e','#b99594','#cf9c89','#c7a59a']:['#e2c9b7','#c6b5b7','#ddc8aa','#b5aab0'])[Math.floor(b.seed()*4)];
 b.box(x,0,z,w,h,d,wall,harlem?3:2,{solid:true});const edge=side<0?x+w:x;const along=side<0?edge:edge-.1;
 if(Math.abs(edge)<12){const style=(Math.round(z/15)+side+16)%4;
 frontage(b,[edge,z],[0,1],[-side,0],d,h,style,harlem);
 frontage(b,[x,z+d],[1,0],[0,1],w,h,style,harlem,true);
 b.steps.push([x+w*.46-.98,x+w*.46+.98,z+d,z+d+1.03]);
 }
 for(let y=3.7;y<h;y+=3.65)b.box(x-.1,y,z-.1,w+.2,.19,d+.2,wall);b.box(x-.28,h,z-.28,w+.56,.38,d+.56,'#9e8984');b.box(x-.35,h+.37,z-.35,w+.7,.16,d+.7,'#dac5b0');
 b.box(along-.035,0,z+.2,.14,3.3,d-.4,'#cbbab1',8);if(b.seed()>.38){const xp=edge-side*.68,front=edge-side*1.18;for(let y=4.0;y<h-1;y+=3.65){b.box(Math.min(edge,front),y,z+1.1,1.18,.14,3.0,colors.iron);b.beam([front,y+.87,z+1.1],[front,y+.87,z+4.1],.055,colors.iron);for(let j=0;j<8;j++)b.box(front-.026,y,z+1.1+j*.42,.052,.86,.052,colors.iron);if(y+3.65<h){for(const off of [-.29,.29])b.beam([xp+off,y,z+1.2],[xp+off,y+3.65,z+3.8],.065,colors.iron);for(let k=1;k<=11;k++)b.beam([xp-.28,y+k*.304,z+1.2+k*.217],[xp+.28,y+k*.304,z+1.2+k*.217],.06,colors.iron)}}}
 if(b.seed()>.34){b.box(Math.min(edge,edge-side*1.5),2.8,z+d*.52,1.5,.18,d*.40,harlem?'#c78b6f':'#e6c6af',11)}}
function street(b){const h=b.id===4; b.floor(-100,-110,200,195,-.027,'#87838c',6);
 for(const side of [-1,1]){const x=side<0?-39:6.6;b.box(x,-.05,-64,32.4,.18,109,'#d6c0b1',5,{top:5});
 for(let row=0;row<7;row++){let z=-60+row*15;if(row===3)continue;let w=8+b.seed()*3;let xx=side<0?-8.9-w:8.9;classic(b,xx,z,w,12.6,(h?10.8:14.4)+Math.floor(b.seed()*2)*3.65,side,h);classic(b,side<0?-33:23,z+1,7.5,10.8,10.7+b.seed()*5,side,h)}
 for(let z=-48;z<43;z+=18){lamp(b,side*7.25,z);if(z!==6)tree(b,side*7.8,z+7,4.6+b.seed()*1.4)}}
 for(let z=-59;z<42;z+=7)b.floor(-.08,z,.16,3.2,.004,'#d8b687',0);
 for(const z0 of [-14,16])for(let i=0;i<10;i++)b.floor(-5.65+i*1.17,z0,.55,2.5,.009,'#d5c7b7',0);
 for(let i=0;i<6;i++)tower(b,-32+i*12,-78,9.2,8,20+b.seed()*12,false);
 if(h){const signX=-8.38,z=1;b.box(signX,4,z,1.35,8.6,.66,'#9e635d');b.face([[signX,12.58,z+.68],[signX+1.35,12.58,z+.68],[signX+1.35,4,z+.68],[signX,4,z+.68]],'#fff5da',9);b.box(-8.96,3.45,-.6,3.55,.6,5.45,'#d4b392');b.face([[-8.94,4.1,4.87],[-5.42,4.1,4.87],[-5.42,3.47,4.87],[-8.94,3.47,4.87]],'#fff4cf',10);b.start={x:.4,z:17,yaw:-.39,pitch:.17}}else{b.start={x:.5,z:19,yaw:-.21,pitch:.16}}}
function downtown(b){b.bounds=[-12.2,33,-55,40];b.floor(-116,-130,108,220,-.6,'#9aa9bb',7);b.floor(-13,-80,77,140,-.03,'#cfbcae',5);b.floor(4,-70,7,130,.003,'#8d8b94',6);
 for(let z=-63;z<48;z+=3.2)b.box(-13.1,0,z,.095,1.1,.095,'#596473');for(const y of [.55,1.05])b.beam([-13.05,y,-63],[-13.05,y,47],.075,'#667281');
 for(let z=-50;z<42;z+=13){bench(b,-10.8,z);lamp(b,-7.8,z+4);tree(b,2.2,z+6,5.2)}
 for(let i=0;i<6;i++){tower(b,12,-57+i*17,8,12,13+b.seed()*15);tower(b,25,-63+i*17,9,13,21+b.seed()*19)}
 const cx=-2,cz=-49,w=9,h=54;const low=[[-w,0,w],[w,0,w],[w,0,-w],[-w,0,-w]].map(([x,y,z])=>[cx+x,y,cz+z]);const high=[[0,h,w*.76],[w*.76,h,0],[0,h,-w*.76],[-w*.76,h,0]].map(([x,y,z])=>[cx+x,y,cz+z]);for(let i=0;i<4;i++){let k=(i+1)%4;b.face([low[i],low[k],high[i]],i%2?'#cab9bd':'#a8b4c7',1,[[0,12],[4,12],[2,0]]);b.face([low[k],high[k],high[i]],i%2?'#dcc3ac':'#a5a8bd',1,[[0,12],[3,0],[0,0]])}b.walls.push([cx-w,cx+w,cz-w,cz+w]);b.spindle(cx,h,cz,[[0,.22],[10,.055]],'#bab0b2',6);
 for(let i=0;i<13;i++)tower(b,-64+i*9,-92,7,8,9+b.seed()*18);
 for(let i=0;i<2;i++){let x=-40-i*28,z=-11+i*10;b.box(x,-.38,z,6.2,.66,1.9,'#536273');b.box(x+1.1,.3,z+.23,3.7,.85,1.4,'#ded1bd',8)}
 b.start={x:-5,z:21,yaw:.065,pitch:.20}}
function midtown(b){b.floor(-65,-110,145,175,-.03,'#87848d',6);for(let side of [-1,1]){b.box(side<0?-43:7,-.06,-70,36,.21,117,'#d5beb0',5,{top:5});for(let i=0;i<6;i++){const z=-62+i*18;if(i===3)continue;let xx=side<0?-23:10;tower(b,xx,z,12,12,14+b.seed()*22);tower(b,side<0?-40:27,z-3,12,14,25+b.seed()*21)}
 for(let z=-55;z<40;z+=13){lamp(b,side*8,z);}}
 for(let z=-60;z<42;z+=6)for(const x of [-.16,.12])b.floor(x,z,.07,3.8,.004,'#e0b57b',0);
 for(let i=0;i<10;i++)b.floor(-6+i*1.28,9,.65,3,.012,'#ddcfc3',0);
 let y=0;for(const [w,h] of [[16,15],[12.6,12],[9.2,19],[6.2,5.5],[3.5,4]]){b.box(-3-w/2,y,-49-w/2,w,h,w,'#cfc3b8',4,{solid:y===0});y+=h}b.spindle(-3,y,-49,[[0,1.15],[3,.67],[5,.20],[12,.055]],'#cac2bf',8);
 b.box(12,0,-56,7,31,8,'#c1bdc2',1,{solid:true});b.spindle(15.5,31,-52,[[0,4.2],[2,3.8],[2.3,3.1],[4.6,2.7],[5,2.2],[6.7,1.85],[8.7,1.1],[12,.08],[15,.025]],'#d9c9b8',12);
 for(let i=0;i<9;i++)tower(b,-55+i*13,-86,9,11,20+b.seed()*16);b.start={x:1,z:18,yaw:-.045,pitch:.245}}
const bridgeY=z=>.19+1.45*Math.sin(Math.PI*Math.max(0,Math.min(1,(-z-5)/27)));
function park(b){b.bounds=[-38,38,-57,39];b.floor(-95,-100,190,165,-.03,'#9baf8f',13);b.floor(-71,-32,142,27,.01,'#a4aebb',7);
 for(const [z,d] of [[-5,49],[-64,32]])b.floor(-2.05,z,4.1,d,.045,'#e1c8a5',5);
 for(const z of [-36,-2])b.floor(-49,z,98,2.7,.047,'#dac4a7',5);
 for(let i=0;i<22;i++){const za=-5-i*27/22,zb=za-27/22,ya=bridgeY(za),yb=bridgeY(zb);
 b.face([[-2,ya,za],[2,ya,za],[2,yb,zb],[-2,yb,zb]],'#c1afa0',5,[[0,0],[1,0],[1,.38],[0,.38]]);
 for(const x of [-2,2]){b.face([[x,ya,za],[x,yb,zb],[x,yb-.32,zb],[x,ya-.32,za]],'#9f9c93');b.beam([x,ya,za],[x,ya+1,za],.09,'#75847a');b.beam([x,ya+1,za],[x,yb+1,zb],.11,'#879289');b.beam([x,ya+.73,za],[x,yb+.28,zb],.055,'#a8aca0');b.beam([x,ya+.28,za],[x,yb+.73,zb],.055,'#a8aca0');}}
 for(let i=0;i<64;i++){let x=(b.seed()-.5)*110,z=-64+b.seed()*107;if((z>-34&&z<-3)||Math.abs(x)<4.3)continue;tree(b,x,z,5+b.seed()*5);b.walls.push([x-.28,x+.28,z-.28,z+.28])}
 for(const z of [-43,-1,13,29]){bench(b,-4.5,z);lamp(b,3.15,z)}
 for(let i=0;i<17;i++)tower(b,-90+i*12,-98,8,10,12+b.seed()*16);
 b.start={x:.65,z:12,yaw:-.04,pitch:.012}}
function build(id){const b=new Block(id);[downtown,street,midtown,park,street][id](b);Evening.detail(b);if(id===3)bridgeCraft(b);Evening.streetDetail(b);Evening.surfaceDetail(b);b.walls.push(...b.steps);Evening.cast(b,Block);return b}
function canWalk(b,x,z){const r=.28,[x0,x1,z0,z1]=b.bounds;if(x<x0+r||x>x1-r||z<z0+r||z>z1-r)return false;if(b.id===3&&z< -5&&z> -32&&Math.abs(x)>1.72)return false;return !b.walls.some(a=>x>a[0]-r&&x<a[1]+r&&z>a[2]-r&&z<a[3]+r)}
window.AtlasWorld={build,canWalk,eye:(b,z)=>1.65+(b.id===3&&z< -5&&z> -32?bridgeY(z):.14),MAT};
})();
