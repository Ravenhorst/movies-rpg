import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPoseRig,poseFrame,solveLimb,sampleGait,actionWeights,proceduralRigController,requiredRigNames,qmul,rotate} from '../src/characters/hero-rig-animation.js';
// Actual rest transforms supplied by the user, reduced to the animated joints.
const rows=[
 ['Root',null,[0,.0003978,1e-7],[-.7071068,0,0,.7071068]],
 ['pelvis','Root',[0,-.0036354,.9456178],[.5721214,0,0,.820169]],
 ['spine_01','pelvis',[0,.0926588,0],[.2421763,0,0,.9702322]],
 ['spine_02','spine_01',[0,.0719605,0],[-.1302347,0,0,.9914832]],
 ['spine_03','spine_02',[0,.0635779,0],[-.017663,0,0,.999844]],
 ['neck_01','spine_03',[0,.3367342,.0928065],[.2479054,0,0,.9687842]],
 ['head','neck_01',[0,.1047159,0],[-.1903468,0,0,.9817169]],
 ['clavicle_l','spine_03',[.0232794,.2601649,.0941886],[.0042371,.0490312,-.7627894,.6447716]],
 ['upperarm_l','clavicle_l',[0,.1677914,0],[-.0068349,.0227219,-.3339062,.9423076]],
 ['lowerarm_l','upperarm_l',[0,.2581671,0],[.3934837,.0308335,.0255845,.9184582]],
 ['hand_l','lowerarm_l',[0,.2709163,0],[.106277,.3813197,-.0253845,.917963]],
 ['thigh_l','pelvis',[.110186,-.0019554,-.0118493],[-.9646375,-.0798001,.2203394,.1206532]],
 ['calf_l','thigh_l',[0,.4323305,0],[.0531029,.2411236,-.0160673,.9689073]],
 ['foot_l','calf_l',[0,.4410598,0],[-.5366589,-.0299451,.0228321,.8429587]],
 ['ball_l','foot_l',[0,.1436645,0],[-.2517895,-.2588984,.106928,.9263585]],
];
for(const [n,p,t,q] of rows.slice(7))rows.push([n.replace('_l','_r'),p.replace('_l','_r'),[-t[0],t[1],t[2]],[q[0],-q[1],-q[2],q[3]]]);
const records=rows.map(([name,parent,t,q])=>({name,parent,t,q:q.map(x=>x/Math.hypot(...q))}));
const rig=createPoseRig(records),near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`),distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function fk(pose){const result={};for(const r of records){const p=r.parent?result[r.parent]:{q:[0,0,0,1],p:[0,0,0]};const {q,t}=pose[r.name];const off=rotate(p.q,t);result[r.name]={q:qmul(p.q,q),p:p.p.map((x,i)=>x+off[i])};}return result;}
test('reported rig has upright pelvis and toes forward; all 23 animated joints mapped',()=>{assert.equal(requiredRigNames.length,23);near(rig.rest.get('pelvis').p[1],.946,.002);assert.ok(rig.rest.get('ball_l').p[2]>rig.rest.get('foot_l').p[2]);});
test('two link IK preserves bone lengths even for unreachable targets',()=>{for(const t of [[.2,-.7,.1],[0,0,0],[0,-10,0]]){const r=solveLimb([0,0,0],t,[0,0,1],.432,.441);near(Math.hypot(...r.joint),.432);near(distance(r.joint,r.end),.441);}});
test('gait has continuous contact/swing endpoints and alternating foot lift',()=>{near(sampleGait(0,1).z,sampleGait(1,1).z);near(sampleGait(.5,1).z,sampleGait(.5-1e-8,1).z,1e-6);assert.equal(sampleGait(.15,1).lift,0);assert.ok(sampleGait(.75,1).lift>.18);});
test('all poses have normalized finite quaternions and preserve segment lengths',()=>{for(let i=0;i<100;i++){const p=poseFrame(rig,{phase:i/100,weight:1,time:i/20,attackTime:(i%57)/100,castTime:(i%40)/100,attackOffset:.9,castOffset:-.8});const w=fk(p);for(const r of records){const {q,t}=p[r.name];assert.ok([...q,...t].every(Number.isFinite));near(Math.hypot(...q),1);if(r.parent&&r.name!=='pelvis')near(distance(w[r.name].p,w[r.parent].p),Math.hypot(...r.t),.00001);}}});
test('stance foot remains on ground within reach; swing foot rises',()=>{const p=fk(poseFrame(rig,{phase:.15,weight:1}));near(p.foot_l.p[1],rig.rest.get('foot_l').p[1],.01);assert.ok(p.foot_r.p[1]>p.foot_l.p[1]+.15);});
test('attack and cast do not alter leg motion and affect separate hands',()=>{const base=poseFrame(rig,{phase:.2,weight:1}),attack=poseFrame(rig,{phase:.2,weight:1,attackTime:.25}),both=poseFrame(rig,{phase:.2,weight:1,attackTime:.25,castTime:.2});for(const n of requiredRigNames.filter(n=>/^(thigh|calf|foot|ball|pelvis)/.test(n))){assert.deepEqual(base[n],attack[n]);assert.deepEqual(attack[n],both[n]);}assert.ok(distance(fk(base).hand_r.p,fk(attack).hand_r.p)>.1);assert.ok(distance(fk(attack).hand_l.p,fk(both).hand_l.p)>.1);});
test('ability envelopes reset at combat end',()=>{assert.equal(actionWeights(.57,.4).attack,0);assert.equal(actionWeights(.57,.4).cast,0);assert.equal(actionWeights(.2,.2).attack,1);});
test('linked transform node controller animates and resets, incomplete rig safely returns null',()=>{const vector=(values,keys)=>({set(...v){keys.forEach((k,i)=>this[k]=v[i]);},...Object.fromEntries(keys.map((k,i)=>[k,values[i]]))});const nodes={};for(const r of records)nodes[r.name]={parent:nodes[r.parent],rotationQuaternion:vector(r.q,['x','y','z','w']),position:vector(r.t,['x','y','z'])};const bones=records.map(r=>({name:r.name,getTransformNode:()=>nodes[r.name]}));const c=proceduralRigController({skeletons:[{bones}],animationGroups:[]});assert.equal(c.mode,'procedural');const old=nodes.upperarm_l.rotationQuaternion.x;c.update({moving:true,moved:.2,dt:.06,castTime:.2});assert.notEqual(nodes.upperarm_l.rotationQuaternion.x,old);c.stop();near(nodes.upperarm_l.rotationQuaternion.x,old);assert.equal(proceduralRigController({skeletons:[{bones:bones.slice(1)}]}),null);});

test('walking has a shorter contact path and lower recovery than running',()=>{
 const travel=run=>sampleGait(0,1,undefined,run).z-sampleGait(.15,1,undefined,run).z;
 assert.ok(travel(0)<travel(1));
 assert.ok(sampleGait(.75,1,undefined,0).lift<sampleGait(.75,1).lift);
});
test('toe off is continuous, followed by flight and a bent trailing leg',()=>{
 for(const phase of [0,.195,.34,.445,.555,.75,.90]){
  const a=sampleGait(phase-1e-7,1),b=sampleGait(phase+1e-7,1);
  for(const key of ['z','pitch','lift'])near(a[key],b[key],1e-5);
 }
 const flight=fk(poseFrame(rig,{phase:.405,weight:1}));
 for(const side of ['l','r']){
  for(const bone of ['foot','ball']){
   const n=bone+'_'+side;
   assert.ok(flight[n].p[1]>rig.rest.get(n).p[1]+.025);
  }
 }
 assert.ok(sampleGait(.54,1).lift>.30);
});
test('stance cancels forward motion and opposite arm leads at contact',()=>{
 const contact=fk(poseFrame(rig,{phase:0,weight:1}));
 assert.ok(contact.hand_r.p[2]>contact.hand_l.p[2]+.35);
 for(let i=1;i<=18;i++){
  const p=fk(poseFrame(rig,{phase:i/100,weight:1}));
  near(p.foot_l.p[2]+2.30*i/100,contact.foot_l.p[2],.001);
  near(p.foot_l.p[1],rig.rest.get('foot_l').p[1],.001);
 }
});
test('equipped animation returns smoothly and leaves running legs independent',()=>{
 const frame=t=>poseFrame(rig,{phase:.31,weight:1,equipped:true,attackTime:t});
 const base=frame(-1);
 assert.deepEqual(frame(.57),base);
 let last=base;
 for(let i=0;i<=114;i++){
  const pose=frame(i*.005);
  for(const name of requiredRigNames.filter(n=>/^(pelvis|thigh|calf|foot|ball)/.test(n)))assert.deepEqual(pose[name],base[name]);
  for(const name of ['upperarm_r','lowerarm_r','hand_r']){
   const similarity=Math.abs(pose[name].q.reduce((s,x,k)=>s+x*last[name].q[k],0));
   assert.ok(similarity>.97,name+' jumps at '+i);
  }
  last=pose;
 }
});
test('equipped hand follows the animation while the other hand can still cast',()=>{
 const opts={equipped:true,attackTime:.24,weight:1,phase:.42};
 const a=fk(poseFrame(rig,opts)),b=fk(poseFrame(rig,{...opts,castTime:.2}));
 assert.ok(distance(a.hand_l.p,b.hand_l.p)>.1);
 near(distance(a.hand_r.p,b.hand_r.p),0);
});

test('equipped wrist stays aligned with the forearm through idle and gait',()=>{
 for(const weight of [0,.5,1])for(let i=0;i<48;i++){
  const pose=poseFrame(rig,{phase:i/48,weight,equipped:true});
  const direction=rotate(pose.hand_r.q,[0,1,0]);
  assert.ok(direction[1]>Math.cos(Math.PI/36));
 }
});

test('can throw winds up, extends and recovers without breaking the stride',()=>{
 const opts={phase:.33,weight:1,equipped:true};
 const base=fk(poseFrame(rig,opts));
 const frames=[.18,.32,.64].map(castTime=>fk(poseFrame(rig,{...opts,castTime})));
 const [wind,release,rest]=frames;
 assert.ok(wind.hand_l.p[1]>base.hand_l.p[1]+.3);
 assert.ok(release.hand_l.p[2]>wind.hand_l.p[2]+.3);
 near(distance(rest.hand_l.p,base.hand_l.p),0,.0001);
 for(const frame of frames)for(const side of ['l','r']){
  assert.deepEqual(frame['foot_'+side].p,base['foot_'+side].p);
 }
});
