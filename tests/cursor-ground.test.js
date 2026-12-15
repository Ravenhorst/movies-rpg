import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pickingCoordinates} from '../src/cursor-ground.js';
const rect={left:20,top:30,width:800,height:600},cursor={x:420,y:330};
test('same normalized location with varying quality and DPR',()=>{
 for(const [w,h,s] of [[800,600,1],[400,300,2],[1600,1200,.5],[640,480,1.35]]){
  const p=pickingCoordinates(cursor,rect,w,h,s);assert.ok(Math.abs(p.x/s/w-.5)<1e-10);assert.ok(Math.abs(p.y/s/h-.5)<1e-10);
 }
});
test('reject outside canvas or invalid dimensions',()=>{
 assert.equal(pickingCoordinates({x:19,y:330},rect,800,600,1),null);
 assert.equal(pickingCoordinates(cursor,{...rect,width:0},800,600,1),null);
 assert.equal(pickingCoordinates(null,rect,800,600,1),null);
});
