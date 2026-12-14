// Locomotion and abilities run independently: an attack never clears or pauses a route.
export const angleDelta = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const ATTACK_DURATION = .57;
export function createPlayerMotion({position, pickGround, findRoute, blocked}) {
  let moveHeld=false, attackHeld=false, route=[], lastGoal=null, replan=0;
  let yaw=0, attackYaw=0, attackTime=-1;
  function plan(goal) {
    if(!goal) return;
    lastGoal=goal;
    route=findRoute(position,goal);
  }
  function beginAttack() {
    const aim=pickGround();
    attackYaw=yaw;
    if(aim) {
      const dx=aim.x-position.x, dz=aim.z-position.z;
      if(Math.hypot(dx,dz)>.07) attackYaw=Math.atan2(dx,dz);
    }
    attackTime=0;
  }
  function onButtons(buttons,pressed) {
    moveHeld=Boolean(buttons&1);
    attackHeld=Boolean(buttons&2);
    if((pressed&1)) plan(pickGround());
    if((pressed&2)&&attackTime<0) beginAttack();
  }
  function reset() {moveHeld=false;attackHeld=false;route=[];lastGoal=null;}
  function update(dt) {
    replan-=dt;
    if(attackTime>=0) {
      attackTime+=dt;
      if(attackTime>=ATTACK_DURATION) attackTime=-1;
    }
    if(attackTime<0&&attackHeld) beginAttack();
    if(moveHeld&&replan<=0) {
      const goal=pickGround();
      if(goal&&(!lastGoal||Math.hypot(goal.x-lastGoal.x,goal.z-lastGoal.z)>.22)) plan(goal);
      replan=.10;
    }
    let moved=0, budget=3.35*dt;
    while(route.length&&budget>0) {
      const q=route[0], dx=q.x-position.x, dz=q.z-position.z, d=Math.hypot(dx,dz);
      if(d<.015) {route.shift();continue;}
      const step=Math.min(d,budget), nx=position.x+dx/d*step, nz=position.z+dz/d*step;
      if(blocked(nx,nz)) {route=[];lastGoal=null;break;}
      position.x=nx;position.z=nz;budget-=step;moved+=step;
      yaw+=angleDelta(yaw,Math.atan2(dx,dz))*Math.min(1,dt*16);
      if(step>=d-.0001) route.shift();
    }
    // While walking, the lower body follows locomotion and the upper body aims independently.
    if(moved<=.0001&&attackTime>=0) yaw+=angleDelta(yaw,attackYaw)*Math.min(1,dt*16);
    return {moved,yaw,attackTime,attackOffset:angleDelta(yaw,attackYaw)};
  }
  return {onButtons,reset,update};
}
