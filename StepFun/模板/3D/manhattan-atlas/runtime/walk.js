(() => {
'use strict';
const $=id=>document.getElementById(id);
const worlds=new Map(),scenes=[];
const preview=$('district'),opener=$('enter-district'),dialog=$('walk'),view=$('walk-view');
let renderer,selected=0,lang=0,names=[],openerBefore=null,cam=null,keys=new Set(),stick={x:0,y:0},look=null,padTouch=null;
let frameId=0,was=0,previewTime=0,lastPreview=-999,lastMain=0,visible=false,dirty=true,hover=null,walkDirty=false,initialView=null,exitTimer=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const text=(en,zh)=>lang?zh:en;
function world(i){if(!worlds.has(i))worlds.set(i,AtlasWorld.build(i));return worlds.get(i)}
function painter(){return renderer||=AtlasRenderer.create()}
let sceneTime=0,lastWalkPaint=-999,portal=null,leaving=false,arrival=1,vx=0,vz=0,spin=0;
function finishExit(){if(exitTimer){clearTimeout(exitTimer);exitTimer=0}const old=portal;portal=null;if(old){old.onfinish=null;old.cancel()}leaving=false;if(dialog.open)dialog.close()}
function aperture(trigger){
 if(reduced.matches||!dialog.animate)return null;
 const r=trigger.getBoundingClientRect(),v=dialog.getBoundingClientRect(),keep=(n,m)=>Math.max(0,Math.min(n,m));
 if(r.width<=0||r.height<=0||v.width<=0||v.height<=0)return null;
 const inset=[keep(r.top-v.top,v.height),keep(v.left+v.width-r.left-r.width,v.width),keep(v.top+v.height-r.top-r.height,v.height),keep(r.left-v.left,v.width)];
 return dialog.animate([{clipPath:'inset('+inset.map(x=>x+'px').join(' ')+' round 4px)'},{clipPath:'inset(0px 0px 0px 0px round 0px)'}],{duration:520,easing:'cubic-bezier(.23,.75,.21,1)',fill:'both'})
}
function close(){if(!dialog.open||leaving)return;if(reduced.matches||!portal){finishExit();return}leaving=true;clearControls();portal.onfinish=finishExit;portal.reverse();if(portal.currentTime===0)finishExit();else exitTimer=setTimeout(finishExit,560)}
dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
reduced.addEventListener?.('change',()=>{if(leaving){finishExit();return}if(portal){portal.cancel();portal=null}arrival=1;dirty=walkDirty=true;request()});
function entrance(i,t=0){let b=world(i),s=b.start;return {...s,sceneTime,x:s.x+Math.sin(t*.18)*.42,yaw:s.yaw+Math.sin(t*.18)*.024,y:AtlasWorld.eye(b,s.z)}}
function updateLabels(){
 opener.setAttribute('aria-label',text('Enter ','走进')+names[selected]);$('enter-label').textContent=text('Walk inside','走进去');
 $('walk-name').textContent=names[selected];$('walk-exit').textContent=text('Back to atlas','返回图志');$('walk-reset').textContent=text('Return to entrance','回到入口');
 $('walk-help').textContent=matchMedia('(pointer:coarse)').matches?text('Left pad to walk · Drag the view to look','左侧摇杆行走 · 拖动画面环顾'):text('WASD or arrows to walk · Drag to look · Q / E to turn','WASD 或方向键行走 · 拖动环顾 · Q / E 转向');
 dialog.setAttribute('aria-label',text('Walk through ','漫游')+names[selected]);view.setAttribute('aria-label',text('First-person street view, ','第一人称街景，')+names[selected]);$('walk-pad').setAttribute('aria-label',text('Movement joystick','移动摇杆'))}
function thumbnails(){return [...document.querySelectorAll('.mini-scene')]}
function configure(index,language,labels){selected=index;lang=language;names=labels;updateLabels();dirty=true;lastMain=0;previewTime=0;request()}
function observeThumb(canvas,index){canvas.dataset.index=String(index);canvas.parentElement.addEventListener('pointerenter',()=>{hover=index;request()});canvas.parentElement.addEventListener('pointerleave',()=>{hover=null;dirty=true;request()})}
function drawPreviews(now){const active=hover===null?selected:hover;
 if(dirty){for(const c of thumbnails()){const i=Number(c.dataset.index);painter().paint(c,world(i),entrance(i))}dirty=false}
 const time=reduced.matches?0:previewTime;
 painter().paint(preview,world(selected),entrance(selected,time));if(hover!==null){const c=thumbnails().find(n=>Number(n.dataset.index)===active);if(c)painter().paint(c,world(active),entrance(active,time))}lastPreview=now}
function open(i,trigger){if(dialog.open)return;openerBefore=trigger;
 const from=i===selected||i===hover?previewTime:0;if(i!==selected)window.AtlasSelect(i);
 cam=entrance(i,reduced.matches?0:from);initialView={...cam};updateLabels();dialog.showModal();document.body.style.overflow='hidden';view.focus({preventScroll:true});arrival=reduced.matches?1:0;cam.arrival=arrival;painter().paint(view,world(i),cam);portal=aperture(trigger);was=0;walkDirty=true;request()}
function clearControls(){vx=vz=spin=0;keys.clear();stick={x:0,y:0};padTouch=null;look=null;$('pad-knob').style.transform='translate(0,0)'}

dialog.addEventListener('close',()=>{if(portal){portal.onfinish=null;portal.cancel();portal=null}leaving=false;clearControls();document.body.style.overflow='';if(openerBefore?.isConnected)openerBefore.focus({preventScroll:true});dirty=true;was=0;request()});
$('walk-exit').onclick=close;opener.onclick=()=>open(selected,opener);
$('walk-reset').onclick=()=>{cam={...initialView};clearControls();walkDirty=true;view.focus({preventScroll:true});request()};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function move(dt){const b=world(selected),axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
 let z=axis('KeyW','KeyS')+axis('ArrowUp','ArrowDown')-stick.y,x=axis('KeyD','KeyA')+axis('ArrowRight','ArrowLeft')+stick.x;
 const yaw=axis('KeyE','KeyQ'),n=Math.max(1,Math.hypot(x,z));x/=n;z/=n;
 const ease=(a,b)=>{const v=a+(b-a)*(reduced.matches?1:1-Math.exp(-dt*(b===0?19:13)));return Math.abs(v)<.002?0:v};
 vx=ease(vx,x);vz=ease(vz,z);spin=ease(spin,yaw);cam.yaw+=spin*dt*1.38;x=vx;z=vz;
 if(!x&&!z)return !!spin;
 const distance=dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?6.8:3.7);
 const dx=(Math.cos(cam.yaw)*x+Math.sin(cam.yaw)*z)*distance,dz=(Math.sin(cam.yaw)*x-Math.cos(cam.yaw)*z)*distance;
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.13));
 for(let j=0;j<steps;j++){const nx=cam.x+dx/steps;if(AtlasWorld.canWalk(b,nx,cam.z))cam.x=nx;const nz=cam.z+dz/steps;if(AtlasWorld.canWalk(b,cam.x,nz))cam.z=nz}
 cam.y=AtlasWorld.eye(b,cam.z);return true}
