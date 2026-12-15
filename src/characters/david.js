import {loadApprovedHero,heroConfig} from './hero-model.js';
import {roomLightLimit,torchLayers,contactShade} from '../room.js';

export const goal=10;

// Each barred doorway is centered on its wall. Prefer a visible, direct walk.
export function entrance(player,alpha,clear){
 const doors=[{x:0,z:6.36},{x:6.36,z:0},{x:0,z:-6.36},{x:-6.36,z:0}];
 const cost=p=>{
  const distance=Math.hypot(p.x-player.x,p.z-player.z);
  const nearWall=p.x*Math.cos(alpha)+p.z*Math.sin(alpha);
  return Math.abs(distance-5)+Math.max(0,nearWall)*.55+(distance<3?20:0);
 };
 return doors.filter(p=>clear(p,player)).sort((a,b)=>cost(a)-cost(b))[0];
}

export async function prepareDavid(B,scene,shadows,onProgress){
 const root=new B.TransformNode('David',scene);
 root.setEnabled(false);
 const model=await loadApprovedHero(B,scene,root,shadows,{
  onProgress,base:new URL('assets/characters/npc02/',document.baseURI),
  filename:'npc02.glb',config:heroConfig()
 });
 if(!model || model.animation.mode!=='procedural')throw new Error('Nepodařilo se načíst Davida a jeho kostru.');
 for(const m of model.container.materials)m.maxSimultaneousLights=roomLightLimit;
 contactShade(B,scene,[root]);
 const meshes=root.getChildMeshes();
 let approaching=false,settle=0;
 return {
  root,distance:0,
  enter(player,alpha,clear){
   const p=entrance(player,alpha,clear);
   root.position.set(p.x,0,p.z);
   root.setEnabled(true);
   approaching=true;
  },
  update(player,dt,snapTime=-1){
   if(!root.isEnabled())return false;
   const p=root.position,dx=player.x-p.x,dz=player.z-p.z,d=Math.hypot(dx,dz);
   const moved=approaching?Math.min(dt*1.24,Math.max(0,d-1.22)):0;
   this.distance=moved;
   if(moved>0){p.x+=moved*dx/d;p.z+=moved*dz/d;}
   const yaw=Math.atan2(dx,dz);
   if(approaching)root.rotation.y=yaw;
   else root.rotation.y+=Math.atan2(Math.sin(yaw-root.rotation.y),Math.cos(yaw-root.rotation.y))*(1-Math.exp(-dt*5));
   const layer=torchLayers(p.x,p.z);
   for(const mesh of meshes)if(mesh.layerMask!==layer)mesh.layerMask=layer;
   model.animation.update({patrol:true,snapTime,moving:moved>0,moved,dt});
   if(approaching&&d<=1.221){
    settle+=dt;
    if(settle>.38){approaching=false;return true;}
   }
   return false;
  }
 };
}
