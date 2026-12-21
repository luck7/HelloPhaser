/* One continuous sheet and two turns of matte three-ply flax twine; +Z faces the customer. */
(function(scope) {
  "use strict";
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (a, b, x) => {const t=clamp((x-a)/(b-a)); return t*t*(3-2*t);};

  const profileRows=54, baseY=-.68, rowStep=.04,atlasWidth=128,atlasHeight=64;
  const sheetShape = `
    vec4 crossSection(float y) {
      float f=clamp((y+.68)*25.,0.,52.999);
      int row=int(floor(f));
      vec4 a=rings[row],b=rings[row+1];
      vec4 prior=rings[max(row-1,0)],next=rings[min(row+2,53)];
      float u=fract(f),u2=u*u,u3=u*u*u;
      vec4 curve=(2.*u3-3.*u2+1.)*a+(u3-2.*u2+u)*.5*(b-prior)
                +(-2.*u3+3.*u2)*b+(u3-u2)*.5*(next-a);
      return clamp(curve,min(a,b),max(a,b));
    }
    vec4 collarSection(float y){
      float h=abs(y);int k=y<0.?0:4;
      vec4 core=vec4(belt,bindingCenter);
      if(h<=.023)return core;
      if(h<.04)return mix(core,collar[k],smoothstep(.023,.04,h));
      if(h<.07)return mix(collar[k],collar[k+1],(h-.04)/.03);
      if(h<.10)return mix(collar[k+1],collar[k+2],(h-.07)/.03);
      return mix(collar[k+2],collar[k+3],clamp((h-.10)/.03,0.,1.));
    }
    // Cauchy ridges have a sharp fold line and a broad, curved shoulder.
    float pleat(float d,float w){float x=d/w;return 1./(1.+x*x);}
    vec3 flatPage(vec2 uv) {
      float s=uv.x*2.-1.,v=uv.y;
      float lp=exp(-32.*(1.-v)),tooth=abs(fract(uv.x*44.+.5)-.5)*.013;
      float idle=1.-smoothstep(.0,.22,stage);
      float swing=.64*sin(clock*.94)+.36*sin(clock*.57+.45*v);
      float tip=pow(clamp(v,0.,1.),1.8),foot=pow(clamp(1.-v,0.,1.),3.);
      float lip=lp*(.073+.014*s+.020*motion*sin(clock*.81+.85*s));
      vec3 page=vec3(.475*s, .22+(v-.5)*1.58-.021*lp+tooth*(1.-smoothstep(.0,.045,v)),
                     .025*(1.-s*s)+lip+.011*sin(v*5.));
      float breath=motion*idle;
      page.x+=breath*(.006*swing*(tip-.65*foot)+.003*sin(1.2+clock*.76)*s*tip);
      page.y+=breath*.0035*s*cos(clock*.79)*tip;
      page.z+=breath*(.017*swing*(tip+.64*foot)+.008*s*s*sin(clock*.82+v*2.));
      float flex=bend*(.25+.75*abs(s))*s*s*(.36+.64*v);
      page.z+=.14*flex;page.x-=.028*s*abs(flex);page.z-=back;
      return page;
    }
    float sectorRadius(float y,float a){
      vec2 uv=vec2(a/6.2831853+.5/128.,(clamp((y+.68)*25.,0.,53.)+.5)/64.);
      vec2 bytes=texture2D(sectorAtlas,uv).rg;
      return (bytes.x*256.+bytes.y)*(2./257.);
    }
    vec3 shape(vec2 uv) {
      vec3 page=flatPage(uv);
      if(stage<=0.)return page;
      float s=uv.x*2.-1.,v=uv.y,tooth=abs(fract(uv.x*44.+.5)-.5)*.013;
      float side=abs(s),right=smoothstep(-.15,.58,s);
      float waist=.367+.021*s,up=max((v-waist)/(1.-waist),0.),toe=max((waist-v)/waist,0.);
      float theta=s*(3.43+.19*s-.10*up)+.15*up+.053*toe;
      float rim=.790+.024*cos(2.9*theta-.5)+.028*cos(2.*theta+.55)
                  -.314*smoothstep(1.20,3.08,abs(theta))+.065*s;
      float finishY=up*rim-toe*(.397+.028*s)+tooth*pow(toe,4.);
      // The back-middle reaches the stems first; the higher far-right
      // corner is the last patch to finish the diagonal sweep.
      float phase=.005+.22*side+.095*right*side+.072*up*side;
      float support=smoothstep(.0+.084*side,.34+.19*side,stage);
      float swingAround=smoothstep(phase,phase+.335,stage);
      float closing=smoothstep(.055+.095*side, .48+.16*side+.045*right, stage);
      float y=mix(page.y,finishY,support)+.049*sin(3.14159*swingAround)*side*(.38+.62*right);
      vec4 contact=crossSection(y);
      float flare=.033+.19*up+.046*toe;
      float clearance=.009+.011*up+.005*toe;
      vec2 envelope=contact.xy+clearance;
      vec2 casing=vec2(flare,flare*.938);
      vec2 join=max(vec2(0.),.065-abs(casing-envelope));
      vec2 axis=max(casing,envelope)+join*join/(4.*.065);
      if(directional>.5){
        float initial=atan(page.x,-page.z);
        float current=mix(initial,theta,swingAround);
        axis=vec2(max(flare,sectorRadius(y,current)+clearance));
      }
      axis+=.006*smoothstep(.78,1.,s);
      // Only a trace of diagonal tension remains at the gripping point.
      float h=up-.44*toe;
      float folds=.0045*pleat(s+.76+.15*h,.060+.028*up)
                 +.0050*pleat(s-.72+.27*h-.09*h*h,.057+.021*up);
      float propagation=smoothstep(.16+.19*side+.11*up,.34+.19*side+.14*up,stage);
      float fan=(1.-smoothstep(.21,.64,up))*(1.-.90*toe);
      float transient=exp(-24.*abs(stage-(.35+.22*up+.13*right)));
      float corner=pleat(s-.91+.36*(up-.40),.021+.018*up)*smoothstep(.18,.37,up);
      float finalFold=(folds*fan*(1.+.38*transient)+.002*corner*smoothstep(.46,.68,stage))*propagation;
      axis+=finalFold;
      // The waist is cylindrical between the two turns of hemp. The sheet
      // continues above/below the turns with small gathering creases.
      float grip=1.-smoothstep(.020,.12,abs(y));
      float slack=.0065*(1.-smoothstep(.87,.977,stage));
      vec2 center=contact.zw;
      if(fitted>.5){
        vec4 local=collarSection(y);
        float transit=smoothstep(.048,.150,abs(y));
        vec2 radial=mix(local.xy,axis,transit);
        center=mix(local.zw,center,transit);
        // Enclose the locally surveyed ellipse as its centre blends back
        // toward the wider dressing envelope. Inside the tie only actual
        // cut stems, their sway and the thickness of film set the radius.
        float shift=length((local.zw-center)/max(local.xy,vec2(.0001)));
        vec2 guard=local.xy*(1.+shift);
        axis=mix(max(radial,guard),axis,smoothstep(.13,.15,abs(y)))+slack*grip;
      }else{
        axis=mix(belt+slack,axis,1.-grip);
        if(directional<.5)axis=max(axis,contact.xy+.0018);
      }
      vec2 origin=(page.xz-center)/axis;
      float firstAngle=atan(origin.x,-origin.y),firstDistance=length(origin);
      float a=mix(firstAngle,theta,swingAround);
      // Polar interpolation cannot cut through a flower the way a straight
      // blend between a flat page and a rolled sheet can.
      float radial=mix(firstDistance,1.,closing)+.045*sin(3.14159*swingAround)*side;
      return vec3(center.x+axis.x*radial*sin(a),y,center.y-axis.y*radial*cos(a));
    }`;
  const vert=`
    uniform float stage,bend,clock,motion,back;
    uniform vec2 belt,bindingCenter;
    uniform float fitted,directional;
    uniform sampler2D sectorAtlas;
    uniform vec4 collar[8];
    uniform vec4 rings[54];
    varying vec2 st;
    varying vec3 nview, eye;
    `+sheetShape+`
    void main() {
      st=uv;
      vec3 p=shape(uv);
      vec3 du=shape(uv+vec2(.001,0.))-p;
      vec3 dv=shape(uv+vec2(0.,.001))-p;
      nview=normalize(normalMatrix*cross(du,dv));
      vec4 view=modelViewMatrix*vec4(p,1.);
      eye=-view.xyz; gl_Position=projectionMatrix*view;
    }`;
  const frag=`
    uniform sampler2D ticket;
    uniform float stage,trim,scanAt,printHead,printRow;
    varying vec2 st;
    varying vec3 nview,eye;
    void main() {
      if(st.y<trim)discard;
      vec4 print=texture2D(ticket,st);
      vec3 n=normalize(nview);
      float delayed=smoothstep(.115+.18*distance(st,vec2(.45,.37)),.56+.13*distance(st,vec2(.45,.37)),stage);
      float diffuse=.91+.09*abs(dot(n,normalize(vec3(-.48,.68,.60))));
      vec3 paper=mix(vec3(.985,.975,.95),print.rgb,print.a)*diffuse;
      if(printRow>-.75){
        float py=1.-st.y,row=floor((py-.295+.034)/.068);
        float center=.295+.068*row;
        if(row>=0.&&row<=7.&&py>=center-.027&&py<=center+.012){
          float hidden=row>printRow?1.:abs(row-printRow)<.01&&printHead<1.?
                       smoothstep(printHead-.022,printHead+.022,st.x):0.;
          vec3 stock=texture2D(ticket,vec2(.015+.025*fract(st.x*13.7+row*.37),st.y)).rgb*diffuse;
          paper=mix(paper,stock,hidden);
        }
      }
      float heat=exp(-pow((st.y-scanAt)/.027,2.));
      paper+=vec3(.055)*heat;
      if(stage<=0.){gl_FragColor=vec4(paper,1.);}else{
      vec3 e=normalize(eye);
      float edge=pow(1.-abs(dot(n,e)),2.3);
      vec3 reflected=reflect(-e,n);
      float sky=exp(-pow((reflected.x+.62*reflected.y-.185)/.071,2.));
      float band=exp(-pow((reflected.x+.50*reflected.y+.71)/.14,2.));
      float hem=1.-smoothstep(.0005,.0038,min(min(st.x,1.-st.x),min(st.y,1.-st.y)));
      float light=clamp(.78*sky+.64*band+.30*edge+.44*hem,0.,1.);
      vec3 film=mix(vec3(.53,.54,.501),vec3(1.,.995,.965),light);
      float opacity=.041+.13*edge+.12*sky+.068*band+.19*hem;
      gl_FragColor=vec4(mix(paper,film,delayed),mix(1.,opacity,delayed));
      }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  // The receipt view needs just the stock deformation; it never uploads or
  // evaluates the gathered bouquet profile during printing or edge dragging.
  const flatVert=`
    uniform float stage,bend,clock,motion,back;
    varying vec2 st;varying vec3 nview,eye;
    `+sheetShape.slice(sheetShape.indexOf("vec3 flatPage"),sheetShape.indexOf("float sectorRadius"))+`
    void main(){
      st=uv;vec3 p=flatPage(uv);
      vec3 du=flatPage(uv+vec2(.002,0.))-p,dv=flatPage(uv+vec2(0.,.002))-p;
      nview=normalize(normalMatrix*cross(du,dv));
      vec4 view=modelViewMatrix*vec4(p,1.);eye=-view.xyz;
      gl_Position=projectionMatrix*view;
    }`;

  function createWrapper(receiptTexture) {
    const T=scope.THREE,group=new T.Group();
    group.name="Receipt, folded cellophane and flax twine";
    const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    const sheetGeometry=new T.PlaneGeometry(1,1,90,57);
    const flatGeometry=new T.PlaneGeometry(1,1,88,21);
    const ringData=Array.from({length:profileRows},()=>new T.Vector4(0,0,0,0));
    const bytes=new Uint8Array(atlasWidth*atlasHeight*4);
    const sectorAtlas=new T.DataTexture(bytes,atlasWidth,atlasHeight,T.RGBAFormat,T.UnsignedByteType);
    sectorAtlas.minFilter=sectorAtlas.magFilter=T.LinearFilter;sectorAtlas.wrapS=T.RepeatWrapping;
    sectorAtlas.needsUpdate=true;
    const uniform={stage:{value:0},bend:{value:0},ticket:{value:receiptTexture},
      trim:{value:0},scanAt:{value:-2},printHead:{value:1},printRow:{value:-1},back:{value:0},
      motion:{value:1},clock:{value:0},rings:{value:ringData},belt:{value:new T.Vector2(.067,.067)},
      bindingCenter:{value:new T.Vector2()},fitted:{value:0},directional:{value:0},sectorAtlas:{value:sectorAtlas},
      collar:{value:Array.from({length:8},()=>new T.Vector4())}};
    const sheetFrag=T.ShaderChunk.colorspace_fragment?frag:frag.replace("colorspace_fragment","encodings_fragment");
    const sheetMat=new T.ShaderMaterial({uniforms:uniform,vertexShader:vert,fragmentShader:sheetFrag,
      side:T.DoubleSide,transparent:true,depthWrite:false});
    const flatMat=new T.ShaderMaterial({uniforms:uniform,vertexShader:flatVert,fragmentShader:sheetFrag,
      side:T.DoubleSide,transparent:false,depthWrite:true});
    const sheet=new T.Mesh(flatGeometry,flatMat);
    sheet.frustumCulled=false;sheet.renderOrder=4;group.add(sheet);

    // Three actual helical plies and an uneven textile pigment. Free ends
    // relax after the overhand knot closes; both wraps share a continuous helix.
    const cords=new T.Group();group.add(cords);
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.97,metalness:0,side:T.DoubleSide});
    const lengths=[],fiberColor=new T.Color();
    let currentP=0,idleId=null;
    const jobs=[];
    const idle=scope.requestIdleCallback?cb=>scope.requestIdleCallback(cb,{timeout:120}):cb=>setTimeout(cb,8);
    const cancelIdle=scope.cancelIdleCallback?i=>scope.cancelIdleCallback(i):clearTimeout;
    const media=scope.matchMedia?.('(prefers-reduced-motion: reduce)');
    function cancelPrep(){if(idleId!==null)cancelIdle(idleId);idleId=null;jobs.length=0;}
    function run(job){job.build();}
    function background(){
      if(!jobs.length||idleId!==null)return;
      idleId=idle(deadline=>{
        idleId=null;if(!jobs.length)return;const now=performance.now();
        do {run(jobs.shift());}
        while(jobs.length&&performance.now()-now<3&&(!deadline||deadline.timeRemaining()>2));
        syncCord(currentP);background();
      });
    }
    function clearCord(){
      for(const item of lengths)item.mesh.geometry.dispose();
      lengths.length=0;cords.clear();
    }
    function rope(fn,start,end,length,{thickness=.0034,pitch=.026,drape=0,fray=false,loose=0,bight=0,wrapCenter=null}={}){
      const around=5,rings=Math.max(19,Math.ceil(length/pitch*7));
      const path=Array.from({length:rings+1},(_,i)=>fn(i/rings));
      const geometry=new T.BufferGeometry(),position=[],normals=[],color=[],indices=[],offsets=[];
      const nrm=V(),bin=V(),cross=V(),pos=V(),normal=V(),lastNormal=V(),t=V(),qv=V();
      const rotation=new T.Quaternion(),lastT=V();
      const drawnLength=path.reduce((sum,p,i)=>sum+(i?p.distanceTo(path[i-1]):0),0);
      let arc=0;
      for(let j=0;j<=rings;j++){
        const u=j/rings,center=path[j];
        t.subVectors(path[Math.min(rings,j+1)],path[Math.max(0,j-1)]).normalize();
        if(j===0){
          nrm.set(Math.abs(t.y)>.85?1:0,Math.abs(t.y)>.85?0:1,0).addScaledVector(t,-(Math.abs(t.y)>.85?t.x:t.y)).normalize();
        }else{
          arc+=center.distanceTo(path[j-1]);
          rotation.setFromUnitVectors(lastT,t);nrm.copy(lastNormal).applyQuaternion(rotation).normalize();
        }
        bin.crossVectors(t,nrm).normalize();lastT.copy(t);lastNormal.copy(nrm);
        for(let k=0;k<3;k++){
          const endStart=drawnLength*.91,release=Math.max(.0005,drawnLength*.018);
          const laid=fray&&arc>endStart?endStart+release*(1-Math.exp(-(arc-endStart)/release)):arc;
          const twist=laid*Math.PI*2/pitch+k*2*Math.PI/3;
          cross.copy(nrm).multiplyScalar(Math.cos(twist)).addScaledVector(bin,Math.sin(twist));
          const frayFactor=fray?ease(.915,1,u):0;
          const plyRadius=thickness*(1-.65*frayFactor);
          const axisGap=thickness*(.72+.91*frayFactor);
          const grain=.89+.055*Math.sin(arc*665+k*2)+.045*Math.sin(arc*209+k);
          for(let a=0;a<around;a++){
            const ang=twist+2*Math.PI*a/around;
            normal.copy(nrm).multiplyScalar(Math.cos(ang)).addScaledVector(bin,Math.sin(ang));
            pos.copy(center).addScaledVector(cross,axisGap).addScaledVector(normal,plyRadius)
              .addScaledVector(t,(k-1)*.004*frayFactor*frayFactor);
            position.push(pos.x,pos.y,pos.z);normals.push(normal.x,normal.y,normal.z);
            fiberColor.setHex([0xb3936c,0xc8ad83,0xc1a279][k]).multiplyScalar(grain);
            color.push(fiberColor.r,fiberColor.g,fiberColor.b);
            const pocket=Math.sin(Math.PI*u);
            qv.set(drape*.036*Math.pow(u,1.4)+loose*.043*pocket,
                   .036*Math.abs(drape)*u*u+Math.abs(loose)*.055*pocket*pocket,
                   .012*Math.abs(drape)*u+Math.abs(loose)*.040*pocket);
            if(wrapCenter)qv.set(pos.x-wrapCenter.x,0,pos.z-wrapCenter.z).normalize().multiplyScalar(.0065);
            if(bight)qv.set(-bight*.051*pocket,-.059*pocket*pocket,.027*pocket);
            offsets.push(qv.x,qv.y,qv.z);
            if(j<rings){
              const ix=j*around*3+k*around+a,b=j*around*3+k*around+(a+1)%around;
              indices.push(ix,b,ix+around*3,b,b+around*3,ix+around*3);
            }
          }
        }
      }
      geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
      geometry.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
      geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
      geometry.setIndex(indices);
      if(drape||loose||bight||wrapCenter){geometry.morphTargetsRelative=true;geometry.morphAttributes.position=[new T.Float32BufferAttribute(offsets,3)];}
      const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;
      cords.add(mesh);lengths.push({mesh,start,end,rings,drape,loose,bight,wrapCenter});
    }
    function rebuildTwine(cx,cz){
      clearCord();
      const strand=(...args)=>jobs.push({kind:'cord',build:()=>rope(...args)});
      const rx=uniform.belt.value.x+.0025,rz=uniform.belt.value.y+.0025;
      const size=Math.min(1,Math.max(.66,Math.sqrt(rx*rz)/.052));
      const helix=t=>{const a=t*4*Math.PI;
        return V(cx+rx*Math.sin(a),size*(-.013+t*.026+.005*Math.sin(a)+.0018*Math.sin(2*a)),cz+rz*Math.cos(a));};
      const total=2*Math.PI*(rx+rz);
      const wrapCenter=V(cx,0,cz);
      const gauge={thickness:.0034*(.55+.45*size),pitch:.026*(.4+.6*size)};
      strand(q=>helix(.25-.25*q),.668,.770,total*.25,{wrapCenter,...gauge});
      strand(q=>helix(.25+.75*q),.668,.841,total*.75,{wrapCenter,...gauge});
      const tie=(pts,a,b,opts)=>{
        const curve=new T.CatmullRomCurve3(pts.map(([x,y,z])=>V(cx+x*size,y*size,cz+rz+z*size)),false,"centripetal");
        strand(q=>curve.getPointAt(q),a,b,curve.getLength(),{...gauge,...opts});
      };
      tie([[0,-.013,0],[-.015,-.011,.004],[-.017,.003,.014],[-.004,.012,.018],
        [.011,.007,.017],[.014,-.003,.018],[.006,-.011,.021]],.790,.899,{loose:-.80});
      tie([[0,.013,0],[.015,.011,.004],[.015,.005,.008],[.006,-.003,.006],
        [-.005,-.006,.010],[-.014,-.010,.020]],.846,.932,{loose:.45});
      // The left bight is dressed upward; the right crosses the centre and
      // turns its nose toward the viewer. The ends leave on opposite sides.
      const bow=(pts,start,end,opts)=>{
        const curve=new T.CatmullRomCurve3(pts.map(([x,y,z])=>V(cx+x,y,cz+rz+z)),false,"centripetal");
        strand(q=>curve.getPointAt(q),start,end,curve.getLength(),{...gauge,...opts});
      };
      bow([[-.014*size,-.010*size,.020*size],[-.048,.020,.023],[-.115,.065,.028],
        [-.147,.062,.022],[-.152,.038,.018],[-.115,.016,.015],
        [-.047,.003,.012],[.005*size,-.004*size,.008*size]],.768,.884,{bight:-1});
      bow([[.006*size,-.011*size,.021*size],[.049,.007,.030],[.100,.037,.045],
        [.131,.040,.050],[.139,.020,.047],[.123,.001,.034],
        [.054,-.013,.023],[-.006*size,-.006*size,.010*size]],.844,.950,{bight:1});
      bow([[-.006*size,-.006*size,.010*size],[-.029,-.036,.040],[-.061,-.097,.067],
        [-.059,-.178,.092],[-.081,-.239,.124],[-.079,-.260,.131]],.820,.962,{drape:-1,fray:true});
      bow([[.005*size,-.004*size,.008*size],[.036,-.038,.052],[.069,-.091,.082],
        [.096,-.134,.109],[.100,-.183,.128],[.116,-.203,.131]],.878,.975,{drape:1,fray:true});
    }
    function setEnvelope(data){
      // Studio measures conservative swept-triangle radii at 4 cm intervals
      // in bouquet-local coordinates before the flower flight begins.
      cancelPrep();const tiers=data?.tiers||[];
      uniform.back.value=data?Math.max(0,Number(data.back)||0):0;
      if(!tiers.length){
        clearCord();cords.visible=false;
        uniform.directional.value=0;uniform.fitted.value=0;return;
      }
      let row=0;
      for(let i=0;i<profileRows;i++){
        const y=baseY+i*rowStep,dst=ringData[i];
        while(row<tiers.length-1&&tiers[row+1].y<y-1e-6)row++;
        const a=tiers[row],b=tiers[Math.min(row+1,tiers.length-1)];
        const mix=clamp((y-a.y)/Math.max(.00001,b.y-a.y));
        const value=k=>(a[k]||0)+((b[k]||0)-(a[k]||0))*mix;
        dst.set(value("rx"),value("rz"),value("cx"),value("cz"));
      }
      // A tensioned film follows a smooth supporting envelope, touching a
      // few tips rather than reproducing every horizontal sampling slab.
      const measured=ringData.map(r=>[r.x,r.y]);
      const wi=Math.round(-baseY/rowStep);
      function smoothProfile(raw,set,sector=false){
        const middle=raw[wi],neighbor=Math.max(raw[wi-1],raw[wi+1]);
        const grip=Math.max(sector?.012:.026,middle+.63*Math.max(0,neighbor-middle));
        for(const sign of [-1,1]){
          const n=sign<0?wi:raw.length-1-wi,points=[[0,grip]];
          const pitch=sector?(sign<0?.040:.065):(sign<0?.105:.145);
          let highest=grip;
          for(let j=1;j<=n;j++){
            const i=wi+sign*j,prev=raw[Math.max(0,i-1)],next=raw[Math.min(raw.length-1,i+1)];
            const guard=raw[i]+(sector?.60:.78)*Math.max(0,prev-raw[i],next-raw[i]);
            highest=Math.max(highest,guard-pitch*j*rowStep);
            const height=highest+pitch*j*rowStep;
            // Upper concave hull with outward slope guaranteed on each limb.
            while(points.length>1){
              const a=points[points.length-2],b=points[points.length-1];
              if((b[1]-a[1])/(b[0]-a[0])>(height-b[1])/(j-b[0])+1e-7)break;
              points.pop();
            }
            points.push([j,height]);
          }
          const lines=points.slice(1).map((b,k)=>{const a=points[k];return [a[0],a[1],(b[1]-a[1])/(b[0]-a[0])];});
          for(let j=1;j<=n;j++){
            const support=lines.map(([index,height,slope])=>height+(j-index)*slope);
            const minimum=Math.min(...support);
            // Weighted tangents continuously round each change of generator
            // while staying above the conservative supporting hull.
            let sum=0,weight=0;
            for(const height of support){const w=Math.exp(-(height-minimum)/(sector?.012:.022));sum+=height*w;weight+=w;}
            set(wi+sign*j,sum/weight);
          }
        }
        set(wi,grip);
        return grip+.0052;
      }
      const smoothAxis=axis=>smoothProfile(measured.map(v=>v[axis]),(i,v)=>axis===0?ringData[i].x=v:ringData[i].y=v);
      uniform.belt.value.set(smoothAxis(0),smoothAxis(1));
      uniform.directional.value=tiers.every(t=>t.sectors?.length===12)?1:0;
      if(uniform.directional.value){
        // Model a sheet spanning the empty wedges between flowers as a
        // convex flexible cross section. Each support plane encloses whole
        // sector arcs, not just their centres. Prebake once per order.
        const sectors=Array.from({length:12},(_,k)=>{
          const raw=ringData.map((_,row)=>{
            const j=Math.max(0,Math.min(tiers.length-1,Math.round((baseY+row*rowStep-tiers[0].y)/rowStep)));
            return Math.max(.005,tiers[j].sectors[k]);
          });
          const fitted=new Float32Array(profileRows);
          smoothProfile(raw,(i,v)=>fitted[i]=v,true);
          return fitted;
        });
        const tau=2*Math.PI,nplanes=72,step=tau/12;
        const normals=Array.from({length:nplanes},(_,j)=>j*tau/nplanes);
        const cosines=normals.map(a=>sectors.map((_,k)=>{
          const delta=Math.acos(Math.max(-1,Math.min(1,Math.cos(a-(k+.5)*step))));
          return Math.cos(Math.max(0,delta-step*.5));
        }));
        const directions=Array.from({length:atlasWidth},(_,k)=>normals.map(a=>Math.cos(k*tau/atlasWidth-a)));
        const writeRow=row=>{
          const i=Math.min(profileRows-1,row);
          const planes=cosines.map(c=>Math.max(...c.map((v,k)=>v*sectors[k][i])));
          const rounded=planes.map((v,k)=>{
            const a=planes[(k+nplanes-2)%nplanes],b=planes[(k+2)%nplanes];
            return Math.max(v,.5*v+.25*(a+b)/Math.cos(2*tau/nplanes));
          });
          for(let k=0;k<atlasWidth;k++){
            let radius=Infinity;
            for(let j=0;j<nplanes;j++){
              const c=directions[k][j];if(c>.025)radius=Math.min(radius,rounded[j]/c);
            }
            const encoded=Math.min(65535,Math.ceil((radius+.0025)*32767.5));
            const ix=(row*atlasWidth+k)*4;
            bytes[ix]=encoded>>8;bytes[ix+1]=encoded&255;bytes[ix+3]=255;
          }
        };
        for(let start=0;start<atlasHeight;start+=4){
          jobs.push({kind:'atlas',build:()=>{
            for(let row=start;row<start+4;row++)writeRow(row);
            if(start+4===atlasHeight)sectorAtlas.needsUpdate=true;
          }});
        }
      }
      const waist=ringData[wi];
      const fitted=data?.binding;
      uniform.fitted.value=fitted?.rx>0&&fitted?.rz>0?1:0;
      uniform.bindingCenter.value.set(waist.z,waist.w);
      if(uniform.fitted.value){
        uniform.belt.value.set(fitted.rx+.0008,fitted.rz+.0008);
        uniform.bindingCenter.value.set(fitted.cx||0,fitted.cz||0);
        for(const [index,y] of [-.04,-.07,-.10,-.13,.04,.07,.10,.13].entries()){
          const exact=fitted.sections?.find(s=>Math.abs(s.y-y)<.0002);
          const shell=ringData[Math.round((y-baseY)/rowStep)];
          const entry=uniform.collar.value[index];
          if(exact)entry.set(exact.rx+.0015,exact.rz+.0015,exact.cx||0,exact.cz||0);
          else{
            const v=ease(.023,.13,Math.abs(y));
            entry.set(fitted.rx+(shell.x-fitted.rx)*v+.0015,
              fitted.rz+(shell.y-fitted.rz)*v+.0015,(fitted.cx||0)*(1-v)+shell.z*v,(fitted.cz||0)*(1-v)+shell.w*v);
          }
        }
      }
      rebuildTwine(uniform.bindingCenter.value.x,uniform.bindingCenter.value.y);
      syncCord(currentP);background();
    }
    function syncCord(p){
      cords.visible=p>.668;
      if(!cords.visible)return;
      for(const {mesh,start,end,rings,drape,loose,bight,wrapCenter} of lengths){
        const u=ease(start,end,p);
        mesh.visible=u>0;
        mesh.geometry.setDrawRange(0,Math.floor(rings*u)*5*3*6);
        if(loose)mesh.morphTargetInfluences[0]=1-ease(.933,.984,p);
        if(bight)mesh.morphTargetInfluences[0]=1-ease(bight<0?.84:.904,bight<0?.953:.981,p);
        if(drape)mesh.morphTargetInfluences[0]=1-ease(.952,1,p);
        if(wrapCenter)mesh.morphTargetInfluences[0]=1-ease(.87,.977,p);
      }
    }
    function update(p,time,bend=0){
      p=clamp(p||0);
      let built=false;
      while(jobs.length&&(p>.668||(p>0&&jobs[0].kind==='atlas'))){run(jobs.shift());built=true;}
      uniform.stage.value=p;uniform.clock.value=Number.isFinite(time)?time:0;
      uniform.motion.value=media?.matches?0:1;
      uniform.bend.value=Number.isFinite(bend)?bend:0;
      sheetMat.depthWrite=p<.10;
      sheet.geometry=p>0?sheetGeometry:flatGeometry;
      sheet.material=p>0?sheetMat:flatMat;
      if(currentP!==p||built)syncCord(p);
      currentP=p;
    }
    function dispose(){
      cancelPrep();
      group.removeFromParent();sheetGeometry.dispose();flatGeometry.dispose();sheetMat.dispose();flatMat.dispose();sectorAtlas.dispose();
      clearCord();material.dispose();
    }
    setEnvelope(null);update(0,0);
    return {group,sheet,update,setEnvelope,dispose};
  }
  scope.createWrapper=createWrapper;
})(typeof window==="undefined"?globalThis:window);
