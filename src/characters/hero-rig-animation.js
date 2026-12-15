// Original in-place motion for the reported MPFB game skeleton. glTF rig space:
// +Y up, +Z forward, +X character left. Babylon's glTF root conversion stays intact.
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(...a), unit=a=>mul(a,1/(len(a)||1)), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>add(mul(a,1-t),mul(b,t));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const I=[0,0,0,1], Y=[0,1,0], X=[1,0,0];
export const qmul=(a,b)=>{const u=a.slice(0,3),v=b.slice(0,3);return [...add(add(mul(v,a[3]),mul(u,b[3])),cross(u,v)),a[3]*b[3]-dot(u,v)];};
const inv=q=>[-q[0],-q[1],-q[2],q[3]];
export const rotate=(q,v)=>{const u=q.slice(0,3),t=mul(cross(u,v),2);return add(v,add(mul(t,q[3]),cross(u,t)));};
const axis=(a,t)=>[...mul(unit(a),Math.sin(t/2)),Math.cos(t/2)];
const fromTo=(a,b)=>{a=unit(a);b=unit(b);const d=clamp(dot(a,b),-1,1);if(d<-.999999)return axis(cross(a,Math.abs(a[0])<.9?X:Y),Math.PI);return unit([...cross(a,b),1+d]);};
const names=['Root','pelvis','spine_01','spine_02','spine_03','neck_01','head',...['l','r'].flatMap(s=>['clavicle','upperarm','lowerarm','hand','thigh','calf','foot','ball'].map(n=>n+'_'+s))];
// These phalanges are optional so the 23-joint fallback stays usable.
const thumb=[['thumb_01',.17],['thumb_02',.39],['thumb_03',.46]];
const fingers=['index','middle','ring','pinky'].flatMap(f=>[1,2,3].map(i=>[f+'_0'+i,[0,.38,.64,.34][i]]));
export const requiredRigNames=Object.freeze(names);
// An analytic two-link solve. The pole is a direction in rig space, not a local Euler axis.
export function solveLimb(origin,target,pole,a,b){
 const delta=sub(target,origin),direction=len(delta)>1e-8?unit(delta):[0,-1,0];
 const d=clamp(len(delta),Math.abs(a-b)+.0001,a+b-.0001);
 let bend=sub(pole,mul(direction,dot(pole,direction)));
 if(len(bend)<1e-6)bend=cross(direction,Math.abs(direction[0])<.8?X:Y);
 const along=(a*a-b*b+d*d)/(2*d),height=Math.sqrt(Math.max(0,a*a-along*along));
 return {joint:add(origin,add(mul(direction,along),mul(unit(bend),height))),end:add(origin,mul(direction,d))};
}
// Rest transforms are taken from the actual linked glTF nodes, never hard-coded rotations.
export function createPoseRig(records){
 const rest=new Map(),local=new Map(records.map(r=>[r.name,r]));
 if(names.some(n=>!local.has(n)))throw Error('Missing MPFB animation joints');
 function world(name){if(rest.has(name))return rest.get(name);const r=local.get(name);if(!r)throw Error('Missing parent '+name);const p=r.parent?world(r.parent):{p:[0,0,0],q:I};const w={p:add(p.p,rotate(p.q,r.t)),q:unit(qmul(p.q,r.q))};rest.set(name,w);return w;}
 for(const n of names)world(n);
 const hip=rest.get('pelvis').p,head=rest.get('head').p,foot=rest.get('foot_l').p,ball=rest.get('ball_l').p;
 if(head[1]-hip[1]<.3||hip[1]-foot[1]<.4||ball[2]-foot[2]<.04)throw Error('Unsupported rig axes or scale');
 const length=(a,b)=>len(sub(rest.get(a).p,rest.get(b).p));
 return {rest,local,length};
}
// Distances per full left-to-left cycle, in unscaled skeleton metres.
const cycleLength=run=>1.32+.98*run;
// Phase, ankle offset, height, toe-down pitch, then derivatives per cycle.
// The foot travels backwards at ground speed through contact, folds behind
// the hip, then starts retracting before the next landing.
const toeRadius=.205,ankleHeight=.083,releaseAngle=1.08;
const toeHeight=a=>toeRadius*Math.sin(a)-ankleHeight*(1-Math.cos(a));
const releaseSpeed=4*(toeRadius*Math.cos(releaseAngle)-ankleHeight*Math.sin(releaseAngle));
const running=[
 [0,.245,0,0,-2.30,0,0],
 [.195,-.2035,0,0,-2.30,0,0],
 [.34,-.537,toeHeight(releaseAngle),releaseAngle,-2.30,releaseSpeed,4],
 [.445,-.553,.326,1.31,0,1.1,0],
 [.555,-.49,.373,1.20,1.65,0,-2],
 [.75,.015,.231,.46,3.55,-1.02,-4.8],
 [.90,.36,.065,-.14,0,-.96,0],
 [1,.245,0,0,-2.30,0,0]
];
function runCurve(phase,k){
 const i=running.findIndex(row=>row[0]>phase);
 const a=running[i-1],b=running[i],dt=b[0]-a[0],t=(phase-a[0])/dt;
 return a[k]+(b[k]-a[k])*smooth(t)+dt*t*(1-t)*((1-t)*a[k+3]-t*b[k+3]);
}
export function sampleGait(phase,movingWeight,stepLength=cycleLength(1),run=1){
 phase=((phase%1)+1)%1;
 const t=clamp((phase-.56)/.44,0,1);
 const walkZ=.28-phase+smooth(t);
 // Rotate about the front edge of the sole during push-off. Dimensions
 // measured from the MPFB ankle to the contact point of this sneaker.
 const angle=runCurve(phase,3);
 const roll=phase<=.34;
 const toeZ=.216*(1-Math.cos(angle))+ankleHeight*Math.sin(angle);
 const toeY=toeHeight(angle);
 const release=1-smooth((phase-.34)/.105);
 const jogZ=runCurve(phase,1)+release*toeZ;
 const jogY=roll?toeY:runCurve(phase,2);
 const blend=(walk,jog)=>movingWeight*(walk+(jog-walk)*run);
 return {
  z:stepLength*blend(walkZ,jogZ/cycleLength(1)),
  lift:blend(.105*Math.sin(Math.PI*t)**2,jogY),
  pitch:blend(.14*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t),angle)
 };
}
// The prop and the hand share a fixed local frame on the MPFB rig.
export const propGrip={t:[-.015,.099,.018],q:qmul(axis(Y,-3.93),axis([0,0,1],1.24))};
function propRotation(yaw,elevation,roll){
 return qmul(axis(Y,yaw),qmul(axis(X,Math.PI/2-elevation),axis(Y,roll)));
}
// Attack/cast use independently blended upper-body targets; the same gait is
// evaluated regardless of ability state. Timing matches the existing combat logic.
export function actionWeights(attackTime,castTime){
 const attack=attackTime>=0&&attackTime<.57? (attackTime<.15?smooth(attackTime/.15):attackTime<.34?1:1-smooth((attackTime-.34)/.23)):0;
 const slash=attackTime<.15?0:smooth((attackTime-.15)/.19);
 const cast=castTime>=0&&castTime<.4?Math.sin(Math.PI*castTime/.4):0;
 return {attack,slash,cast};
}
export function poseFrame(rig,{phase=0,weight=0,time=0,attackTime=-1,castTime=-1,attackOffset=0,castOffset=0,run=1,drawWeight=0,lift=0,snapTime=-1,patrol=false,equipped=false}={}){
 const {rest,local,length}=rig,posed=new Map(),output={};
 function parent(n){const p=local.get(n).parent;return p?posed.get(p):{p:[0,0,0],q:I};}
 function set(n,q=local.get(n).q,t=local.get(n).t){const p=parent(n),w={p:add(p.p,rotate(p.q,t)),q:unit(qmul(p.q,q))};posed.set(n,w);output[n]={q:unit(q),t:[...t]};return w;}
 function worldRotation(n,q){return set(n,qmul(inv(parent(n).q),q));}
 function restDelta(n,q){return worldRotation(n,qmul(q,rest.get(n).q));}
 function aim(n,child,desired){const p=parent(n),base=qmul(p.q,local.get(n).q),dir=rotate(base,local.get(child).t);return worldRotation(n,qmul(fromTo(dir,desired),base));}
 function origin(n){const p=parent(n);return add(p.p,rotate(p.q,local.get(n).t));}
 const {attack,slash,cast}=actionWeights(attackTime,castTime),wave=Math.cos((phase+.025)*Math.PI*2),breath=Math.sin(time*2.5),w=clamp(weight,0,1);
 set('Root');
 run=clamp(run,0,1);
 const stepLength=cycleLength(run);
 const support=Math.cos((phase-.16)*Math.PI*2);
 const compression=.5+.5*Math.cos((phase-.16)*Math.PI*4);
 const pelvisShift=[.025*support*w,-(.045-.003*run+(.012+.056*run)*compression)*w+.003*breath*(1-w),0];
 set('pelvis',qmul(inv(parent('pelvis').q),qmul(axis(Y,-.095*wave*w),rest.get('pelvis').q)),add(local.get('pelvis').t,rotate(inv(parent('pelvis').q),pelvisShift)));
 const attackYaw=clamp(-attackOffset,-1.0,1.0),castYaw=clamp(-castOffset,-1.0,1.0);
 const turn=smooth((attackTime-.115)/.205);
 const torsoYaw=(attackYaw*.68-.46+.98*turn)*attack+
   (castYaw*cast+.23*wave*w)*(1-attack);
 const lean=(.055+.135*run)*w+.035*breath*(1-w);
 for(const [n,f] of [['spine_01',.24],['spine_02',.30],['spine_03',.46]]){
  const p=parent(n),base=qmul(p.q,local.get(n).q);worldRotation(n,qmul(axis(Y,torsoYaw*f),qmul(axis(X,lean*f),base)));
 }
 for(const n of ['neck_01','head']){const p=parent(n),base=qmul(p.q,local.get(n).q);worldRotation(n,qmul(axis(Y,-torsoYaw*.18),qmul(axis(X,-lean*.27-lift*.5),base)));}
 for(const [s,sign,offset] of [['l',1,0],['r',-1,.5]]){
  const thigh='thigh_'+s,calf='calf_'+s,foot='foot_'+s,ball='ball_'+s;
  const gait=sampleGait(phase+offset,w,stepLength,run),target=add(rest.get(foot).p,[-sign*(.09+.046*run)*w,gait.lift,gait.z]);
  const ik=solveLimb(origin(thigh),target,[sign*.065,0,1],length(thigh,calf),length(calf,foot));
  aim(thigh,calf,sub(ik.joint,origin(thigh)));aim(calf,foot,sub(ik.end,origin(calf)));
  restDelta(foot,axis(X,gait.pitch));set(ball);
  const clav='clavicle_'+s,upper='upperarm_'+s,lower='lowerarm_'+s,hand='hand_'+s;
  set(clav);
  const shoulder=origin(upper);
  // Opposite shoulder leads. Keep elbows bent through the whole run.
  const swing=sign*Math.cos((phase-.035)*2*Math.PI);
  const humerus=-.08-.30*run-(.35+.44*run)*swing;
  const forearm=humerus+.48+1.02*run-.025*swing;
  const reach=(angle,out,size)=>mul(unit([sign*out,-Math.cos(angle),Math.sin(angle)]),size);
  const upperDir=reach(humerus,patrol ? .27 : .19,length(upper,lower));
  const lowerDir=reach(forearm,patrol ? .105+.035*swing : -.09-.14*run+.20*swing,length(lower,hand));
  const idle=[sign*.085,-.485,.055];
  let handTarget=add(shoulder,mix(idle,add(upperDir,lowerDir),w));
  let pole=mix([sign*.65,0,-1],unit(upperDir),w);
  if(s==='r'){
   if(equipped){
    handTarget=add(shoulder,[-.14,-.43+.12*w,.17+w*(.035-.135*swing)]);
    pole=[-.5,-.4,-1];
    handTarget=mix(handTarget,add(origin('pelvis'),[-.245,.075,.035]),drawWeight);
    pole=mix(pole,[-.85,.05,-1],drawWeight);
   }
   // The wrist traces a curved screen silhouette rather than a straight chord.
   const arc=-1.24+2.18*slash;
   const path=[.445*Math.sin(arc),.115-.34*slash+.065*Math.sin(Math.PI*slash),.47*Math.cos(arc)];
   handTarget=mix(handTarget,add(shoulder,rotate(axis(Y,attackYaw),path)),attack);
   pole=mix(pole,[-.65,-1,-.28],attack);
  }else if(attack){
   handTarget=mix(handTarget,add(shoulder,[.135,-.30,.26-.36*turn]),attack);
   pole=mix(pole,[.6,-.7,-1],attack);
  }
  if(s==='l'&&castTime>=0){
   const wind=smooth(castTime/.18),release=smooth((castTime-.18)/.16);
   const follow=smooth((castTime-.34)/.3);
   const target=mix([.19,.25,-.16],[.09,.08,.56],release);
   target[1]+=.14*Math.sin(Math.PI*release)-.34*follow;
   handTarget=mix(handTarget,add(shoulder,rotate(axis(Y,castYaw),target)),wind*(1-follow));
   pole=mix(pole,[1,-.35,-.3],wind*(1-follow));
  }
  // Raise the right wrist, pinch, then flick the middle finger into the palm.
  const raised=s==='r'?smooth(snapTime/.65)*(1-smooth((snapTime-1.18)/.68)):0;
  const flick=smooth((snapTime-.83)/.075);
  if(raised){
   handTarget=mix(handTarget,add(shoulder,[-.19-.08*flick,.135-.045*flick,.205]),raised);
   pole=mix(pole,[-.6,-1,.18],raised);
  }
  const arm=solveLimb(shoulder,handTarget,pole,length(upper,lower),length(lower,hand));
  aim(upper,lower,sub(arm.joint,shoulder));
  aim(lower,hand,sub(arm.end,origin(lower)));
  const holding=equipped&&s==='r';
  if(holding){
   // Share the resting twist along the forearm. Keep the palm aligned
   // with its parent during locomotion, including the extremes of the stride.
   const twist=axis(Y,.93*(1-attack));
   set(lower,qmul(output[lower].q,twist));
   const restHand=local.get(hand).q;
   const relaxed=unit([0,restHand[1],0,restHand[3]]);
   if(drawWeight>0){
    const target=propRotation(-.22,-1.14,0);
    const stow=qmul(inv(posed.get(lower).q),qmul(target,inv(propGrip.q)));
    set(hand,unit(mix(relaxed,dot(relaxed,stow)<0?mul(stow,-1):stow,drawWeight)));
   }else if(!attack)set(hand,relaxed);
   else{
    const trail=smooth((attackTime-.157)/.205);
    const target=propRotation(attackYaw-1.42+2.7*trail,.84-1.33*trail,-.27-.42*trail);
    const action=qmul(inv(posed.get(lower).q),qmul(target,inv(propGrip.q)));
    set(hand,unit(mix(relaxed,dot(relaxed,action)<0?mul(action,-1):action,attack)));
   }
  }else if(raised)set(hand,qmul(local.get(hand).q,axis(Y,raised*(.42-.62*flick))));
  else set(hand);
  for(const [bone,angle] of thumb){
   const n=bone+'_'+s;
   if(!local.has(n))continue;
   const base=local.get(n).q;
   const opposition=bone==='thumb_01'?qmul(base,axis([0,0,1],-.12)):base;
   set(n,holding?qmul(opposition,axis(X,angle)):raised?qmul(base,axis(X,raised*angle*(1.55-flick))):base);
  }
  const curl=s==='l'&&castTime>=0? .7*(1-smooth((castTime-.25)/.07)):w*run*(s==='l'?1-cast:1-attack);
  for(const [bone,angle] of fingers){
   const n=bone+'_'+s;
   if(!local.has(n))continue;
   const joint=Number(bone.at(-1));
   const pinch=bone.startsWith('middle') ? .78+.85*flick : bone.startsWith('index') ? .36 : 1.55;
   const flex=raised?angle*raised*pinch:holding?[0,.84,.98,.46][joint]:angle*curl;
   const base=local.get(n).q;
   const aligned=holding&&joint===1?qmul(base,axis(Y,.22)):base;
   set(n,qmul(aligned,axis(X,flex)));
  }
 }
 return output;
}
const arr=v=>[v.x,v.y,v.z],quat=q=>[q.x,q.y,q.z,q.w];
// Babylon glTF skin bones have linked TransformNodes. Animating those nodes is
// essential: changing Bone.rotation directly would be overwritten by skin sync.
export function proceduralRigController(container,config={}){
 const bones=container.skeletons?.flatMap(s=>s.bones??[])??[],nodes=new Map();
 for(const name of names){const bone=bones.find(b=>b.name===name);const node=bone?.getTransformNode?.();if(!node?.rotationQuaternion||!node.position)return null;nodes.set(name,node);}
 for(const s of ['l','r']){
  for(const group of [fingers,thumb]){
   const chain=group.map(([n])=>bones.find(b=>b.name===n+'_'+s)?.getTransformNode?.());
   if(chain.every(n=>n?.rotationQuaternion&&n.position))chain.forEach((n,i)=>nodes.set(group[i][0]+'_'+s,n));
  }
 }
 const byNode=new Map([...nodes].map(([n,node])=>[node,n]));
 let rig;
 try{rig=createPoseRig([...nodes].map(([name,node])=>({name,parent:name==='Root'?null:byNode.get(node.parent)??'unmapped',t:arr(node.position),q:quat(node.rotationQuaternion)})));}catch(error){console.warn('Unsupported procedural rig:',error);return null;}
 for(const group of container.animationGroups??[])group.stop();
 const worldHeight=config.height??1.82;const rigHeight=rig.rest.get('head').p[1]+.20;const scale=config.fitScale??worldHeight/rigHeight;
 let phase=0,weight=0,time=0,run=0;
 return {mode:'procedural',clips:{},update({drawWeight=0,lift=0,snapTime=-1,patrol=false,equipped=false,moving=false,moved=0,dt=0,attackTime=-1,castTime=-1,attackOffset=0,castOffset=0}={}){
  dt=clamp(Number.isFinite(dt)?dt:0,0,.15);time+=dt;
  const speed=dt>0?Math.max(0,moved)/dt:0;
  // Start at the requested cadence. Blend the pose, not a flurry of short steps.
  const effort=clamp((speed-1.6)/1.6,0,1);
  if(moving)run=weight<.03?effort:run+(effort-run)*(1-Math.exp(-dt*9));
  phase=(phase+Math.max(0,moved)/(cycleLength(run)*scale))%1;
  weight+=(Number(moving)-weight)*(1-Math.exp(-dt*12));
  const pose=poseFrame(rig,{phase,weight,time,attackTime,castTime,attackOffset,castOffset,run,drawWeight,lift,snapTime,patrol,equipped});
  for(const [name,{q,t}] of Object.entries(pose)){const node=nodes.get(name);node.rotationQuaternion.set(...q);node.position.set(...t);}
 },stop(){for(const [name,r] of rig.local){const n=nodes.get(name);n.rotationQuaternion.set(...r.q);n.position.set(...r.t);}}};
}
