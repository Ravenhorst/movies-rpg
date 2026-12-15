import {loadApprovedHero,heroConfig} from './hero-model.js';
import {proceduralRigController} from './hero-rig-animation.js';
import {roomLightLimit,torchLayers} from '../room.js';

// Separate loops in the two side aisles and the far end of the hall.
// Advance by distance, keeping the pace even around the shorter bends.
const routes=[
 {cx:-3.95,cz:-1.05,rx:1.26,rz:3.55,start:.69,speed:.86},
 {cx:0,cz:4.19,rx:4.45,rz:1.06,start:2.1,speed:.76},
 {cx:3.95,cz:-1.05,rx:1.32,rz:3.51,start:3.67,speed:.94}
];
function point(r,a){
 return {x:r.cx+r.rx*Math.cos(a),z:r.cz+r.rz*Math.sin(a)};
}
export const patrolStarts=()=>routes.map(r=>point(r,r.start));
export function createPatrol(id){
 const r=routes[id];
 let angle=r.start;
 const tangent=a=>Math.hypot(r.rx*Math.sin(a),r.rz*Math.cos(a));
 return (enemy,player,dt)=>{
  const distance=enemy.alive?r.speed*Math.min(.15,Math.max(0,dt)):0;
  const next=angle+distance/tangent(angle+distance/(2*tangent(angle)));
  const p=point(r,next);
  const gap=Math.hypot(p.x-player.x,p.z-player.z);
  let moved=0;
  if(distance>0&&(gap>=.82||gap>Math.hypot(enemy.x-player.x,enemy.z-player.z))){
   moved=Math.hypot(p.x-enemy.x,p.z-enemy.z);
   angle=next%(2*Math.PI);
   enemy.x=p.x;enemy.z=p.z;
  }
  return {moved,yaw:Math.atan2(-r.rx*Math.sin(angle),r.rz*Math.cos(angle))};
 };
}

export async function createWalkers(B,scene,shadows,onProgress){
 const first=new B.TransformNode('NPC 01 patrol 1',scene);
 const npc=await loadApprovedHero(B,scene,first,shadows,{
  onProgress,base:new URL('assets/characters/npc01/',document.baseURI),
  filename:'npc01.glb',config:heroConfig(),copyCount:routes.length-1
 });
 if(!npc){first.dispose();return [];}
 for(const material of npc.container.materials)material.maxSimultaneousLights=roomLightLimit;

 return [null,...npc.copies].map((copy,id)=>{
  const root=copy?new B.TransformNode('NPC 01 patrol '+(id+1),scene):first;
  let animation=npc.animation;
  if(copy){
   const fit=new B.TransformNode('NPC 01 fit '+id,scene);fit.parent=root;
   fit.position.copyFrom(npc.fit.position);fit.scaling.copyFrom(npc.fit.scaling);
   fit.rotation.y=npc.pivot.rotation.y;
   for(const node of copy.rootNodes)node.parent=fit;
   animation=proceduralRigController(copy,{fitScale:fit.scaling.x});
  }
  const meshes=root.getChildMeshes().filter(mesh=>mesh.getTotalVertices());
  if(copy)for(const mesh of meshes){
   mesh.isPickable=false;
   mesh.receiveShadows=true;
   shadows.addShadowCaster(mesh,false);
  }
  // Keep the emission on the actual eyes so the eyelids and cap occlude it.
  for(const mesh of meshes){
   const mat=mesh.material;
   if(!/(blue iris|pupil)$/.test(mat?.name))continue;
   mat.albedoColor=new B.Color3(.18,0,0);
   mat.emissiveColor=new B.Color3(1.65,0,0);
  }
  // Keep the distant eye highlights attached to the animated skull.
  const iris=meshes.find(m=>m.material?.name.endsWith('blue iris'));
  const eyes=[];
  if(iris){
   const head=iris.skeleton.bones.find(b=>b.name==='head').getTransformNode();
   const red=new B.StandardMaterial('Ruby iris',scene);
   red.disableLighting=true;
   red.emissiveColor=new B.Color3(10,0,0);
   head.computeWorldMatrix(true);
   for(const side of [-1,1]){
    const dot=B.MeshBuilder.CreateSphere('Iris highlight',{diameter:1,segments:6},scene);
    dot.material=red;dot.isPickable=false;
    dot.parent=iris;dot.position.set(.03*side,1.664,.144);
    dot.computeWorldMatrix(true);dot.setParent(head);
    eyes.push({dot,base:dot.scaling.clone()});
   }
  }
  const step=createPatrol(id);
  let layer=0;
  function update(enemy,player,dt){
   if(!enemy.alive)return 0;
   const {moved,yaw}=step(enemy,player,dt);
   root.position.set(enemy.x,0,enemy.z);root.rotation.y=yaw;
   const next=torchLayers(enemy.x,enemy.z);
   if(next!==layer){for(const mesh of meshes)mesh.layerMask=next;layer=next;}
   const cam=scene.activeCamera;
   const far=Math.min(1,Math.max(0,(B.Vector3.Distance(cam.position,root.position)-3)/12));
   const elevation=Math.atan2(cam.position.y-1.6,Math.hypot(cam.position.x-enemy.x,cam.position.z-enemy.z));
   const toward=Math.atan2(cam.position.x-enemy.x,cam.position.z-enemy.z);
   const facing=Math.min(1,Math.max(0,Math.cos(yaw-toward)*1.6));
   const lift=Math.max(0,Math.min(.85,elevation+.045))*Math.min(1,far*1.6)*facing;
   animation?.update({patrol:true,moving:moved>0,moved,dt,lift});
   for(const {dot,base} of eyes){
    dot.setEnabled(far>.05);
    dot.scaling.set(base.x*.046*far,base.y*.036*far,base.z*.024*far);
   }
   return moved;
  }
  update({...point(routes[id],routes[id].start),alive:true},{x:0,z:0},0);
  return {root,update};
 });
}

