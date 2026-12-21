import {createFlowerFactory} from './flowers';
import {prepareBouquet} from './prepare';

self.onmessage=event=>{
  try{
    const {order,catalog,assets}=event.data;
    const {models,envelope}=prepareBouquet(order,createFlowerFactory(catalog,assets));
    const transfer=[];
    const stems=models.map(({pivot,size,end,pos})=>{
      const mesh=pivot.children[0],g=mesh.geometry;
      const position=g.attributes.position.array,normal=g.attributes.normal.array;
      const color=g.attributes.color.array,index=g.index.array;
      transfer.push(position.buffer,normal.buffer,color.buffer,index.buffer);
      return {position,normal,color,index,size,end:end.toArray(),pos:pos.toArray(),yaw:mesh.rotation.y,
        center:g.boundingSphere.center.toArray(),radius:g.boundingSphere.radius}
    });
    self.postMessage({stems,envelope},transfer)
  }catch(e){self.postMessage({error:String(e)})}
};
