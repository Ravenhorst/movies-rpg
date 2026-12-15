import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPlayerMotion} from '../src/player-motion.js';
function fixture(blocked=()=>false){
  const position={x:0,z:0}; let goal={x:10,z:0};
  const motion=createPlayerMotion({position,pickGround:()=>goal,findRoute:(_from,to)=>[{...to}],blocked});
  return {position,motion,aim:(x,z)=>{goal={x,z};},tick:(n=1)=>{let state;for(let i=0;i<n;i++)state=motion.update(.05);return state;}};
}
test('attack preserves a clicked destination and full movement speed',()=>{
  const {motion,position,aim,tick}=fixture();
  motion.onButtons(1,1);motion.onButtons(0,0);tick(3);
  aim(0,10);motion.onButtons(2,2);motion.onButtons(0,0);
  const state=tick(5);
  assert.ok(state.attackTime>=0);assert.ok(Math.abs(position.x-8*.05*3.35)<1e-8);assert.equal(position.z,0);
  tick(70);assert.ok(Math.abs(position.x-10)<.015);assert.equal(position.z,0);
});
test('left press during attack immediately starts walking',()=>{
  const {motion,position,tick}=fixture();motion.onButtons(2,2);tick();motion.onButtons(3,1);
  const state=tick();assert.ok(state.attackTime>=0);assert.ok(position.x>0);
});
test('simultaneous press starts both actions',()=>{
  const {motion,tick}=fixture();motion.onButtons(3,3);const state=tick();assert.ok(state.moved>0&&state.attackTime>=0);
});
test('holding both buttons permits replanning and repeated attacks without a pause',()=>{
  const {motion,position,aim,tick}=fixture();motion.onButtons(3,3);tick(3);aim(0,10);
  let repeats=0,previous=0;
  for(let i=0;i<30;i++){const state=tick();assert.ok(state.moved>0);assert.ok(state.attackTime>=0);if(state.attackTime<previous)repeats++;previous=state.attackTime;}
  assert.ok(repeats>=2);assert.ok(position.z>0);
});
test('attack aims independently from the travel direction',()=>{
  const {motion,aim,tick}=fixture();motion.onButtons(1,1);motion.onButtons(0,0);tick(8);aim(0,10);motion.onButtons(2,2);
  const state=tick();assert.ok(Math.abs(state.attackOffset)>1);assert.ok(state.moved>0);
});
test('attack alone does not move an idle character',()=>{
  const {motion,position,tick}=fixture();motion.onButtons(2,2);tick(30);assert.deepEqual(position,{x:0,z:0});
});
test('collision still stops movement during an attack',()=>{
  const {motion,position,tick}=fixture((x)=>x>.3);motion.onButtons(3,3);tick(5);assert.ok(position.x<=.3);assert.ok(position.x>0);
});
test('held mouse follows the exact current goal every frame on clear ground',()=>{
 const position={x:0,z:0};let goal={x:5,z:0},calls=0;
 const motion=createPlayerMotion({position,pickGround:()=>goal,findRoute:()=>{calls++;return[];},blocked:()=>false,clear:()=>true});
 motion.onButtons(1,1);motion.update(.016);const x=position.x;goal={x,z:5};motion.update(.016);
 assert.equal(position.x,x);assert.ok(position.z>0);assert.equal(calls,0);
});
test('mouse release captures final valid target and stops tracking subsequent cursor movement',()=>{
 const position={x:0,z:0};let goal={x:5,z:0};
 const m=createPlayerMotion({position,pickGround:()=>goal,findRoute:()=>[],blocked:()=>false,clear:()=>true});
 m.onButtons(1,1);goal={x:0,z:2};m.onButtons(0,0);goal={x:5,z:5};for(let i=0;i<60;i++)m.update(.05);
 assert.equal(position.x,0);assert.ok(Math.abs(position.z-2)<.03);
});
test('slow render frame uses movement budget without tunnelling through thin obstacles',()=>{
 const position={x:0,z:0};const m=createPlayerMotion({position,pickGround:()=>({x:5,z:0}),findRoute:(_a,b)=>[b],blocked:x=>x>.18&&x<.30});
 m.onButtons(1,1);m.update(.15);assert.ok(position.x<=.18&&position.x>0);
});
test('holding near own feet stops without accumulating a stale destination',()=>{
 const position={x:0,z:0};let goal={x:3,z:0};const m=createPlayerMotion({position,pickGround:()=>goal,findRoute:()=>[],blocked:()=>false,clear:()=>true});
 m.onButtons(1,1);m.update(.02);goal={...position};assert.equal(m.update(.02).moved,0);
});
