// Small, renderer-independent combat sandbox. Coordinates are on the XZ plane.
export const FIREBALL_SPEED = 11;
export const FIREBALL_LIFETIME = 2.5;
export const ENEMY_RADIUS = .34;
export const RESPAWN_DELAY = 3;
export function hotbarSlot(event) {
  if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return null;
  const code = /^(?:Digit|Numpad)([1-9])$/.exec(event.code || '');
  if (code) return Number(code[1]);
  // Fallback for environments without a physical key code (CZ QWERTZ and QWERTY).
  const key = String(event.key || '').toLowerCase();
  if (/^[1-9]$/.test(key)) return Number(key);
  const index = '+ěščřžýáí'.indexOf(key);
  return key.length === 1 && index >= 0 ? index + 1 : null;
}
export function fireballDirection(origin, aim, yaw) {
  const dx = (aim?.x ?? origin.x) - origin.x, dz = (aim?.z ?? origin.z) - origin.z;
  const d = Math.hypot(dx,dz);
  return d > .07 ? {x:dx/d,z:dz/d} : {x:Math.sin(yaw),z:Math.cos(yaw)};
}
export function segmentCircleTime(a,b,c,r) {
  const dx=b.x-a.x,dz=b.z-a.z, ox=a.x-c.x,oz=a.z-c.z;
  const A=dx*dx+dz*dz, C=ox*ox+oz*oz-r*r;
  if(C<=0)return 0;
  if(A<1e-12)return null;
  const B=2*(ox*dx+oz*dz), disc=B*B-4*A*C;
  if(disc<0)return null;
  const t=(-B-Math.sqrt(disc))/(2*A);
  return t>=0&&t<=1?t:null;
}
export function segmentBoxTime(a,b,box,pad=0) {
  let lo=0,hi=1;
  for(const [axis,size] of [['x','w'],['z','d']]) {
    const min=box[axis]-box[size]/2-pad,max=box[axis]+box[size]/2+pad;
    const d=b[axis]-a[axis];
    if(Math.abs(d)<1e-9) {if(a[axis]<min||a[axis]>max)return null;continue;}
    let t1=(min-a[axis])/d,t2=(max-a[axis])/d;
    if(t1>t2)[t1,t2]=[t2,t1];
    lo=Math.max(lo,t1);hi=Math.min(hi,t2);
    if(lo>hi)return null;
  }
  return lo;
}
export function swordHits(origin,yaw,enemy,colliders=[]) {
  if(!enemy.alive)return false;
  const dx=enemy.x-origin.x,dz=enemy.z-origin.z,d=Math.hypot(dx,dz);
  if(d>1.5+ENEMY_RADIUS)return false;
  const angle=Math.atan2(dx,dz)-yaw;
  const tolerance=1.05+Math.asin(Math.min(1,ENEMY_RADIUS/Math.max(d,ENEMY_RADIUS)));
  if(d>ENEMY_RADIUS&&Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))>tolerance)return false;
  return !colliders.some(c=>segmentBoxTime(origin,enemy,c)!==null);
}
export function firstProjectileHit(a,b,enemies,colliders) {
  let hit=null;
  for(const c of colliders){const t=segmentBoxTime(a,b,c,.13);if(t!==null&&(!hit||t<hit.t))hit={t,enemy:null};}
  for(const enemy of enemies){if(!enemy.alive)continue;const t=segmentCircleTime(a,b,enemy,ENEMY_RADIUS+.15);if(t!==null&&(!hit||t<hit.t))hit={t,enemy};}
  return hit;
}
export function createCombat({spawnPoints,spawnLimit=Infinity,guest=()=>null,onGuestHit=()=>{},colliders=[],onEnemyChange=()=>{},onProjectileChange=()=>{}}) {
  const enemies=spawnPoints.map((p,id)=>({id,x:p.x,z:p.z,alive:true,respawn:0}));
  let spawned=enemies.length,defeated=0;
  const projectiles=[];
  function defeat(enemy){if(!enemy.alive)return;enemy.alive=false;defeated++;enemy.respawn=RESPAWN_DELAY;onEnemyChange(enemy);}
  function slash(origin,yaw){
    const target=guest();
    if(target&&swordHits(origin,yaw,target,colliders))onGuestHit();
    for(const e of enemies)if(swordHits(origin,yaw,e,colliders))defeat(e);}
  function cast(origin,aim,yaw){
    const dir=fireballDirection(origin,aim,yaw);
    const p={x:origin.x,z:origin.z,dx:dir.x,dz:dir.z,age:0};
    projectiles.push(p);onProjectileChange(p,'spawn');return p;
  }
  function update(dt,player){
    for(const enemy of enemies){if(spawned>=spawnLimit)break;if(enemy.alive)continue;enemy.respawn-=dt;if(enemy.respawn<=0&&Math.hypot(enemy.x-player.x,enemy.z-player.z)>.85){spawned++;enemy.alive=true;onEnemyChange(enemy);}}
    for(let i=projectiles.length-1;i>=0;i--){const p=projectiles[i], step=Math.max(0,Math.min(dt,FIREBALL_LIFETIME-p.age));
      const next={x:p.x+p.dx*FIREBALL_SPEED*step,z:p.z+p.dz*FIREBALL_SPEED*step};
      const target=guest();
      const hit=firstProjectileHit(p,next,target?[...enemies,target]:enemies,colliders);
      if(hit){p.x+=(next.x-p.x)*hit.t;p.z+=(next.z-p.z)*hit.t;if(target&&hit.enemy===target)onGuestHit();else if(hit.enemy)defeat(hit.enemy);}
      else{p.x=next.x;p.z=next.z;}
      p.age+=step;
      if(hit||p.age>=FIREBALL_LIFETIME-1e-8){projectiles.splice(i,1);onProjectileChange(p,'remove',hit);}
      else onProjectileChange(p,'move');
    }
  }
  return {get defeated(){return defeated;},enemies,projectiles,slash,cast,update};
}
