import * as T from 'three';
import {bouquetEnvelope} from './clearance';
import {alignCut,inclineTip} from './stem-pose';
const V=(x,y,z)=>new T.Vector3(x,y,z);
export function prepareBouquet(selection,makeFlower){
    const models=[];
    const spots=[[-.10,.92,.06],[.08,1.045,-.12],[.245,.80,.115],[-.31,.78,-.02],[.085,.64,.20],[-.15,.65,.15],[.205,1.08,-.13],[-.35,.99,-.08]];
    const order=selection.map((o,k)=>({o,k}));const tall=[6,7,8,11,12,15,20,21,23],wide=[0,2,5,14,18,19,22];
    order.sort((a,b)=>(tall.includes(a.o.i)?2:wide.includes(a.o.i)?0:1)-(tall.includes(b.o.i)?2:wide.includes(b.o.i)?0:1));
    const slots=[0,2,5,4,3,1,6,7];
    const azimuth=[16,-38,43,-71,-14,-32,103,-93],inclination=[-9,-15,8,14,-12,17,-6,11];
    for(let j=0;j<8;j++){const {o,k}=order[j],slot=slots[j];const obj=makeFlower(o.i,o.v),target=V(...spots[slot]);
      inclineTip(obj,T.MathUtils.degToRad(inclination[slot]));
      const box=new T.Box3().setFromObject(obj);const src=V((box.min.x+box.max.x)/2,box.max.y,(box.min.z+box.max.z)/2);
      const pivot=new T.Group();obj.rotation.y=T.MathUtils.degToRad(azimuth[slot]);pivot.add(obj);src.applyAxisAngle(V(0,1,0),obj.rotation.y);
      pivot.quaternion.setFromUnitVectors(src.clone().normalize(),target.clone().normalize());const size=target.length()/Math.max(.001,src.length());const end=pivot.quaternion.clone();
      const tieOffset=.0074*Math.sqrt(k+.25),tieAngle=2.39996*k;
      const pos=alignCut(obj,end,size,V(tieOffset*Math.cos(tieAngle),0,tieOffset*Math.sin(tieAngle)));
      models[k]={pivot,size,end,pos};pivot.visible=false
    }
    return {models,envelope:bouquetEnvelope(models)}
}
