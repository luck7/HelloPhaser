import * as T from 'three';
import gsap from 'gsap';
import {wrapLines} from 'paperlab';
import {prepareBouquet} from './prepare';


const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const V=(x,y,z)=>new T.Vector3(x,y,z);
export const costs=[8,5,6,7,6,8,7,4,5,5,4,6,6,5,7,5,5,4,6,5,4,5,7,6];
const rowY=i=>.295+i*.068;
const stampX=.594,stampSize=.088;

export class Studio {
  constructor(host,callbacks){
    this.host=host;this.cb=callbacks;this.mode='choose';this.angle=0;this.pitch=0;this.drag=null;this.bend=0;this.last=0;this.playTime=0;
    this.renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));this.renderer.setClearColor(0xf5f2eb,0);
    host.prepend(this.renderer.domElement);
    this.scene=new T.Scene();this.root=new T.Group();this.scene.add(this.root);
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.02,25);
    this.scene.add(new T.HemisphereLight(0xfff9ed,0xe2d9cf,1.63));
    const key=new T.DirectionalLight(0xfff7e8,2.1);key.position.set(-3,5,4);this.scene.add(key);
    const rim=new T.DirectionalLight(0xffffff,1.25);rim.position.set(2,3,-2);this.scene.add(rim);
    this.c=document.createElement('canvas');this.c.width=640;this.c.height=1064;this.ctx=this.c.getContext('2d');
    this.tex=new T.CanvasTexture(this.c);this.tex.colorSpace=T.SRGBColorSpace;this.tex.generateMipmaps=false;this.tex.minFilter=T.LinearFilter;
    this.wrapper=window.createWrapper(this.tex);this.root.add(this.wrapper.group);
    this.flowerGroup=new T.Group();this.root.add(this.flowerGroup);this.models=[];this.icons=[];this.seen=new Set();
    this.paper=document.createElement('canvas');this.paper.width=192;this.paper.height=192;
    const pc=this.paper.getContext('2d'),grain=pc.createImageData(192,192);
    let seed=65;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    for(let i=0;i<grain.data.length;i+=4){const d=rand()<.25?Math.floor(rand()*8):0;grain.data[i]=255-d;grain.data[i+1]=253-d;grain.data[i+2]=247-d;grain.data[i+3]=255}
    pc.putImageData(grain,0,0);this.paperPattern=this.ctx.createPattern(this.paper,'repeat');
    this.job=0;this.flowerMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.77,metalness:0,side:T.DoubleSide});
    this.mark=new Image();this.mark.onload=()=>this.draw();this.mark.src=window.ART.ink;
    this.stamps=new Map();this.reducedMotion=matchMedia('(prefers-reduced-motion:reduce)').matches;
    this.warmMaterials();
    this.size=new ResizeObserver(()=>this.resize());this.size.observe(host);
    this.abort=new AbortController();const el=this.renderer.domElement;
    for(const [k,fn] of [['pointerdown','down'],['pointermove','move'],['pointerup','up'],['pointercancel','up']])el.addEventListener(k,e=>this[fn](e),{signal:this.abort.signal});
    this.resize();this.loop=this.loop.bind(this);this.raf=requestAnimationFrame(this.loop)
  }
  resize(){
    const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;
    this.renderer.setSize(w,h,false);
    const height=Math.max(2.02,1.58*h/w),width=height*w/h;
    Object.assign(this.camera,{left:-width/2,right:width/2,top:height/2,bottom:-height/2});
    this.camera.position.set(0,.225,4);this.camera.lookAt(0,.225,0);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld()
  }
  frameKnot(amount){
    const detail=this.reducedMotion?0:clamp(amount);
    if(this.knotFrame===detail)return;
    this.knotFrame=detail;this.camera.zoom=1+1.22*detail;
    this.camera.position.y=.225-.20*detail;this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld()
  }
  warmMaterials(){
    // Let the browser link the petal and printed-icon programs before their
    // first visible frame. The real meshes/textures reuse the program keys.
    const warm=new T.Scene(),g=new T.PlaneGeometry(.01,.01);
    g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(12).fill(1),3));
    const pixel=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);pixel.colorSpace=T.SRGBColorSpace;pixel.needsUpdate=true;
    const ink=new T.SpriteMaterial({map:pixel,transparent:true,depthTest:false});
    warm.add(new T.Mesh(g,this.flowerMaterial),new T.Sprite(ink));
    this.renderer.compileAsync(warm,this.camera,this.scene).catch(()=>{}).finally(()=>{g.dispose();ink.dispose();pixel.dispose()})
  }
  warmStamp({i,v}){
    const key=i+'/'+v;if(this.stamps.has(key))return;
    const tex=new T.TextureLoader().load(window.flowerStamp(i,v),loaded=>{
      const upload=()=>this.renderer.initTexture(loaded);
      if(window.requestIdleCallback)window.requestIdleCallback(upload,{timeout:320});else setTimeout(upload,8)
    });
    tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;this.stamps.set(key,tex)
  }
  data(order,name,note){this.order=order;this.name=name;this.note=note;order.forEach(o=>this.warmStamp(o));this.draw()}
  draw(){
    const c=this.ctx;if(!this.order)return;c.fillStyle=this.paperPattern;c.fillRect(0,0,640,1064);
    c.textAlign='center';c.fillStyle='#332e26';
    if(this.mark.complete&&this.mark.naturalWidth)c.drawImage(this.mark,228,17,184,121);else{c.font='40px Georgia';c.fillText('Always Blossom',320,104)}
    c.font='16px monospace';c.fillText('F L O R A L   A T E L I E R',320,161);
    const line=y=>{c.strokeStyle='#b1aa9b';c.setLineDash([6,7]);c.beginPath();c.moveTo(43,y);c.lineTo(597,y);c.stroke();c.setLineDash([])};
    const lineText=(s,x,y,align='left',font='22px monospace',color='#39342b')=>{c.font=font;c.textAlign=align;c.fillStyle=color;c.fillText(s,x,y)};
    line(182);lineText('CUSTOM ORDER 0086',320,217,'center');lineText('FOR '+(this.name||'YOU').toUpperCase(),320,249,'center','18px monospace');line(270);
    for(let i=0;i<8;i++){
      const y=rowY(i)*1064,o=this.order[i];
      const ink=o?'#373228':'#b4afa1';
      lineText(String(i+1).padStart(2,'0'),44,y,'left','17px monospace',ink);
      lineText(o?window.flowerCatalog[o.i].name.toUpperCase():'—',91,y,'left','21px monospace',ink);
      if(o){lineText('1',475,y,'center','18px monospace',ink);lineText('$'+costs[o.i]+'.00',595,y,'right','19px monospace',ink)}
    }
    line(854);lineText('TOTAL',47,884);lineText('$'+this.order.reduce((s,o)=>s+costs[o.i],0)+'.00',595,884,'right');
    const note=wrapLines(c,this.note||'Hand-tied for you.',555,'italic 20px Georgia');lineText(note[0]||'',320,911,'center','italic 19px Georgia');
    if(!this.torn){line(918);let x=157;for(let i=0;i<102;i++){let width=1+((i*31^(i>>1))%4);if(i%2===0)c.fillRect(x,940,width,47);x+=width+1}lineText('AB   0086   FLORAL ORDER',320,1017,'center','14px monospace')}
    this.tex.needsUpdate=true
  }
  point(e){const r=this.renderer.domElement.getBoundingClientRect();return V((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2,.5).unproject(this.camera)}
  down(e){if(this.drag)return;this.renderer.domElement.setPointerCapture(e.pointerId);const v=this.point(e);
    this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,edge:Math.abs(v.x)>.39&&Math.abs(v.x)<.52,tear:v.y<-.37&&!this.torn&&Math.abs(v.x)<.475,last:null};
  }
  move(e){const d=this.drag;if(!d||e.pointerId!==d.id)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(this.preview||this.mode==='ready'){this.angle+=dx*.009;this.pitch=clamp(this.pitch+dy*.004,-.44,.42)}
    else if(d.tear&&dy>34&&['choose','scan'].includes(this.mode)){this.tear();d.tear=false}
    else if(d.edge){this.bend=clamp(this.bend+dx*.028,-1,1)}
    if(!d.tear){d.x=e.clientX;d.y=e.clientY}
  }
  up(){this.drag=null}
  tear(){this.torn=true;this.wrapper.sheet.material.uniforms.trim.value=.122;this.draw();
    const g=new T.PlaneGeometry(.92,.18);const c=document.createElement('canvas');c.width=384;c.height=76;const x=c.getContext('2d');x.fillStyle='#fffdf7';x.fillRect(0,0,384,76);x.fillStyle='#3d392f';x.font='italic 24px Georgia';x.textAlign='center';x.fillText('Always Blossom',192,46);
    const m=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),side:T.DoubleSide,transparent:true});const strip=new T.Mesh(g,m);strip.position.set(0,-.50,.12);this.root.add(strip);gsap.to(strip.position,{y:-1.45,x:.15,duration:.9});gsap.to(strip.rotation,{z:.4,x:1,duration:.9});gsap.to(m,{opacity:0,duration:.9,onComplete:()=>{strip.removeFromParent();m.map.dispose();m.dispose();g.dispose()}});this.cb.sound('paper')
  }
  reset(){this.job++;this.worker?.terminate();this.worker=null;this.prepared=false;this.wrapper.sheet.material.uniforms.printRow.value=-1;this.frameKnot(0);this.hidePreview();this.mode='choose';this.active=-1;this.seen.clear();this.torn=false;this.wrapper.sheet.material.uniforms.trim.value=0;this.wrapper.sheet.material.uniforms.scanAt.value=-2;this.angle=this.pitch=0;this.root.rotation.set(0,0,0);this.wrapper.setEnvelope(null);this.wrapper.group.position.z=0;this.flowerGroup.position.z=0;this.wrapper.group.visible=true;this.wrapper.update(0,0,0);this.clearFlowers();this.draw()}
  clearFlowers(){this.flowerGroup.clear();for(const s of this.icons.filter(Boolean))s.material.dispose();for(const m of this.models)m.pivot.children[0].geometry.dispose();this.icons=[];this.models=[];this.root.position.set(0,0,0);this.root.rotation.set(0,0,0);this.root.scale.setScalar(1)}
  start(){
    if(this.order.length!==8)return;
    this.reset();this.mode='scan';this.printTime=-.38;this.rowTime=this.reducedMotion?.32:.57;
    this.wrapper.sheet.material.uniforms.printRow.value=-.5;
    this.prepareOrder();
  }
  prepareOrder(){
    const job=this.job,order=this.order;
    const install=({models,envelope})=>{
      if(job!==this.job)return;
      this.models=models;for(const {pivot} of models)this.flowerGroup.add(pivot);
      this.gatherDepth=envelope.back;this.wrapper.setEnvelope(envelope);
      this.wrapper.group.position.z=envelope.back;this.prepared=true
    };
    const fallback=()=>setTimeout(()=>{if(job===this.job)install(prepareBouquet(order,window.makeFlower))},0);
    try{
      this.workerURL??=URL.createObjectURL(new Blob([window.bouquetWorkerSource],{type:'text/javascript'}));
      const worker=new Worker(this.workerURL);this.worker=worker;
      const finish=()=>{worker.terminate();if(this.worker===worker)this.worker=null};
      worker.onerror=()=>{finish();fallback()};
      worker.onmessage=({data})=>{
        finish();if(job!==this.job)return;if(data.error){fallback();return}
        const models=data.stems.map(s=>{
          const geom=new T.BufferGeometry();
          for(const key of ['position','normal','color'])geom.setAttribute(key,new T.BufferAttribute(s[key],3));
          geom.setIndex(new T.BufferAttribute(s.index,1));geom.boundingSphere=new T.Sphere(V(...s.center),s.radius);
          const flower=new T.Mesh(geom,this.flowerMaterial);flower.rotation.y=s.yaw;
          const pivot=new T.Group();pivot.visible=false;pivot.add(flower);
          return {pivot,size:s.size,pos:V(...s.pos),end:new T.Quaternion().fromArray(s.end)}
        });
        install({models,envelope:data.envelope})
      };
      const assets={};
      for(const {i} of order)assets[i]=window.flowerMeshesEncoded[i];
      worker.postMessage({order,catalog:window.flowerCatalog,assets})
    }catch{this.worker?.terminate();this.worker=null;fallback()}
  }
  print(dt,t){
    this.printTime+=dt;if(this.printTime<0)return;
    const row=Math.min(7,Math.floor(this.printTime/this.rowTime));
    const fraction=clamp((this.printTime-row*this.rowTime)/this.rowTime);
    const u=this.wrapper.sheet.material.uniforms;
    if(!this.seen.has(row)){
      this.active=row;this.seen.add(row);u.printRow.value=row;
      u.scanAt.value=1-rowY(row)+.007;
      const o=this.order[row],map=this.stamps.get(o.i+'/'+o.v);
      const s=new T.Sprite(new T.SpriteMaterial({map,transparent:true,opacity:0,depthTest:false}));s.renderOrder=7;
      s.position.set(stampX,1.01-(rowY(row)-.007)*1.58,.17);s.scale.set(stampSize,stampSize,1);
      this.flowerGroup.add(s);this.icons[row]=s;this.cb.count(row+1);this.cb.sound('read');
    }
    u.printHead.value=this.reducedMotion?1:smooth(fraction/.60);
    this.icons[row].material.opacity=this.reducedMotion?1:smooth((fraction-.16)/.56);
    if(this.prepared&&this.printTime>8*this.rowTime+.95){
      this.mode='gather';this.startTime=t;u.scanAt.value=-2;u.printHead.value=1;u.printRow.value=-1;
      this.cb.phase('gather')
    }
  }
  inspect(o,close=false){this.hidePreview();const stem=window.makeFlower(o.i,o.v);
    this.preview=new T.Group();this.preview.add(stem);this.scene.add(this.preview);
    const b=new T.Box3().setFromObject(stem);this.specimenBounds=b;
    this.frameSpecimen(close);this.root.visible=false;this.angle=.18;this.pitch=0
  }
  frameSpecimen(close){if(!this.preview)return;
    const b=this.specimenBounds,height=b.max.y-b.min.y,stem=this.preview.children[0];
    const focus=close?b.max.y-height*.155:(b.max.y+b.min.y)*.5;
    stem.position.set(-(b.min.x+b.max.x)*.5,-focus,-(b.min.z+b.max.z)*.5);
    this.preview.position.set(0,.225,0);this.preview.scale.setScalar((close?3.65:1.58)/height)
  }
  hidePreview(){if(this.preview){this.preview.removeFromParent();this.preview=null}this.root.visible=true;this.angle=0;this.pitch=0}
  sway(pivot,i,t,landing,cinch,drag=0){
    if(this.reducedMotion)return;
    const pulse=(age,rate)=>age<=0?0:Math.sin(age*rate)*Math.exp(-age*2.2);
    const settle=.028*pulse(landing,6.6+i*.35),tension=.021*pulse(cinch,5.5+i*.32);
    const phase=i*2.399,air=.0029*Math.sin(t*(1.03+i*.032)+phase);
    pivot.rotateX((settle+tension)*Math.cos(phase)+air);
    pivot.rotateZ((settle-tension)*Math.sin(phase)+.65*air+drag*Math.sin(phase+.6))
  }
  loop(now){this.raf=requestAnimationFrame(this.loop);
    const real=now*.001,dt=this.last?Math.min(.08,real-this.last):0;this.last=real;
    if(this.host.clientWidth===0||document.hidden)return;
    this.playTime+=dt;const t=this.playTime;
    if(this.preview){this.preview.rotation.y=this.angle+Math.sin(t*.43)*.10;this.preview.rotation.x=this.pitch}
    else if(this.mode==='gather'){const a=Math.max(0,t-this.startTime),flight=3.05;
      this.models.forEach(({pivot,size,end,pos},i)=>{const raw=clamp((a-i*.235)/1.30),f=smooth(raw);const s=this.icons[i];pivot.visible=raw>0;
        pivot.scale.setScalar(size*f);pivot.position.copy(s.position).lerp(pos,f);pivot.position.x+=.15*Math.sin(f*Math.PI);pivot.position.z+=this.gatherDepth*f+.22*Math.sin(f*Math.PI);pivot.quaternion.copy(end);pivot.rotateY((1-f)*1.32);
        if(raw===1)this.sway(pivot,i,t,a-i*.235-1.30,a-flight-8.04-i*.025);
        s.material.opacity=1-smooth(raw/.53);s.visible=raw<.6});
      const wrapAge=Math.max(0,a-flight);
      const u=clamp(wrapAge/10.35);
      const p=(1-Math.cos(Math.PI*u))*.5+.105*Math.sin(Math.PI*u)**2;
      this.wrapper.update(p,t,0);
      this.frameKnot(smooth((wrapAge-4.30)/1.65)*(1-smooth((wrapAge-10.45)/1.25)));
      const turn=this.reducedMotion?0:smooth((p-.43)/.32);
      this.root.rotation.set(.143*turn,-.108*turn,0);
      this.root.position.set(0,0,-this.gatherDepth).applyQuaternion(this.root.quaternion);
      this.root.position.z+=this.gatherDepth;
      if(wrapAge>=11.70){this.root.position.set(0,0,this.gatherDepth);this.flowerGroup.position.z=-this.gatherDepth;this.wrapper.group.position.z=0;this.pitch=this.root.rotation.x;this.angle=this.root.rotation.y;this.mode='ready';this.cb.phase('ready');this.cb.sound('finish')}
    }else if(this.mode==='choose'||this.mode==='scan'){if(!this.drag)this.bend*=Math.exp(-6.3*dt);this.wrapper.update(0,t,this.bend);if(this.mode==='scan')this.print(dt,t)}
    else if(this.mode==='ready'){const delta=this.angle-this.root.rotation.y;this.root.rotation.y+=delta*.16;this.root.rotation.x+=(this.pitch-this.root.rotation.x)*.16;
      this.models.forEach(({pivot,end},i)=>{pivot.quaternion.copy(end);this.sway(pivot,i,t,20,20,clamp(delta*.033,-.014,.014))})}
    this.renderer.render(this.scene,this.camera)
  }
  save(){this.renderer.render(this.scene,this.camera);const src=this.renderer.domElement,c=document.createElement('canvas');c.width=src.width;c.height=src.height;
    const x=c.getContext('2d');x.fillStyle='#f5f2eb';x.fillRect(0,0,c.width,c.height);x.drawImage(src,0,0);x.fillStyle='#423c30';x.font='italic '+Math.max(16,c.width*.027)+'px Georgia';x.textAlign='center';x.fillText('Always Blossom  ·  '+(this.name||'Floral Atelier'),c.width/2,c.height*.97);
    c.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.download='Always Blossom Bouquet.png';a.href=URL.createObjectURL(b);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)})}
}
