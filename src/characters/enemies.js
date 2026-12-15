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

export async function createWalkers(B,scene,shadows){
 const first=new B.TransformNode('NPC 01 patrol 1',scene);
 const npc=await loadApprovedHero(B,scene,first,shadows,{
  base:new URL('assets/characters/npc01/',document.baseURI),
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
  const step=createPatrol(id);
  let layer=0;
  function update(enemy,player,dt){
   if(!enemy.alive)return;
   const {moved,yaw}=step(enemy,player,dt);
   root.position.set(enemy.x,0,enemy.z);root.rotation.y=yaw;
   const next=torchLayers(enemy.x,enemy.z);
   if(next!==layer){for(const mesh of meshes)mesh.layerMask=next;layer=next;}
   animation?.update({patrol:true,moving:moved>0,moved,dt});
  }
  update({...point(routes[id],routes[id].start),alive:true},{x:0,z:0},0);
  return {root,update};
 });
}

