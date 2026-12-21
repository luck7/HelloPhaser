import React,{useEffect,useRef} from 'react';
import floralAtlas from './cover-sprays.js';

// Each spray is photographed from a model used in the bouquet. Positions on wide
// screens are rooted at the actual lips of the florist's pails and paper cone.
const stems=[
  {frame:1,x:.098,y:.576,mx:-.10,my:1.035,h:.34,lean:.08},
  {frame:4,x:.093,y:.574,mx:.025,my:1.008,h:.27,lean:-.28},
  {frame:0,x:.217,y:.653,mx:.034,my:1.025,h:.35,lean:-.40},
  {frame:2,x:.234,y:.659,mx:.115,my:1.040,h:.27,lean:.36},
  {frame:5,x:.243,y:.658,mx:.018,my:1.018,h:.37,lean:.19},
  {frame:3,x:.841,y:.645,mx:1.015,my:1.055,h:.36,lean:-.18},
  {frame:6,x:.815,y:.614,mx:.936,my:1.026,h:.264,lean:-.44},
  {frame:7,x:.856,y:.663,mx:.992,my:1.010,h:.36,lean:.26}
];
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=limit(x,0,1);return x*x*(3-2*x)};
const distance=(x,y)=>Math.sqrt(x*x+y*y);

export function ShopWindow(){
  const canvasRef=useRef(null);
  useEffect(()=>{
    const canvas=canvasRef.current,host=canvas.closest('.cover'),ctx=canvas.getContext('2d');
    if(!ctx||!host)return;
    const previousTouchAction=host.style.touchAction;
    host.style.touchAction='pinch-zoom';
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const sprigs=stems.map((stem,i)=>({...stem,r:0,vel:0,life:i*.13,load:0}));
    let w=0,h=0,dpr=1,ready=false,alive=true,frame=0,last=0,start=0,active=false,lastMove=0;
    let pointerX=.5,pointerY=.5,oldX=null,oldY=null,dx=0,dy=0;
    const atlas=new Image();
    function draw(){
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,w,h);
      ctx.imageSmoothingEnabled=true;
      // Fifteen horizontal affine strips reproduce a continuous arch along a
      // branch. d(x)/d(height) is zero at the root; the tip turns independently.
      for(const b of sprigs){
        const n=15,H=b.size,W=H*224/480;
        const sx=(b.frame%4)*224,sy=Math.floor(b.frame/4)*480;
        const open=1-b.load;
        const lift=1-.12*open;
        const shear=(q)=>b.lean*q+b.r*q*q*(.83+.17*q);
        for(let i=0;i<n;i++){
          const q0=i/n,q1=(i+1)/n,qt=(q1+q0)/2;
          const x0=b.ax+H*shear(q0),x1=b.ax+H*shear(q1);
          const y0=b.ay-H*q0*lift,y1=b.ay-H*q1*lift;
          const skewX=(x1-x0)/(q1-q0)/H;
          const drop=(b.r*b.r*.25)*qt;
          const widthScale=(1-.26*open*qt);
          const yskew=limit((b.lean*.14+1.27*b.r)*qt,-.38,.38);
          const xmid=x0+(x1-x0)*.5,ymid=(y0+y1)*.5+H*drop*qt;
          ctx.setTransform(dpr*widthScale,dpr*yskew,dpr*-skewX,dpr*(lift-drop*2),dpr*xmid,dpr*ymid);
          const strip=480/n,lh=H/n;
          ctx.drawImage(atlas,sx,sy+480-(i+1)*strip,224,strip,-W*.5,-lh*.5,W,lh+.42/dpr);
        }
      }
    }
    function tick(t){
      frame=0;if(!alive||!ready||document.hidden)return;
      if(!start)start=t;
      const dt=limit((t-(last||t))/1000,.001,.036);last=t;
      const age=(t-start)/1000,rest=motion.matches;
      let changing=false;
      // Pointer impulses fade rapidly; each tip has its own inertia.
      dx*=Math.exp(-dt*4.8);dy*=Math.exp(-dt*4.8);
      const proximity=active?Math.exp(-Math.max(0,t-lastMove-1200)/720):0;
      for(const [i,b] of sprigs.entries()){
        const headX=(b.ax+b.lean*b.size)/w,headY=(b.ay-b.size*.85)/h;
        const range=distance((pointerX-headX)*1.05,(pointerY-headY)*.51);
        const gain=.37+.63*Math.exp(-3.2*range*range);
        const drag=dx*gain*1.63+dy*(headX<.5?-.35:.35)*gain;
        const local=limit((pointerX-headX)*2.8,-1,1)*gain*.125;
        const opening=.046*Math.sin((age-b.life)*3.8)*Math.exp(-Math.max(0,age-b.life)*1.9);
        const goal=rest?0:limit(proximity*local+drag+(age>b.life?opening:0),-.36,.36);
        const force=(goal-b.r)*(36+i%3*8)-b.vel*(8.4+i%3*.48);
        b.vel+=force*dt;b.r+=b.vel*dt;
        if(rest){b.vel=0;b.r=0;}
        b.load=rest?1:smooth((age-b.life*.42)/1.6);
        if(Math.abs(goal-b.r)>.0004||Math.abs(b.vel)>.0008||b.load<1)changing=true;
      }
      draw();
      if(!rest&&(changing||age<3.5||Math.abs(dx)+Math.abs(dy)>.0004||active&&t-lastMove<4600))wake();
    }
    function wake(){if(!frame&&alive&&ready&&!document.hidden)frame=requestAnimationFrame(tick);}
    function resize(){
      const bounds=canvas.getBoundingClientRect();w=bounds.width;h=bounds.height;
      if(!w||!h)return;
      dpr=Math.min(window.devicePixelRatio||1,1.5,Math.sqrt(2200000/(w*h)));
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      const narrow=w/h<1.12;
      const scale=Math.max(w/1672,h/941);
      const photoW=1672*scale,photoH=941*scale;
      const backgroundAlign=w<=760?.43:.5;
      for(const b of sprigs){
        const ax=b.x*photoW-(photoW-w)*backgroundAlign,ay=b.y*photoH-(photoH-h)/2;
        b.ax=narrow?b.mx*w:ax;b.ay=narrow?b.my*h:ay;
        b.size=narrow?Math.min(h*.46,w*.97)*(b.h/.36):photoH*b.h;
      }
      wake();
    }
    function interact(e){
      if(motion.matches)return;
      const box=host.getBoundingClientRect(),x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height;
      const now=performance.now(),dt=limit((now-lastMove)/1000,.009,.080);
      if(oldX!==null&&now-lastMove<220){
        dx=limit(dx*.58+(x-oldX)/dt*.085,-.32,.32);
        dy=limit(dy*.58+(y-oldY)/dt*.085,-.27,.27);
      }
      pointerX=x;pointerY=y;oldX=x;oldY=y;lastMove=now;active=true;wake();
    }
    function leave(){active=false;oldX=null;oldY=null;wake();}
    function changed(){last=0;wake();}
    const endTouch=e=>{if(e.pointerType!=='mouse')leave();};
    const observer=new ResizeObserver(resize);observer.observe(canvas);
    host.addEventListener('pointerdown',interact,{passive:true});
    host.addEventListener('pointermove',interact,{passive:true});
    host.addEventListener('pointerleave',leave);
    host.addEventListener('pointercancel',leave);
    host.addEventListener('pointerup',endTouch);
    motion.addEventListener?.('change',changed);
    document.addEventListener('visibilitychange',changed);
    atlas.onload=()=>{if(!alive)return;ready=true;resize();};atlas.src=floralAtlas;
    return()=>{alive=false;cancelAnimationFrame(frame);observer.disconnect();atlas.onload=null;
      host.style.touchAction=previousTouchAction;
      host.removeEventListener('pointerdown',interact);host.removeEventListener('pointermove',interact);
      host.removeEventListener('pointerleave',leave);host.removeEventListener('pointercancel',leave);
      host.removeEventListener('pointerup',endTouch);motion.removeEventListener?.('change',changed);
      document.removeEventListener('visibilitychange',changed);};
  },[]);
  return <div aria-hidden="true" className="cover-photo" style={{inset:0,transform:'none',animation:'none',transition:'none'}}><canvas ref={canvasRef} style={{width:'100%',height:'100%',display:'block',pointerEvents:'none'}}/></div>;
}
