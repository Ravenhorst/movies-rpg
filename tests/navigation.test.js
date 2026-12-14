import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeNavigator} from '../src/navigation.js';
const wall=(x,z)=>Math.abs(x)<.75&&Math.abs(z)<2;
const nav=makeNavigator(wall,5,.5);
test('direct unobstructed route preserves exact target',()=>{const end={x:3.1,z:4.2};assert.deepEqual(nav.find({x:2,z:3},end),[end]);});
test('route goes around obstacle without intersecting it',()=>{const start={x:-3,z:0},end={x:3,z:0};const route=nav.find(start,end);assert.ok(route.length>1);assert.deepEqual(route.at(-1),end);let prev=start;for(const p of route){assert.ok(nav.clear(prev,p));prev=p;}});
test('blocked destination resolves to free ground',()=>{const route=nav.find({x:-3,z:0},{x:0,z:0});assert.ok(route.length);assert.equal(wall(route.at(-1).x,route.at(-1).z),false);});
test('unreachable target stops on reachable side',()=>{const split=makeNavigator((x,z)=>Math.abs(x)<.75,5,.5);const route=split.find({x:-3,z:0},{x:3,z:0});assert.ok(route.length);assert.ok(route.every(p=>p.x<0));});
