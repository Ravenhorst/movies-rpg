import {test} from 'node:test';
import assert from 'node:assert/strict';
import {patrolStarts,createPatrol} from '../src/characters/enemies.js';
import {roomColliders,isBlocked} from '../src/room.js';
import {createCombat,RESPAWN_DELAY} from '../src/combat.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const away={x:0,z:-3.3};
test('three separate walking paths stay clear of walls, hearth and each other',()=>{
 const blocks=roomColliders(),{enemies}=createCombat({spawnPoints:patrolStarts()});
 assert.equal(enemies.length,3);
 const step=enemies.map(e=>createPatrol(e.id));
 for(let i=0;i<4200;i++){
  const dt=[1/30,.15,1/60][i%3];
  for(const e of enemies){
   const old={...e};
   const {moved,yaw}=step[e.id](e,away,dt);
   assert.ok(moved/dt>.7&&moved/dt<1);
   assert.ok(!isBlocked(blocks,e.x,e.z));
   assert.ok((e.x-old.x)*Math.sin(yaw)+(e.z-old.z)*Math.cos(yaw)>.95*moved);
   for(const other of enemies)if(other!==e)assert.ok(distance(e,other)>.8);
  }
 }
});
test('a passive walker waits for a blocked path and resumes when clear',()=>{
 const e={...patrolStarts()[0],alive:true};
 const step=createPatrol(0),ahead={...e},preview=createPatrol(0);
 for(let i=0;i<12;i++)preview(ahead,away,.1);
 for(let i=0;i<30;i++)step(e,ahead,.1);
 assert.ok(distance(e,ahead)>=.82);
 assert.equal(step(e,ahead,.1).moved,0);
 assert.ok(step(e,away,.1).moved>0);
});
test('combat tracks the moving target, freezes its route and re-enables it on respawn',()=>{
 const state=createCombat({spawnPoints:patrolStarts()});
 const e=state.enemies[0],step=createPatrol(0);
 for(let i=0;i<40;i++)step(e,away,.1);
 assert.ok(distance(e,patrolStarts()[0])>1.9);
 state.slash({x:e.x,z:e.z-1},0);
 assert.equal(e.alive,false);
 const last={...e};
 assert.equal(step(e,away,.1).moved,0);
 state.update(RESPAWN_DELAY,away);
 assert.equal(e.alive,true);
 assert.equal(distance(e,last),0);
 assert.ok(step(e,away,.1).moved>0);
});
