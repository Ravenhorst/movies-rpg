import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hotbarSlot, fireballDirection, swordHits, firstProjectileHit, createCombat, RESPAWN_DELAY} from '../src/combat.js';
const origin={x:0,z:0};
const enemy=(x,z)=>({x,z,alive:true});
test('all nine top-row keys work with Czech and English layouts without Shift',()=>{
 for(let i=1;i<=9;i++){
  assert.equal(hotbarSlot({code:'Digit'+i,key:String(i)}),i);
  assert.equal(hotbarSlot({code:'Digit'+i,key:'+ěščřžýáí'[i-1]}),i);
  assert.equal(hotbarSlot({key:'+ěščřžýáí'[i-1]}),i);
  assert.equal(hotbarSlot({code:'Numpad'+i,key:String(i)}),i);
 }
});
test('shortcuts with modifiers and unrelated keys are ignored',()=>{
 for(const mod of ['ctrlKey','altKey','metaKey','isComposing'])assert.equal(hotbarSlot({code:'Digit1',[mod]:true}),null);
 for(const key of ['0','a','Escape',''])assert.equal(hotbarSlot({key}),null);
});
test('sword hits within front arc only, with walls occluding',()=>{
 assert.equal(swordHits(origin,0,enemy(0,1.3)),true);
 assert.equal(swordHits(origin,0,enemy(0,-1.3)),false);
 assert.equal(swordHits(origin,0,enemy(0,2.1)),false);
 assert.equal(swordHits(origin,Math.PI/2,enemy(1.3,0)),true);
 assert.equal(swordHits(origin,0,{...enemy(0,1.3),alive:false}),false);
 assert.equal(swordHits(origin,0,enemy(0,1.3),[{x:0,z:.7,w:1,d:.2}]),false);
});
test('fireball direction points to cursor or falls back to heading',()=>{
 assert.deepEqual(fireballDirection(origin,{x:3,z:4},0),{x:.6,z:.8});
 assert.deepEqual(fireballDirection(origin,null,0),{x:0,z:1});
});
test('swept projectile detects earliest enemy without tunneling',()=>{
 const near=enemy(0,2),far=enemy(0,4);
 assert.equal(firstProjectileHit(origin,{x:0,z:8},[far,near],[]).enemy,near);
});
test('wall blocks projectile before enemy',()=>{
 assert.equal(firstProjectileHit(origin,{x:0,z:8},[enemy(0,4)],[{x:0,z:2,w:2,d:.5}]).enemy,null);
});
test('three practice targets, defeat on sword hit, respawn after delay',()=>{
 const changes=[];const combat=createCombat({spawnPoints:[{x:0,z:1},{x:0,z:4},{x:3,z:3}],onEnemyChange:e=>changes.push(e.alive)});
 combat.slash(origin,0);assert.deepEqual(combat.enemies.map(e=>e.alive),[false,true,true]);
 combat.slash(origin,0);assert.deepEqual(changes,[false]);
 combat.update(RESPAWN_DELAY-.01,origin);assert.equal(combat.enemies[0].alive,false);
 combat.update(.02,origin);assert.equal(combat.enemies[0].alive,true);assert.deepEqual(changes,[false,true]);
});
test('respawn waits until player leaves spawn location',()=>{
 const p={x:0,z:1};const combat=createCombat({spawnPoints:[p]});combat.slash(origin,0);combat.update(4,p);assert.equal(combat.enemies[0].alive,false);combat.update(.01,origin);assert.equal(combat.enemies[0].alive,true);
});
test('fireball defeats first enemy, disposes projectile, and leaves later enemy alive',()=>{
 const events=[];const combat=createCombat({spawnPoints:[{x:0,z:3},{x:0,z:6}],onProjectileChange:(p,a)=>events.push(a)});
 combat.cast(origin,{x:0,z:7},0);combat.update(.5,origin);
 assert.deepEqual(combat.enemies.map(e=>e.alive),[false,true]);assert.equal(combat.projectiles.length,0);assert.deepEqual(events,['spawn','remove']);
});
test('missed fireball expires without modifying player position',()=>{
 const player={x:1,z:2};const combat=createCombat({spawnPoints:[]});combat.cast(player,{x:5,z:2},0);combat.update(3,player);assert.equal(combat.projectiles.length,0);assert.deepEqual(player,{x:1,z:2});
});
