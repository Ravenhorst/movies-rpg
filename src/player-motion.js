// Locomotion and abilities are independent. Click = destination; hold = live tracking.
export const angleDelta = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const ATTACK_DURATION = .57;
const SPEED=3.35, ARRIVAL=.025, REPLAN=.075, GOAL_CHANGE=.10, MAX_STEP=.065;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const copy=p=>({x:p.x,z:p.z});
export function createPlayerMotion({position, pickGround, findRoute, blocked, clear}) {
  let moveHeld=false, attackHeld=false, route=[], lastGoal=null, replan=0, direct=false;
  let yaw=0, attackYaw=0, attackTime=-1;
  // Use exact continuous goal on unobstructed ground, avoiding A* latency and grid snapping.
  const canGo=(a,b)=>clear?clear(a,b):false;
  function plan(goal) {
    if(!goal) return;
    lastGoal=copy(goal);
    direct=canGo(position,goal);
    route=direct?[copy(goal)]:findRoute(position,goal);
    replan=REPLAN;
  }
  function track(goal,force=false){
    if(!goal){route=[];lastGoal=null;direct=false;return;}
    if(distance(position,goal)<=ARRIVAL){route=[];lastGoal=copy(goal);direct=false;return;}
    if(canGo(position,goal)){
      lastGoal=copy(goal);route=[copy(goal)];direct=true;return;
    }
    if(force||direct||!lastGoal||replan<=0&&distance(goal,lastGoal)>GOAL_CHANGE)plan(goal);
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
    const wasMoving=moveHeld;
    moveHeld=Boolean(buttons&1);
    attackHeld=Boolean(buttons&2);
    if(pressed&1)track(pickGround(),true);
    // Capture the final valid pointer position before resuming click-to-move.
    if(wasMoving&&!moveHeld){const goal=pickGround();if(goal)track(goal,true);}
    if((pressed&2)&&attackTime<0)beginAttack();
  }
  function reset(){moveHeld=false;attackHeld=false;route=[];lastGoal=null;direct=false;replan=0;}
  function update(dt,allowAttack=true) {
    replan-=dt;
    if(attackTime>=0){attackTime+=dt;if(attackTime>=ATTACK_DURATION)attackTime=-1;}
    if(attackTime<0&&attackHeld&&allowAttack)beginAttack();
    if(moveHeld)track(pickGround());
    let moved=0,budget=SPEED*dt,heading=null;
    while(route.length&&budget>1e-8){
      const q=route[0], dx=q.x-position.x,dz=q.z-position.z,d=Math.hypot(dx,dz);
      if(d<ARRIVAL){route.shift();continue;}
      // Small collision steps prevent tunnelling even during a slow render frame.
      const step=Math.min(d,budget,MAX_STEP),nx=position.x+dx/d*step,nz=position.z+dz/d*step;
      if(blocked(nx,nz)){route=[];lastGoal=null;direct=false;break;}
      position.x=nx;position.z=nz;budget-=step;moved+=step;heading=Math.atan2(dx,dz);
      if(step>=d-1e-8)route.shift();
    }
    if(heading!==null)yaw+=angleDelta(yaw,heading)*(1-Math.exp(-dt*22));
    else if(attackTime>=0)yaw+=angleDelta(yaw,attackYaw)*(1-Math.exp(-dt*22));
    return {moved,yaw,attackTime,attackOffset:angleDelta(yaw,attackYaw)};
  }
  return {onButtons,reset,update};
}
