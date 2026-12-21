/* Evening street furniture, shop fronts, traffic and pedestrians. Units are metres. */
(() => {
'use strict';
const warm='#ffd59a',pearl='#fff1d3',steel='#697077';
function glow(b,x,y,z,color,size=.34,power=1){b.lights.push({x,y,z,color,size,power})}
function strip(b,a,c,width,color){b.beam(a,c,width,color);for(const f of b.faces.slice(-4))f.m=16}
function lantern(b,x,y,z){b.spindle(x,y,z,[[0,.22],[.17,.26],[.27,.14],[2.7,.078],[2.85,.18],[2.94,.22]],'#65706d',10);
 b.box(x-.15,y+2.94,z-.15,.3,.46,.3,warm,16,{top:16});for(const dx of [-.15,.15])for(const dz of [-.15,.15])b.beam([x+dx,y+2.94,z+dz],[x+dx*1.2,y+3.42,z+dz*1.2],.025,'#4f5755');
 b.spindle(x,y+3.4,z,[[0,.29],[.08,.29],[.22,.05],[.31,.025]],'#576160',8);glow(b,x,y+3.12,z,warm,.57,1.03)}
function sign(b,x,z,w,y,h,side,mat){const lo=z-w/2,hi=z+w/2;
 const p=side<0?[[x,y+h,hi],[x,y+h,lo],[x,y,lo],[x,y,hi]]:[[x,y+h,lo],[x,y+h,hi],[x,y,hi],[x,y,lo]];
 b.face(p,'#ffffff',mat,[[0,0],[1,0],[1,1],[0,1]])}
// Street display cabinets. u runs along the pavement, v upwards, w towards the kerb.
function cabinet(b,side,z,at,kind){
 const x=side*at,metal='#7b6e61',bronze='#b8a184',wood='#af8967',back=.205,front=.99;
 const point=(u,v,w)=>[x-side*w,v,z+u];
 function panel(u0,u1,v0,v1,w,mat,tint='#fff4de'){
  const flip=side<0;
  b.face([point(flip?u1:u0,v1,w),point(flip?u0:u1,v1,w),point(flip?u0:u1,v0,w),point(flip?u1:u0,v0,w)],tint,mat,[[0,0],[1,0],[1,1],[0,1]]);
 }
 function box(u,v,w,length,height,depth,c,m=0){const a=point(u,v,w),d=point(u+length,v,w+depth);b.box(Math.min(a[0],d[0]),v,a[2],Math.abs(a[0]-d[0]),height,length,c,m,{top:m})}
 function rod(a,c,r,col){b.beam(point(...a),point(...c),r,col)}
 function lathe(u,v,w,profile,col,n=12){const p=point(u,v,w);b.spindle(p[0],v,p[2],profile,col,n)}
 function led(u,v,w,l){box(u,v,w,l,.017,.025,'#ffddb0',16)}
 const rng=(i)=>{const v=Math.sin((i+z*.37+kind*7+.13)*73.11)*43758.545;return v-Math.floor(v)};
 const trim=['#8b755c','#927b64','#5a6069','#938779'][kind];box(-3.74,.14,back,7.48,.24,.80,trim,17);
 // The opaque wall is behind the display. Glazing is drawn after the furniture.
 panel(-3.75,3.75,.37,2.94,back,kind===2?52:51,kind===2?'#d2b6a1':'#ead4ac');
 box(-3.75,2.85,back,7.5,.095,.86,'#b29b80',51);
 for(const u of [-3.74,3.67])box(u,.38,back,.07,2.47,.84,trim,17);
 const door=-2.92,doorW=1.23;
 panel(door-doorW/2,door+doorW/2,.39,2.64,back+.03,48,'#aab5b2');
 for(const u of [door-doorW/2,door+doorW/2])box(u,.34,back+.05,.052,2.43,.038,bronze,17);
 box(door-doorW/2,.60,back+.07,doorW,.080,.035,bronze,17);
 for(const y of [1.03,1.36])rod([door+.43,y,back+.08],[door+.43,y,back+.18],.021,bronze);
 rod([door+.43,1.015,back+.18],[door+.43,1.38,back+.18],.029,bronze);
 box(-3.60,.15,back+.06,1.40,.055,.83,'#9c978f',47);
 box(-2.25,.38,back,.07,2.47,.82,metal,17);
 const left=-2.16,right=3.64;
 function book(u,y,w,L,H,D,col,cover=0){
  box(u,y,w,L,H,D,col,17);
  if(cover){panel(u+.012,u+L-.012,y+.012,y+H-.012,w+D+.002,cover)}
  else{box(u+.012,y+.01,w+D,L-.024,.014,.004,'#c1a381');box(u+.014,y+H*.72,w+D,L*.62,.013,.004,'#cdbca5')}
 }
 function disc(u,v,w,r,mat,c){const p=point(u,v,w);const arr=[],uv=[];for(let k=0;k<30;k++){const t=2*Math.PI*k/30;arr.push(point(u+r*Math.cos(t),v+r*Math.sin(t),w));uv.push([.5+.49*Math.cos(t),.5-.49*Math.sin(t)])}b.face(arr,c,mat,uv)}
 if(kind===0){
  // Continuous back shelving with book spines and face-out jackets.
  for(const y of [.69,1.08,1.49,1.90,2.31]){box(left,y,back+.03,5.78,.049,.31,wood,51);led(left+.08,y-.022,back+.29,5.60);
   let u=left+.06;for(let i=0;i<38&&u<right-.24;i++){const s=i+Math.round(y*183),l=.059+rng(s)*.11,ht=.19+rng(s+12)*.13;
    book(u,y+.05,back+.13,l,ht,.13,['#b78c79','#657d83','#c5b99c','#76575e','#a88b63'][s%5]);u+=l+.009;if(i%9===8)u+=.13}}
  box(-1.97,.49,.61,5.27,.13,.31,'#ad8766',51);
  for(let j=0;j<7;j++){const u=-1.82+j*.75;const h=.32+(j%3)*.05;book(u,.62,.65,.29,h,.05,'#a0998b',53+j%2);box(u+.35,.62,.62,.27,.048,.22,'#8d675b');box(u+.355,.668,.63,.26,.033,.21,'#c2ad93')}
 }else if(kind===1){
  box(left,.39,back+.12,5.78,.52,.65,'#ac8260',51);box(left-.025,.91,back+.10,5.83,.075,.71,'#d0b8a3',47);
  for(let i=0;i<18;i++){let u=left+.10+i*.31;box(u,.99,back+.25,.18,.28,.17,['#9b735d','#9a9585','#b89475'][i%3],51);panel(u+.022,u+.158,1.055,1.19,back+.423,56)}
  // Brass espresso machine, group heads, steam wand and stacked cups.
  box(-1.55,1.03,.55,1.25,.35,.31,'#a89d90',17);box(-1.62,1.36,.49,1.38,.10,.42,'#c1b4a3',17);
  for(const u of [-1.35,-.96,-.58]){lathe(u,1.25,.86,[[0,.042],[.04,.057],[.07,.057]],metal,10);rod([u,1.27,.85],[u+.11,1.27,.94],.029,'#594c49')}
  for(const u of [-1.40,-1.14,-.86,-.58,.5,.85,1.2]){const y=u<0?1.46:.987;lathe(u,y,.69,[[0,.062],[.016,.071],[.094,.085],[.103,.085],[.103,.070],[.08,.068]],'#e1d3bb',16);lathe(u,y-.006,.69,[[0,.092],[.012,.104]],'#d6cab1',14)}
  for(let j=0;j<4;j++){const u=1.65+j*.40;lathe(u,.988,.74,[[0,.095],[.032,.11],[.20,.105],[.23,.074]],'#ac8663',12);lathe(u,1.217,.74,[[0,.078],[.035,.081],[.043,.065]],'#9d9a8d',12)}
 }else if(kind===2){
  for(const y of [.66,1.21,1.76]){box(left,y,back+.03,5.79,.062,.36,'#8a6b59',51);for(let j=0;j<10;j++){let u=left+.12+j*.56;book(u,y+.064,back+.12,.36,.36,.041,'#555261',53+(j%2));if(j%3===0)disc(u+.28,y+.25,back+.167,.165,57,'#b1b0b4')}}
  box(-1.97,.47,.58,5.28,.30,.37,'#916f56',51);
  for(let u of [-1.20,1.06]){box(u,.79,.58,.75,.085,.38,'#75645e',17);const p=point(u+.28,.885,.77);
   b.spindle(p[0],.875,p[2],[[0,.158],[.016,.164],[.022,.161]],'#34313c',22);
   rod([u+.62,.90,.65],[u+.44,.915,.80],.016,'#b2a28b')}
 }else{
  for(let j=0;j<4;j++){const u=left+.68+j*1.43;const h=.55+(j%3)*.23;box(u-.39,.37,.36,.78,h,.49,'#c7b59f',47);
   const ranges=[[[0,.11],[.05,.135],[.13,.20],[.34,.17],[.41,.08],[.48,.085],[.48,.067],[.43,.063]],[[0,.13],[.035,.15],[.18,.21],[.21,.212],[.21,.19],[.185,.177]],[[0,.085],[.075,.11],[.39,.136],[.51,.075],[.53,.068],[.53,.049],[.50,.052]]];
   lathe(u,.37+h,.622,ranges[j%3],['#cba88f','#9aa7a0','#bba08a','#b8b8a3'][j],24);
  }
 }
 for(let j=0;j<4;j++){const u=left+.65+j*1.42;rod([u,2.86,.59],[u,2.62,.59],.012,'#5a5550');lathe(u,2.55,.59,[[0,.102],[.038,.096],[.085,.035]],'#9c876c',14);box(u-.063,2.547,.536,.126,.012,.107,'#ffdfa1',16)}
 // Shallow metal glazing bars and a low-reflectance glass skin.
 const panelW=(right-left)/3;
 for(let j=0;j<3;j++){let u=left+j*panelW;panel(u+.025,u+panelW-.022,.405,2.82,front,55,'#b3c4ce')}
 for(const u of [left,left+panelW,left+2*panelW,right]){box(u-.024,.38,.934,.048,2.48,.072,'#766e63',17);box(u-.010,.39,1.008,.018,2.45,.012,bronze,17)}
 for(const y of [.39,2.40,2.83])box(left,y,.947,5.80,.042,.063,trim,17);
 const ca=point(left,.1,back),cb=point(right,.1,1.0);b.steps.push([Math.min(ca[0],cb[0]),Math.max(ca[0],cb[0]),z+left,z+right]);
}


function shop(b,side,z,at,kind){const x=side*at,front=x-side*.19;const wide=7.5;
 cabinet(b,side,z,at,kind);
 b.box(Math.min(x,front-side*.82),2.98,z-wide/2,1.01,.36,wide,'#443942');
 sign(b,front-side*.827,z,wide,2.985,.34,side,19+kind%4);
 strip(b,[front-side*.825,2.95,z-wide/2],[front-side*.825,2.95,z+wide/2],.029,kind===2?'#ffc0a9':warm);
 for(const dz of [-2.3,2.3])glow(b,front-side*.12,1.65,z+dz,kind===1?'#ffe2b5':'#ffbf83',.10,.86);
 if(kind%2===0){const sx=x-side*.9;b.beam([x,4.55,z-3.25],[sx,4.55,z-3.25],.065,steel);
 b.box(Math.min(x,sx),3.75,z-3.26,.9,.61,.12,'#3a3940');b.face([[Math.min(x,sx),4.35,z-3.13],[Math.max(x,sx),4.35,z-3.13],[Math.max(x,sx),3.76,z-3.13],[Math.min(x,sx),3.76,z-3.13]],'#fff4dc',19+kind%4,[[0,0],[1,0],[1,1],[0,1]])}}
function trafficSignal(b,x,z,side){const tip=x-side*3.6;b.spindle(x,0,z,[[0,.23],[.24,.24],[.35,.1],[5.5,.065]],'#758087',8);b.beam([x,5.1,z],[tip,5.1,z],.12,'#85858a');b.beam([x,5.5,z],[tip+.7*side,5.09,z],.036,'#6b7378');
 b.box(tip-.19,4.1,z-.16,.38,.97,.32,'#b58a42');for(let i=0;i<3;i++){const yy=4.27+i*.29;b.box(tip-.12,yy-.10,z+.166,.24,.20,.032,i===0?'#83d6aa':'#3a3839',i===0?16:0);b.box(tip-.13,yy+.095,z+.14,.26,.035,.14,'#555051')}glow(b,tip,4.27,z+.24,'#80e2ae',.24,.27)}
function tree(b,x,z,h){const r=b.seed,s=h/7;const wood='#6f635e';b.spindle(x,0,z,[[0,.23*s],[.55*s,.20*s],[h*.39,.16*s],[h*.65,.08*s]],wood,9);
 const rich=['#596e65','#657765','#7c866d','#87917a','#505f5b'];
 function leaf(cx,cy,cz,w,height,angle,col){const dx=Math.cos(angle)*w*.5,dz=Math.sin(angle)*w*.5;b.face([[cx-dx,cy+height,cz-dz],[cx+dx,cy+height,cz+dz],[cx+dx,cy,cz+dz],[cx-dx,cy,cz-dz]],col,28,[[0,0],[1,0],[1,1],[0,1]])}
 for(let i=0;i<13;i++){const a=i*2.399+.3*r(),rad=s*(.6+1.15*r()),ex=x+Math.cos(a)*rad,ez=z+Math.sin(a)*rad,ey=h*(.59+.24*r()),sy=h*(.30+r()*.17);
 const mx=x+(ex-x)*.48,mz=z+(ez-z)*.48;b.beam([x,sy,z],[mx,sy+.9*s,mz],.14*s,wood);b.beam([mx,sy+.9*s,mz],[ex,ey,ez],.085*s,wood);
 for(let j=0;j<3;j++){let jx=ex+(r()-.5)*1.6*s,jz=ez+(r()-.5)*1.6*s,jy=ey+(r()-.55)*s;
 if(j===0)b.beam([ex,ey,ez],[jx+.2*s,jy+.7*s,jz+.3*s],.047*s,wood);
 const w=(1.3+r()*1.3)*s,height=(1.25+r()*.84)*s,col=rich[Math.floor(r()*rich.length)];leaf(jx,jy-.58*s,jz,w,height,a+j*.81,col);leaf(jx,jy-.58*s,jz,w,height,a+j*.81+1.55,col)}}}
function rooftop(b,x,y,z,r){const wood='#9c7d65';for(const dx of [-1.1,1.1])for(const dz of [-1.1,1.1])b.beam([x+dx,y,z+dz],[x+dx*.75,y+2,z+dz*.75],.16,'#5c5154');
 b.spindle(x,y+1.9,z,[[0,1.38],[.16,1.43],[2.7,1.43],[2.8,1.5],[3.62,.06]],wood,20);
 for(const off of [.3,1.0,1.75,2.5])b.spindle(x,y+1.9+off,z,[[0,1.45],[.045,1.45]],'#686266',20);
 for(let k=0;k<15;k++){const a=k*2*Math.PI/15;b.beam([x+Math.cos(a)*1.425,y+2.0,z+Math.sin(a)*1.425],[x+Math.cos(a)*1.425,y+4.55,z+Math.sin(a)*1.425],.022,'#785d51')}}
function hydrant(b,x,z){b.spindle(x,.14,z,[[0,.19],[.08,.20],[.13,.14],[.58,.14],[.64,.19],[.69,.19],[.80,.09],[.85,.04]],'#b65a40',12);b.beam([x-.24,.56,z],[x+.25,.56,z],.19,'#9d4f40');b.box(x-.1,.96,z-.1,.2,.05,.2,'#a58c71')}
function kiosk(b,x,z){b.box(x,.14,z,2.7,2.14,1.38,'#4b515c',0,{solid:true});const front=z+1.393;
 b.face([[x+.08,2.13,front],[x+2.62,2.13,front],[x+2.62,.58,front],[x+.08,.58,front]],'#ffffff',24,[[0,0],[1,0],[1,1],[0,1]]);
 b.box(x-.20,2.24,z-.15,3.1,.20,1.87,'#47535b',17);b.face([[x-.12,2.43,z+1.73],[x+2.82,2.43,z+1.73],[x+2.82,2.21,z+1.73],[x-.12,2.21,z+1.73]],'#fff5dc',19,[[0,0],[1,0],[1,1],[0,1]]);
 strip(b,[x,2.17,front+.05],[x+2.69,2.17,front+.05],.025,'#ffe2b1');glow(b,x+1.35,1.7,front+.06,'#ffc491',.19,.72)}
function streetDetail(b){const r=b.seed;if(b.id===1||b.id===4){for(const a of b.walls.slice(0,24)){if(a[0]>27||a[1]<-27)continue;let faces=b.faces.filter(f=>f.center[0]>a[0]&&f.center[0]<a[1]&&f.center[2]>a[2]&&f.center[2]<a[3]);const y=Math.max(...faces.map(f=>f.center[1]));if(r()>.43)rooftop(b,(a[0]+a[1])/2,y+.2,(a[2]+a[3])/2,r);
 const side=a[1]<0?-1:1,face=side<0?a[1]:a[0];for(let j=0;j<3;j++){const z=a[2]+2+j*3.6;for(let level=0;level<2;level++)if(r()>.42){const yy=5.3+3.65*level;b.box(Math.min(face,face-side*.55),yy,z,.55,.35,.91,'#a19a97',12);b.box(Math.min(face,face-side*.57),yy-.055,z-.04,.57,.055,.99,'#695f64')}}
 }for(let z=-44;z<40;z+=17){hydrant(b,6.75,z);b.floor(-5.7,z+2,.58,1.1,.014,'#55545d',12)}}
 if(b.id===2)kiosk(b,8.1,3);if(b.id===0)kiosk(b,-.5,6);
 if(b.id===3){b.start={x:-6.1,z:5.3,yaw:.34,pitch:.07};}
 else if(b.id===0){b.start={x:-8.6,z:18.9,yaw:.19,pitch:.24};
 for(const [x,z] of [[-85,-30],[-44,-56]]){for(const s of [-1,1])b.box(x+s*1.25,-.7,z-.7,.67,9.4,1.4,'#a09594',4);b.box(x-1.8,7.4,z-.73,3.6,1.0,1.46,'#aa9c98',4)}
 const line=(t,offset)=>[-104+t*91,3.5+offset,-18-t*58];b.beam(line(0,0),line(1,0),.64,'#696574');for(let i=0;i<=30;i++){const f=i/30,pt=line(f,0),high=3.7+4.8*Math.pow(Math.cos((f-.22)*Math.PI*2.1),2);b.beam(pt,[pt[0],high,pt[2]],.041,'#777180');if(i%2===0)glow(b,pt[0],pt[1]+.20,pt[2],'#ffbd84',.25,.17);if(i){const old=line((i-1)/30,0);b.beam([old[0],3.7+4.8*Math.pow(Math.cos(((i-1)/30-.22)*Math.PI*2.1),2),old[2]],[pt[0],high,pt[2]],.10,'#827885')}}}
 else if(b.id===2)b.start={x:5.6,z:20,yaw:-.13,pitch:.19};
 else if(b.id===1)b.start={x:3.8,z:19,yaw:-.28,pitch:.14};}

function surfaceDetail(b){
 const iron='#605e60',brass='#b49972',stone='#c7b9a6';
 function clock(x,z){
  const y=3.88; b.spindle(x,.14,z,[[0,.39],[.08,.43],[.19,.36],[.26,.32],[.38,.22],[.54,.18],[2.94,.129],[3.07,.21],[3.15,.28]],'#7b8077',18);
  for(let j=0;j<10;j++){const a=j*Math.PI/5,xx=x+.15*Math.cos(a),zz=z+.15*Math.sin(a);b.beam([xx,.77,zz],[xx-.023*Math.cos(a),3.04,zz-.023*Math.sin(a)],.026,brass)}
  for(let s=0;s<4;s++){const angle=s*Math.PI/2,dx=Math.cos(angle),dz=Math.sin(angle),pt=(u,v,d)=>[x+dx*u+dz*d,v,z-dz*u+dx*d];let rr=.535;
   b.face([pt(-rr,y+rr,.54),pt(rr,y+rr,.54),pt(rr,y-rr,.54),pt(-rr,y-rr,.54)],'#f4dca9',58,[[0,0],[1,0],[1,1],[0,1]]);
   for(let j=0;j<28;j++){let a=j*Math.PI/14,c=a+Math.PI/14,ring=(ang,r,d)=>pt(r*Math.cos(ang),y+r*Math.sin(ang),d);
    b.face([ring(a,.48,.55),ring(c,.48,.55),ring(c,.52,.566),ring(a,.52,.566)],brass,17)}
   b.beam(pt(0,y,.568),pt(.175,y+.075,.569),.039,'#4a3c35');b.beam(pt(0,y,.569),pt(-.12,y-.325,.57),.028,'#4a3c35');
  }
  b.box(x-.54,y-.61,z-.54,1.08,.113,1.08,'#8c816b',17);
  b.spindle(x,y+.5,z,[[0,.78],[.09,.77],[.18,.60],[.33,.51],[.49,.29],[.58,.08],[.68,.05]],'#829089',8);glow(b,x,y,z+.56,'#f7d496',.14,.25);b.steps.push([x-.36,x+.36,z-.36,z+.36])
 }
 function pavementCover(x,z,y,r){const p=[],uv=[];for(let j=0;j<28;j++){const a=j*Math.PI/14;p.push([x+r*Math.cos(a),y,z+r*Math.sin(a)]);uv.push([.5+.495*Math.cos(a),.5+.495*Math.sin(a)])}b.face(p,'#c2b6a0',59,uv)}
 if(b.id===3){
  for(const z of [-5,-32])for(const x of [-2.2,2.2]){b.spindle(x,.68,z,[[0,.23],[.09,.27],[.13,.21],[.20,.16],[.24,.18],[.41,.11],[.47,.035]],'#9b9d8d',12)}
  for(let i=0;i<=60;i++){let z=-5-i*27/60,y=AtlasWorld.eye(b,z)-1.65;if(i===0||i===60)y=.19;
   b.box(-1.96,y+.012,z-.018,3.92,.012,.027,'#766d61');
   if(i%3===0)for(let x of [-1.75,1.75])b.box(x-.022,y+.027,z+.06,.044,.009,.044,'#8e8981',17)}
  for(let j=0;j<4;j++){let z=[-43,-1,13,29][j];for(const x of [-4.27,-2.92]){const pts=[[x,.53,z+.31],[x,.66,z+.28],[x,.75,z+.12],[x,.76,z-.012],[x,.72,z-.09],[x,.56,z-.09]];for(let k=1;k<pts.length;k++)b.beam(pts[k-1],pts[k],.043,'#788178')} }
  return
 }
 const water=b.id===0;
 for(let i=0;i<6;i++){const z=-51+i*16.7;
  pavementCover(water?7.2:i%2?3.1:-3.2,z,.031,.39);
  for(const side of water?[1]:[-1,1]){
   const x=water?11.6:side*6.55;
   b.box(x-.19,.009,z-.36,.38,.009,.72,'#585756');
   for(let k=0;k<8;k++)b.box(x-.16,.019,z-.31+k*.083,.32,.017,.027,'#848078',17)
  }
 }
 if(water){
  for(let z=-49;z<39;z+=10){const x=-11.88;
   b.box(x-.32,.11,z-.35,.65,.095,.70,'#878680',17);
   b.spindle(x,.205,z,[[0,.19],[.06,.19],[.21,.141],[.34,.15],[.38,.225],[.45,.23],[.48,.185]],iron,16);
   for(const dx of [-.25,.25])for(const dz of [-.28,.28])b.spindle(x+dx,.205,z+dz,[[0,.033],[.029,.033]],brass,6);
   if(z<12){const prev=(f)=>[x-.04,.60-.39*Math.sin(Math.PI*f),z+10*f];for(let j=0;j<15;j++)b.beam(prev(j/15),prev((j+1)/15),.047,'#8d7962')}
  }
 }else if(b.id===1){
  for(const side of [-1,1])for(const z of [-39,6,21]){
   for(const u of [-3.58,3.61]){const x=side*8.01,zz=z+u;b.spindle(x,.16,zz,[[0,.16],[.08,.19],[.16,.15],[.26,.12],[2.35,.09],[2.42,.13],[2.48,.16],[2.53,.17],[2.69,.19],[2.75,.21]],'#afa399',14);
    for(let j=0;j<8;j++){let a=j*Math.PI/4;b.beam([x+.103*Math.cos(a),.52,zz+.103*Math.sin(a)],[x+.09*Math.cos(a),2.45,zz+.09*Math.sin(a)],.018,'#a09386')}
   }
  }
 }else if(b.id===2){clock(7.25,11.4);clock(-7.6,-35.2)}
 else if(b.id===4){
  // The marquee canopy is a volume with a soffit, fascias, ribs, and lamp sockets.
  for(let j=0;j<16;j++){const z=-.50+j*.34;b.beam([-8.82,3.429,z],[-5.46,3.429,z],.035,'#997f64');
   for(let k=0;k<6;k++){let x=-8.65+k*.60;b.spindle(x,3.378,z,[[0,.039],[.030,.053],[.048,.046]],'#e4c997',8);
    b.box(x-.030,3.366,z-.032,.06,.024,.064,'#ffe5af',16,{top:16})}}
  for(const x of [-8.32,-7.10])for(let j=0;j<5;j++)b.beam([x,4.18+j*1.68,1.75],[x,5.74+j*1.68,1.75],.048,brass);
 }
}


function detail(b){
 const id=b.id,r=b.seed;const sky=[['#303b64','#db9487'],['#414668','#eba483'],['#293758','#cc889a'],['#3b5269','#d1a895'],['#493c60','#e29c8c']];b.sky=sky[id];b.lights=b.lights||[];
 if(id===3){for(const z of [-5,-14,-24,-32])for(const x of [-2.08,2.08]){const y=.19+1.45*Math.sin(Math.PI*Math.min(1,Math.max(0,(-z-5)/27)));lantern(b,x,y,z)}
 for(let i=0;i<38;i++){let x=(r()-.5)*56,z=-8-r()*22;b.floor(x,z,.15+r()*.6,.035,.024,'#bfa58d',7)}
 }else{
 if(id===0){for(let z=-52;z<40;z+=17)shop(b,1,z,12,1);for(let z=-56;z<42;z+=4){b.box(-12.98,.92,z,.08,.09,.56,'#ffd9a2',16)}}
 else{const at=id===2?10:8.9;for(const side of [-1,1]){const rows=id===2?[-56,-38,-20,16,34]:[-54,-39,-24,6,21,36];rows.forEach((z,j)=>shop(b,side,z,side<0&&id===2?11:at,(j+(side<0?1:2)+id)%4))}
 for(const [x,z] of [[-6.66,9],[6.66,-18]])trafficSignal(b,x,z,Math.sign(x))}
 if(id===4){for(let i=0;i<21;i++){let z=-.45+i*.25;b.box(-5.38,3.52,z,.045,.085,.075,pearl,16,{top:16});if(i%5===0)glow(b,-5.36,3.58,z,'#ffc38c',.24,.45)}
 for(let y=4.12;y<12.6;y+=.32)for(const x of [-8.35,-7.08])b.box(x,y,1.71,.045,.068,.036,'#ffbb78',16)}
 if(id===2){for(const [y,w] of [[15,16],[27,12.6],[46,9.2],[51.5,6.2],[55.5,3.5]]){strip(b,[-3-w/2,y,-49+w/2],[-3+w/2,y,-49+w/2],.16,y>45?pearl:'#e8be91');strip(b,[-3-w/2,y,-49-w/2],[-3-w/2,y,-49+w/2],.12,warm)}}
 if(id===0){strip(b,[-11,.5,-40],[-2,54,-42.16],.08,'#9fc4de');strip(b,[7,.5,-40],[-2,54,-42.16],.08,'#c9d4e5')}
 }
 // Secondary rooflines sit behind the walkable blocks and close views at intersections.
 for(let i=0;i<28;i++){const x=-118+i*8.8,z=-112-r()*24,h=11+r()*32,w=4.5+r()*4.8;b.box(x,0,z,w,h*.71,6,'#c0b4bb',i%3===0?4:1);const set=i%4*.24;b.box(x+set,h*.71,z+set,w-2*set,h*.29,6-2*set,'#b6adb6',i%3===0?4:1);if(i%4===0)b.spindle(x+w*.5,h,z+3,[[0,.12],[3+r()*4,.03]],'#9b959c',6)}
 for(const side of [-1,1])for(let i=0;i<9;i++){const xx=side*(id===3?75:49)+r()*4,z=-54+i*13;b.box(xx,0,z,6+r()*6,13+r()*24,7.5,'#bab3bd',i%2?1:4)}
}
function wheel(b,x,y,z){for(let i=0;i<12;i++){let a=i*Math.PI/6,c=a+Math.PI/6;const p=(r,t)=>[x+(x>0?.014:-.014),y+r*Math.cos(t),z+r*Math.sin(t)];b.face([p(.31,a),p(.31,c),p(.16,c),p(.16,a)],'#282a32');b.face([p(.16,a),p(.16,c),p(.036,c),p(.036,a)],i%2?'#a4a6aa':'#656970',17)}}
function automobile(Block,taxi,paint){
 const b=new Block(0);const ring=(z,w,y0,y1,top)=>[[-w,y0,z],[w,y0,z],[w,y1,z],[top,y1+.07,z],[-top,y1+.07,z],[-w,y1,z]];
 const rings=[ring(-2.17,.78,.30,.57,.68),ring(-1.65,.87,.27,.76,.75),ring(-.88,.90,.26,.82,.76),ring(1.32,.88,.26,.80,.78),ring(2.16,.81,.36,.69,.75)];
 for(let j=1;j<rings.length;j++)for(let k=0;k<6;k++)b.face([rings[j-1][k],rings[j-1][(k+1)%6],rings[j][(k+1)%6],rings[j][k]],paint,17);
 b.face(rings[0].slice(0,4),paint,17);b.face(rings.at(-1).slice(0,4),paint,17);
 const sections=[[-1.08,.79,.84],[-.51,.67,1.39],[.52,.65,1.40],[1.35,.77,.85]];
 for(let j=1;j<4;j++){let [z,w,y]=sections[j-1],[Z,W,Y]=sections[j];b.face([[-w,y,z],[w,y,z],[W,Y,Z],[-W,Y,Z]],j===2?paint:'#677a90',j===2?17:18);
 for(const s of [-1,1]){b.face([[s*.825,.85,z],[s*w,y,z],[s*W,Y,Z],[s*.825,.85,Z]],'#687e94',18);b.beam([s*w,y,z],[s*W,Y,Z],.043,paint);b.beam([s*W,Y,Z],[s*.825,.85,Z],.056,'#434958')}}
 for(const s of [-1,1]){for(const z of [-1.34,1.41])wheel(b,s*.907,.335,z);b.box(s*.87-.08,.91,-.67,.17,.12,.21,paint,17);
 for(const z of [-.17,.81])b.box(s*.89-.015,.73,z,.035,.036,.18,'#afb0b1',17);
 for(const [z,col] of [[-2.185,'#fff0cf'],[2.175,'#fc6551']])b.box(s*.63-.13,.55,z,.26,.095,.045,col,16,{top:16})}
 b.box(-.36,.42,-2.19,.72,.12,.035,'#333942');b.box(-.16,.41,2.18,.32,.13,.03,'#dbb976');if(taxi){b.box(-.28,1.48,-.10,.56,.17,.36,'#ffe4ac',16,{top:16});for(const s of [-1,1])b.box(s*.89,.61,-.47,.02,.07,.71,'#3c3c40')}
 bodyDetails(b);return b}
function bus(Block){const b=new Block(0),navy='#45576b',ivory='#d0c8b6';b.box(-1.10,.42,-4.1,2.2,1.65,8.2,ivory,17);b.box(-1.08,2.07,-4.03,2.16,.71,8.05,ivory,17);b.box(-.65,2.79,-2.1,1.3,.19,3.5,'#8e9296',12);
 for(const side of [-1,1]){let x=side*1.115;b.box(x-.011,.68,-4.03,.022,.12,8.03,navy,17);
 for(let i=0;i<7;i++){const z=-3.72+i*1.03,hi=z+.91;
 b.face([[x,2.48,z],[x,2.48,hi],[x,1.41,hi],[x,1.41,z]],'#e9d8b9',44,[[0,0],[1,0],[1,1],[0,1]])}
 for(let z of [-2.73,2.53]){for(let k=0;k<16;k++){const a=k*Math.PI/8,c=a+Math.PI/8,pt=(r,t)=>[x+side*.025,.455+r*Math.cos(t),z+r*Math.sin(t)];b.face([pt(.437,a),pt(.437,c),pt(.235,c),pt(.235,a)],'#252835');b.face([pt(.235,a),pt(.235,c),pt(.03,c),pt(.03,a)],'#8e9397',17)}}
 b.box(x-.06,.75,-4.16,.22,.12,.08,'#fff2d4',16);b.box(x-.06,.75,4.08,.2,.10,.045,'#ff6050',16)}
 b.face([[-.99,2.19,-4.12],[.99,2.19,-4.12],[.99,1.14,-4.12],[-.99,1.14,-4.12]],'#718194',18,[[0,0],[1,0],[1,1],[0,1]]);
 b.face([[.97,2.65,-4.14],[-.97,2.65,-4.14],[-.97,2.25,-4.14],[.97,2.25,-4.14]],'#ffdfa1',45,[[0,0],[1,0],[1,1],[0,1]]);b.box(-.95,.58,-4.16,1.9,.13,.11,navy,17);return b}
function bodyDetails(b){const chrome='#a0a3a4';for(const side of [-1,1]){
 for(const z of [-1.34,1.41]){const x=side*.922;for(let i=0;i<14;i++){const a=i*Math.PI/14,c=(i+1)*Math.PI/14;b.beam([x,.33+.315*Math.sin(a),z+.315*Math.cos(a)],[x,.33+.315*Math.sin(c),z+.315*Math.cos(c)],.033,'#55535a')}}
 b.beam([side*.885,.46,-.91],[side*.885,.46,1.05],.028,chrome);b.beam([side*.825,.849,-1.0],[side*.825,.849,1.22],.032,chrome);
 for(const z of [-.91,.14,1.04])b.beam([side*.896,.81,z],[side*.895,.45,z+.02],.012,'#4d4951');
 b.beam([side*.82,.86,-.73],[side*.96,.94,-.66],.039,'#444952')}
 b.box(-.7,.379,-2.182,1.4,.095,.055,'#474854',17);for(let j=0;j<5;j++)b.box(-.44,.50+j*.025,-2.187,.88,.009,.024,chrome,17);
 b.box(-.155,.448,-2.21,.31,.12,.018,'#d9be81',17);b.box(-.58,.44,2.185,1.16,.07,.024,'#625e66',17);
 for(const sx of [-.45,.22])b.beam([sx,.90,-1.005],[sx+.22,.97,-.94],.017,'#494d53');}

function cast(b,Block){b.cast=[];const r=b.seed;
 if(b.id!==3){const cars=[automobile(Block,true,'#e3a43c'),automobile(Block,false,'#8392a2'),automobile(Block,false,'#8e4c53'),automobile(Block,true,'#f4ae39'),bus(Block)];const n=b.id===0?6:b.id===2?14:10;
 for(let i=0;i<n;i++){const dir=i%2?1:-1,x=b.id===0?(dir<0?5.7:8.7):dir*(b.id===2?3.65:2.35);b.cast.push({model:cars[b.id===2&&i===9?4:i%4],bus:b.id===2&&i===9,kind:'car',x,offset:(Math.floor(i/2)*115/(n/2))+r()*2.5,dir,speed:dir<0?4.5:4.1})}}
}
function pose(b,t){
 const meshes=[],lights=[];
 for(const a of b.cast){const z=-61+((a.offset+t*a.speed*a.dir)%115+115)%115;
 meshes.push({model:a.model,x:a.x,y:.01,z,yaw:a.dir>0?Math.PI:0});
 for(const dir of [-1,1])for(const side of [-1,1])lights.push({x:a.x+side*.63,y:.61,z:z+a.dir*dir*(a.bus?4.19:2.22),color:dir>0?'#ffedca':'#ff614c',size:dir>0?.38:.20,power:dir>0?.70:.36});
 }
 return {meshes,lights}
}
window.Evening={detail,cast,pose,glow,tree,streetDetail,surfaceDetail};
})();
