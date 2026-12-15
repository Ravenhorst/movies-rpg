import {test} from 'node:test';
import assert from 'node:assert/strict';
import {heroConfig,resolveClips,animationController,placement,loadApprovedHero} from '../src/characters/hero-model.js';
import {resolveBundlePath} from '../desktop/bundle-path.cjs';
import path from 'node:path';
function group(name){return {name,events:[],start(loop){this.events.push(['start',loop]);},stop(){this.events.push(['stop']);}};}
test('safe default settings and explicit animation names',()=>{
 assert.deepEqual(heroConfig({height:0,yawDegrees:'bad'}),{height:1.82,yawDegrees:0,clips:{}});
 const groups=[group('Armature|Idle'),group('Walk'),group('Sword Attack'),group('Custom')];
 const clips=resolveClips(groups,{clips:{cast:'Custom'}});
 assert.deepEqual([clips.idle,clips.walk,clips.slash,clips.cast],groups);
});
test('walk and attack clips switch once and resume walking after attack',()=>{
 const idle=group('idle'),walk=group('walk'),slash=group('slash'),cast=group('cast');const a=animationController([idle,walk,slash,cast]);
 a.update({moving:true});a.update({moving:true});a.update({moving:true,attackTime:0});a.update({moving:true,attackTime:.2});a.update({moving:true});
 assert.deepEqual(walk.events,[['stop'],['start',true],['stop'],['start',true]]);
 assert.deepEqual(slash.events,[['stop'],['start',false],['stop']]);
 a.update({moving:true,castTime:0});assert.deepEqual(cast.events,[['stop'],['start',false]]);
});
test('static export and missing attack clips do not throw or interrupt walk animation',()=>{
 const a=animationController([]);a.update({moving:true,attackTime:0});
 const walk=group('walk'),b=animationController([walk]);b.update({moving:true});b.update({moving:true,attackTime:0});assert.deepEqual(walk.events,[['stop'],['start',true]]);
});
test('placement scales and grounds mesh without changing proportions',()=>{
 const b={min:{x:-2,y:3,z:-1},max:{x:4,y:7,z:3}};assert.deepEqual(placement(b,2),{scale:.5,x:-.5,y:-1.5,z:-.5});assert.throws(()=>placement({min:b.min,max:b.min},2));
});
const base=new URL('https://localhost/assets/characters/civilian-male/');
const fetcher=async()=>({ok:true,json:async()=>({height:2,yawDegrees:90})});
class Vec{constructor(x,y,z){this.set(x,y,z);}set(x,y,z){Object.assign(this,{x,y,z});}setAll(v){this.set(v,v,v);}minimizeInPlace(v){for(const k of ['x','y','z'])this[k]=Math.min(this[k],v[k]);}maximizeInPlace(v){for(const k of ['x','y','z'])this[k]=Math.max(this[k],v[k]);}}
class Node{constructor(name){this.name=name;this.position=new Vec(0,0,0);this.scaling=new Vec(1,1,1);this.rotation=new Vec(0,0,0);}dispose(){this.disposed=true;}}
function fixture(){const scene={activeCamera:{}},player=new Node('player'),root=new Node('root'),mesh=new Node('mesh');mesh.parent=root;mesh.getTotalVertices=()=>3;mesh.computeWorldMatrix=()=>{};mesh.getBoundingInfo=()=>({boundingBox:{minimumWorld:new Vec(-1,1,-1),maximumWorld:new Vec(1,3,1)}});root.getTotalVertices=()=>0;const shadows={list:[],addShadowCaster(m){this.list.push(m);},removeShadowCaster(m){this.list=this.list.filter(x=>x!==m);}};const container={meshes:[root,mesh],transformNodes:[],cameras:[],lights:[],animationGroups:[],skeletons:[],addAllToScene(){this.added=true;},removeAllFromScene(){this.added=false;},dispose(){this.disposed=true;}};return {B:{Vector3:Vec,TransformNode:Node},scene,player,root,mesh,shadows,container};}
test('approved asset is mounted under player, shadowed, grounded and yaw adjusted',async()=>{const {B,scene,player,root,mesh,shadows,container}=fixture();const result=await loadApprovedHero(B,scene,player,shadows,{base,fetcher,load:async(...args)=>{assert.equal(args[1],'hero.glb');return container;}});assert.ok(result);assert.equal(result.pivot.parent,player);assert.equal(root.parent.parent,result.pivot);assert.equal(root.parent.position.y,-1);assert.equal(result.pivot.rotation.y,Math.PI/2);assert.equal(mesh.isPickable,false);assert.deepEqual(shadows.list,[mesh]);});
test('missing or incompatible asset falls back, imported assets disposed',async()=>{const {B,scene,player,shadows,container}=fixture();assert.equal(await loadApprovedHero(B,scene,player,shadows,{base,fetcher,load:async()=>{throw Error('missing');}}),null);container.cameras.push({});assert.equal(await loadApprovedHero(B,scene,player,shadows,{base,fetcher,load:async()=>container}),null);assert.ok(container.disposed);assert.equal(shadows.list.length,0);});
test('local desktop scheme resolves assets without exposing other paths',()=>{const root=path.resolve('dist');assert.equal(resolveBundlePath(root,'movies-rpg://bundle/assets/hero.glb'),path.join(root,'assets','hero.glb'));for(const href of ['movies-rpg://other/index.html','movies-rpg://bundle/%2e%2e%2fsecret','movies-rpg://bundle/%5csecret','movies-rpg://bundle/C:%5csecret','file:///etc/passwd'])assert.equal(resolveBundlePath(root,href),null);});