const codes=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
window.addEventListener('keydown',e=>{if(!dialog.open||!codes.has(e.code)||e.ctrlKey||e.metaKey||e.altKey)return;e.preventDefault();keys.add(e.code);request()});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clearControls);
view.addEventListener('pointerdown',e=>{if(look||e.button!==0)return;look={id:e.pointerId,x:e.clientX,y:e.clientY};view.setPointerCapture(e.pointerId);view.classList.add('looking')});
view.addEventListener('pointermove',e=>{if(!look||look.id!==e.pointerId||!dialog.open)return;cam.yaw+=(e.clientX-look.x)*.0045;cam.pitch=clamp(cam.pitch-(e.clientY-look.y)*.0045,-1.19,1.35);look.x=e.clientX;look.y=e.clientY;walkDirty=true;request()});
function endLook(e){if(look?.id===e.pointerId)look=null;view.classList.remove('looking')}
view.addEventListener('lostpointercapture',endLook);view.addEventListener('pointercancel',endLook);
const pad=$('walk-pad');function positionPad(e){const b=pad.getBoundingClientRect(),radius=b.width*.34,dx=(e.clientX-b.left-b.width/2)/radius,dy=(e.clientY-b.top-b.height/2)/radius,n=Math.max(1,Math.hypot(dx,dy));stick={x:dx/n,y:dy/n};$('pad-knob').style.transform='translate('+stick.x*radius+'px,'+stick.y*radius+'px)';request()}
pad.addEventListener('pointerdown',e=>{if(padTouch!==null)return;padTouch=e.pointerId;pad.setPointerCapture(e.pointerId);positionPad(e)});pad.addEventListener('pointermove',e=>{if(padTouch===e.pointerId)positionPad(e)});
function resetPad(){padTouch=null;stick={x:0,y:0};$('pad-knob').style.transform='translate(0,0)'}pad.addEventListener('lostpointercapture',resetPad);pad.addEventListener('pointercancel',resetPad);
function tick(now){frameId=0;if(document.hidden)return;const dt=was?Math.min((now-was)/1000,.05):0;was=now;if(!reduced.matches)sceneTime+=dt;
 if(dialog.open){if(leaving){was=0;return}arrival=Math.min(1,arrival+dt/.92);cam.arrival=arrival;const moved=move(dt);if(moved||walkDirty||(!reduced.matches&&now-lastWalkPaint>(renderer?.hardware?32:135))){cam.sceneTime=sceneTime;painter().paint(view,world(selected),cam);walkDirty=false;lastWalkPaint=now}if(!reduced.matches||moved||keys.size||stick.x||stick.y)request();else was=0;return}
 if(!visible){was=0;return}previewTime+=dt;
 if(dirty||now-lastPreview>(renderer?.hardware?65:230)){drawPreviews(now)}
 if(!reduced.matches)request()}
function request(){if(!frameId&&!document.hidden)frameId=requestAnimationFrame(tick)}
new IntersectionObserver(es=>{visible=es[0].isIntersecting;dirty=true;request()},{rootMargin:'100px'}).observe($('atlas'));
new ResizeObserver(()=>{dirty=true;walkDirty=true;request()}).observe(preview);
new ResizeObserver(()=>{walkDirty=true;request()}).observe(view);
document.addEventListener('visibilitychange',()=>{clearControls();was=0;if(!document.hidden){dirty=true;walkDirty=true;request()}});
window.AtlasWalk={configure,observeThumb,open};
})();
