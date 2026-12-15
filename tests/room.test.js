import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bindOrbit} from '../src/mouse-input.js';
import {roomColliders,isBlocked,walkLimit,torchLayers,roomLightLimit} from '../src/room.js';
import {makeNavigator} from '../src/navigation.js';

const blocks=roomColliders();
const blocked=(x,z)=>isBlocked(blocks,x,z);
const nav=makeNavigator(blocked,6.5);

test('room boundary stays closed and all four starting positions are clear',()=>{
 for(const [x,z] of [[0,-3.3],[-2.7,3.1],[2.7,3.1],[3.85,-2.3]])assert.equal(blocked(x,z),false);
 for(const sign of [-1,1])for(let x=-7;x<=7;x+=.125){
  assert.ok(blocked(sign*(walkLimit+.01),x));
  assert.ok(blocked(x,sign*(walkLimit+.01)));
 }
});
test('a path across the hall skirts the hearth and reaches the far wall',()=>{
 const start={x:0,z:-3.3},goal={x:0,z:6};
 assert.ok(blocked(0,0));
 assert.ok(!nav.clear(start,goal));
 const path=nav.find(start,goal);
 assert.deepEqual(path.at(-1),goal);
 let previous=start;
 for(const p of path){assert.ok(nav.clear(previous,p));previous=p;}
});
test('orbit uses only middle drag and resets after blur or release',()=>{
 const win=new EventTarget(),canvas=new EventTarget(),other=new EventTarget();
 canvas.style={};let yaw=0;
 bindOrbit(canvas,d=>yaw+=d,win);
 function send(type,x,buttons,target=canvas){
  const e=new Event(type,{cancelable:true});
  Object.defineProperty(e,'target',{value:target});
  Object.assign(e,{pointerType:'mouse',pointerId:1,clientX:x,buttons});
  win.dispatchEvent(e);
 }
 send('pointerdown',10,1);send('pointermove',30,1);
 send('pointerdown',30,4,other);send('pointermove',50,4,other);
 assert.equal(yaw,0);
 send('pointerdown',50,4);send('pointermove',150,4,other);
 assert.ok(Math.abs(yaw+.9)<1e-6);
 send('pointerup',150,0);send('pointermove',200,0);
 assert.equal(canvas.style.cursor,'');
 send('pointerdown',30,4);win.dispatchEvent(new Event('blur'));
 assert.equal(canvas.style.cursor,'');
 assert.ok(Math.abs(yaw+.9)<1e-6);
});

test('each quadrant receives two adjacent torch pairs within the WebGL light budget',()=>{
 const seen=new Set();
 for(const x of [-3,3])for(const z of [-3,3]){
  const mask=torchLayers(x,z);
  const walls=[1,2,4,8].filter(bit=>bit&mask);
  assert.deepEqual(walls.sort(),[x>0?2:8,z>0?1:4].sort());
  assert.ok(3+2*walls.length<=roomLightLimit);
  seen.add(mask);
 }
 assert.equal(seen.size,4);
 assert.ok(roomLightLimit<=7);
});
