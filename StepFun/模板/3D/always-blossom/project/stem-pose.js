import {Matrix4,Vector3} from 'three';

// Register the actual cut through the stem with a slot in the hand-tie.
// A curved stem's origin can be several stem-widths away from this section.
export function alignCut(mesh,rotation,size,slot){
  mesh.updateMatrix();
  const matrix=new Matrix4().compose(new Vector3(),rotation,new Vector3(size,size,size)).multiply(mesh.matrix);
  const el=matrix.elements,vertices=mesh.geometry.attributes.position,indices=mesh.geometry.index.array;
  const heights=new Float32Array(vertices.count),xs=[],zs=[];
  for(let j=0;j<heights.length;j++)heights[j]=el[1]*vertices.getX(j)+el[5]*vertices.getY(j)+el[9]*vertices.getZ(j)+el[13];
  const p=new Vector3(),q=new Vector3();
  function cross(a,b){
    const ya=heights[a],yb=heights[b];
    if((ya>0)===(yb>0))return;
    p.fromBufferAttribute(vertices,a);q.fromBufferAttribute(vertices,b);
    p.lerp(q,ya/(ya-yb)).applyMatrix4(matrix);xs.push(p.x);zs.push(p.z)
  }
  for(let j=0;j<indices.length;j+=3){
    const a=indices[j],b=indices[j+1],c=indices[j+2];cross(a,b);cross(b,c);cross(c,a)
  }
  if(xs.length){xs.sort((a,b)=>a-b);zs.sort((a,b)=>a-b);const mid=xs.length>>1;slot.x-=xs[mid];slot.z-=zs[mid]}
  return slot
}

// Bend only the flowering tip. Leaves and buds above the neck follow the
// same smooth curve, while the part being tied keeps its original position.
export function inclineTip(mesh,angle){
  const g=mesh.geometry.clone();mesh.geometry=g;g.computeBoundingBox();
  const top=g.boundingBox.max.y,neck=top*.57,transition=top*.26;
  const p=g.attributes.position,n=g.attributes.normal,normal=new Vector3();
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),z=p.getZ(i),h=y-neck;if(h<=0)continue;
    const f=Math.min(1,h/transition),a=angle*f*f*(3-2*f),c=Math.cos(a),s=Math.sin(a);
    const slope=angle*6*f*(1-f)/transition;
    const dy=c-slope*(h*s+z*c),dz=s+slope*(h*c-z*s),det=dy*c+dz*s;
    const ny=n.getY(i),nz=n.getZ(i);
    normal.set(n.getX(i),(c*ny-dz*nz)/det,(s*ny+dy*nz)/det).normalize();
    p.setXYZ(i,p.getX(i),neck+h*c-z*s,h*s+z*c);
    n.setXYZ(i,normal.x,normal.y,normal.z)
  }
  g.computeBoundingBox();g.computeBoundingSphere()
}
