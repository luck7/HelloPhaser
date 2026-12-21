import {Matrix4,Vector3} from 'three';

const sectorCount=12,stepAngle=2*Math.PI/sectorCount;
// The ray at angle a points along (sin(a), -cos(a)). Its positive tangent
// points into the sector immediately after it in increasing-angle order.
const boundary=Array.from({length:sectorCount},(_,j)=>{
  const x=Math.cos(j*stepAngle),z=Math.sin(j*stepAngle);
  return {x,z,absX:Math.abs(x),absZ:Math.abs(z)}
});

// Clip faces to horizontal slabs before measuring. Long leaves can approach
// the tie at their base without forcing the twine to clear their distant tip.
export function bouquetEnvelope(models){
  const floor=-.68,step=.04;
  const tiers=Array.from({length:54},(_,i)=>({
    y:floor+i*step,cx:0,cz:0,rx:.018,rz:.018,sectors:Array(sectorCount).fill(.018)
  }));
  const transform=new Matrix4(),point=new Vector3(),scale=new Vector3(),up=new Vector3();
  const bands=[
    {y:-.13,lo:-.16,hi:-.10},{y:-.10,lo:-.13,hi:-.07},{y:-.07,lo:-.10,hi:-.04},{y:-.04,lo:-.07,hi:-.023},
    {y:0,lo:-.023,hi:.023},
    {y:.04,lo:.023,hi:.07},{y:.07,lo:.04,hi:.10},{y:.10,lo:.07,hi:.13},{y:.13,lo:.10,hi:.16}
  ].map(b=>({...b,points:[]}));
  let back=.24;
  for(const {pivot,size,end,pos} of models){
    const stem=pivot.children[0];stem.updateMatrix();
    transform.compose(pos,end,scale.setScalar(size)).multiply(stem.matrix);
    const attr=stem.geometry.attributes.position,faces=stem.geometry.index.array;
    const xs=new Float32Array(attr.count),ys=new Float32Array(attr.count),zs=new Float32Array(attr.count);
    const allowances=new Float32Array(attr.count);
    // During lift the flower may spin around its own axis. Bound that sweep as
    // well as the final cast, keeping even an angled leaf in front of the page.
    const upZ=up.set(0,1,0).applyQuaternion(end).z;
    const horizontalZ=Math.sqrt(Math.max(0,1-upZ*upZ));
    for(let j=0;j<attr.count;j++){
      point.fromBufferAttribute(attr,j);
      const swayAllowance=point.length()*size*.068;
      const reach=(Math.hypot(point.x,point.z)*horizontalZ-point.y*upZ)*size-pos.z;
      back=Math.max(back,reach+swayAllowance+.22);
      point.applyMatrix4(transform);
      xs[j]=point.x;ys[j]=point.y;zs[j]=point.z;
      allowances[j]=swayAllowance
    }
    // Reuse one bounding box for the vertices of each clipped polygon. A
    // linear coordinate (and a convex norm) takes its maximum at a vertex.
    let xmin,xmax,zmin,zmax,radialSq;
    function include(x,z){
      xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);
      zmin=Math.min(zmin,z);zmax=Math.max(zmax,z);
      radialSq=Math.max(radialSq,x*x+z*z)
    }
    function cutAt(a,b,y){
      if((ys[a]>y)===(ys[b]>y))return;
      const f=(y-ys[a])/(ys[b]-ys[a]);
      include(xs[a]+f*(xs[b]-xs[a]),zs[a]+f*(zs[b]-zs[a]))
    }
    function clippedReach(a,b,c,low,high,firstY,lastY,pad){
      xmin=zmin=Infinity;xmax=zmax=-Infinity;radialSq=0;
      if(low<=ys[a]&&ys[a]<=high)include(xs[a],zs[a]);
      if(low<=ys[b]&&ys[b]<=high)include(xs[b],zs[b]);
      if(low<=ys[c]&&ys[c]<=high)include(xs[c],zs[c]);
      if(low>firstY){cutAt(a,b,low);cutAt(b,c,low);cutAt(c,a,low)}
      if(high<lastY){cutAt(a,b,high);cutAt(b,c,high);cutAt(c,a,high)}
      if(xmin===Infinity)return null;
      const cx=(xmin+xmax)*.5,cz=(zmin+zmax)*.5,hx=(xmax-xmin)*.5,hz=(zmax-zmin)*.5;
      // The projected triangle, thickened by the sway radius, can reach a
      // sector only if it intersects both inward half planes. The rectangle's
      // exact support along each boundary normal is a conservative proxy.
      let positive=0,negative=0;
      for(let s=0;s<sectorCount;s++){
        const w=boundary[s],along=cx*w.x+cz*w.z;
        const slack=hx*w.absX+hz*w.absZ+pad+1e-7;
        if(along>=-slack)positive|=1<<s;
        if(along<=slack)negative|=1<<s
      }
      const mask=positive&((negative>>>1)|((negative&1)<<(sectorCount-1)));
      return {mask,r:Math.sqrt(radialSq)+pad+1e-7}
    }
    function cutPoints(indices,low,high){
      const out=[];
      for(let k=0;k<3;k++){
        const a=indices[k],b=indices[(k+1)%3];
        if(ys[a]>=low&&ys[a]<=high)out.push([xs[a],ys[a],zs[a]]);
        for(const y of [low,high]){
          if((ys[a]>y)===(ys[b]>y))continue;
          const f=(y-ys[a])/(ys[b]-ys[a]);
          out.push([xs[a]+f*(xs[b]-xs[a]),y,zs[a]+f*(zs[b]-zs[a])])
        }
      }
      return out
    }
    for(let j=0;j<faces.length;j+=3){
      const a=faces[j],b=faces[j+1],c=faces[j+2];
      const pad=Math.max(allowances[a],allowances[b],allowances[c]);
      const firstY=Math.min(ys[a],ys[b],ys[c]),lastY=Math.max(ys[a],ys[b],ys[c]);
      const lowY=firstY-pad,highY=lastY+pad;
      if(lowY<.16&&highY>-.16){
        const face=[a,b,c];
        for(const band of bands){
          if(lowY>band.hi||highY<band.lo)continue;
          let localPad=0;
          for(const [x,y,z] of cutPoints(face,band.lo-pad,band.hi+pad))localPad=Math.max(localPad,.068*Math.hypot(x-pos.x,y-pos.y,z-pos.z));
          for(const [x,,z] of cutPoints(face,band.lo-localPad,band.hi+localPad))band.points.push({x,z,pad:localPad})
        }
      }
      const lo=Math.max(0,Math.floor((lowY-floor)/step));
      const hi=Math.min(tiers.length-2,Math.floor((highY-floor)/step));
      let full=null;
      for(let h=lo;h<=hi;h++){
        const low=tiers[h].y-pad,high=tiers[h+1].y+pad;
        let contact;
        if(low<=firstY&&high>=lastY){
          if(!full)full=clippedReach(a,b,c,low,high,firstY,lastY,pad);
          contact=full
        }else contact=clippedReach(a,b,c,low,high,firstY,lastY,pad);
        if(!contact)continue;
        const lower=tiers[h],upper=tiers[h+1],r=contact.r;
        lower.rx=Math.max(lower.rx,r);upper.rx=Math.max(upper.rx,r);
        // Both endpoints cover the entire slab so vertical interpolation
        // also conservatively clears every triangle passing between them.
        for(let bits=contact.mask;bits;bits&=bits-1){
          const s=31-Math.clz32(bits&-bits);
          lower.sectors[s]=Math.max(lower.sectors[s],r);
          upper.sectors[s]=Math.max(upper.sectors[s],r)
        }
      }
    }
  }
  for(const tier of tiers){tier.rz=tier.rx;back=Math.max(back,tier.rx+.16)}
  const sections=bands.map(b=>({y:b.y,...fitBinding(b.points)})).filter(s=>s.rx);
  const center=sections.find(s=>s.y===0);
  return {tiers,back,binding:center?{...center,sections:sections.filter(s=>s!==center)}:null}
}

// Fit a close oval directly to the clip through all eight stems. Clearance at
// the tie depends on sway at the knot, not on how far the flower heads travel.
function fitBinding(points){
  if(!points.length)return null;
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
  for(const {x,z,pad} of points){
    x0=Math.min(x0,x-pad);x1=Math.max(x1,x+pad);z0=Math.min(z0,z-pad);z1=Math.max(z1,z+pad)
  }
  const cx=(x0+x1)*.5,cz=(z0+z1)*.5,aspect=(x1-x0)/Math.max(.001,z1-z0);
  let best=Infinity,binding=null;
  for(let k=-6;k<=6;k++){
    const ax=Math.sqrt(aspect*Math.exp(k*.06)),az=1/ax;
    let r=.005;
    for(const {x,z,pad} of points)r=Math.max(r,Math.hypot((x-cx)/ax,(z-cz)/az)+pad/Math.min(ax,az));
    if(r<best){best=r;binding={cx,cz,rx:r*ax,rz:r*az}}
  }
  return binding
}
