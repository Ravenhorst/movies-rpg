// A damped bend in bind space. Skinning then carries the locks with the head.
export function animatePonytail(hero){
 const locks=(hero?.container.meshes??[]).filter(m=>/ponytail (lock|core)/i.test(m.name)).map(m=>{
  const rest=Float32Array.from(m.getVerticesData('position'));
  const current=rest.slice(),weights=new Float32Array(rest.length/3);
  for(let i=0;i<weights.length;i++){
   weights[i]=Math.min(1,Math.max(0,(1.724-rest[3*i+1])/.196))**1.65;
  }
  m.setVerticesData('position',current,true);
  return {m,rest,current,weights};
 });
 let angle=0,velocity=0,bounce=0,rise=0,phase=0,previous=0;
 return (dt,moved,yaw)=>{
  if(!dt||!locks.length)return;
  const speed=Math.min(1,moved/(dt*4));
  const turn=Math.atan2(Math.sin(yaw-previous),Math.cos(yaw-previous));
  previous=yaw;phase+=moved*3.1;
  const x=speed*.21*Math.sin(phase)+Math.max(-.38,Math.min(.38,turn*2.7/dt*.023));
  const z=speed*(.22+.12*Math.cos(2*phase));
  if(!speed&&!turn&&Math.abs(angle)+Math.abs(velocity)+Math.abs(bounce)+Math.abs(rise)<.0001)return;
  const n=Math.ceil(dt*120),h=dt/n;
  for(let i=0;i<n;i++){
   velocity+=((x-angle)*195-14*velocity)*h;
   rise+=((z-bounce)*245-17*rise)*h;
   angle+=velocity*h;bounce+=rise*h;
  }
  const dx=.196*Math.sin(angle),dz=-.196*Math.sin(bounce);
  const dy=.196*(1-Math.cos(angle)*Math.cos(bounce));
  for(const {m,rest,current,weights} of locks){
   for(let i=0;i<weights.length;i++){
    const j=i*3,w=weights[i];
    current[j]=rest[j]+dx*w;current[j+1]=rest[j+1]+dy*w;current[j+2]=rest[j+2]+dz*w;
   }
   m.updateVerticesData('position',current);
  }
 };
}
