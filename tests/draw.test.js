import test from 'node:test';
import assert from 'node:assert/strict';
import {createDraw} from '../src/characters/draw.js';
import {animatePonytail} from '../src/characters/ponytail.js';

test('switch at hip, ignite after drawing and extinguish before stowing',()=>{
 const draw=createDraw(4);
 draw.select(3);
 assert.equal(draw.update(.14,true).held,4);
 assert.equal(draw.update(.1,false).phase,'stow');
 const swap=draw.update(.14,false);
 assert.equal(swap.held,3);
 assert.ok(swap.reach>.98);
 assert.equal(swap.length,0);
 const ignition=draw.update(.4,false);
 assert.ok(ignition.length>0&&ignition.length<1);
 assert.equal(draw.update(.2,false).length,1);
 draw.select(2);
 const off=draw.update(.12,false);
 assert.equal(off.held,3);
 assert.equal(off.reach,0);
 assert.equal(off.length,.5);
 assert.equal(draw.update(.13,false).length,0);
 assert.equal(draw.update(.6,false).held,2);
 assert.equal(draw.busy,false);
});

test('changing selection mid-draw finishes at last requested item',()=>{
 const draw=createDraw(4);
 draw.select(3);draw.update(.35,false);
 draw.select(2);draw.update(.1,false);draw.select(4);
 let state;
 for(let i=0;i<120;i++)state=draw.update(1/60,false);
 assert.deepEqual(state,{held:4,phase:'idle',reach:0,length:0});
});

test('ponytail bends below the tie and settles after a turn',()=>{
 let vertices;
 const mesh={name:'Hero | gathered ponytail core',getVerticesData:()=>[0,1.74,0,0,1.53,0],
  setVerticesData(){},updateVerticesData(_,v){vertices=v;}};
 const tick=animatePonytail({container:{meshes:[mesh]}});
 for(let i=0;i<20;i++)tick(1/60,.06,i*.04);
 assert.equal(vertices[0],0);
 assert.equal(vertices[2],0);
 assert.ok(Math.abs(vertices[5])>.01);
 for(let i=0;i<180;i++)tick(1/60,0,.76);
 assert.ok(Math.abs(vertices[3])+Math.abs(vertices[5])<.0001);
});

test('the demo starts with the selected blade fully lit',()=>{
 assert.deepEqual(createDraw().update(0,false),{held:3,reach:0,length:1,phase:'idle'});
});
