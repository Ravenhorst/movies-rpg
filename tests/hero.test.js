import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHero,heroGeometry,HERO_SLOT_JOINTS} from '../src/characters/hero.js';
const G=heroGeometry;
const close=(a,b)=>Math.abs(a-b)<1e-6;
class Node {
 constructor(name){this.name=name;this.enabled=true;this.xyz=[0,0,0];this.position={set:(...p)=>{this.xyz=p}};}
 setEnabled(v){this.enabled=v;}
 get world(){return this.xyz.map((x,i)=>x+(this.parent?.world[i]??0));}
}
class Mesh extends Node {}
class VertexData {
 static ComputeNormals(p,i,n){n.push(...new Array(p.length).fill(0));}
 applyToMesh(m){m.data=this;}
}
const B={TransformNode:Node,Mesh,VertexData};
function fixture(){const root=new Node('root'),meshes=[];const hero=createHero(B,{},root,()=>({}),{addShadowCaster:m=>meshes.push(m)});return {hero,meshes,root};}
test('all hero vertices are finite and triangle indices valid',()=>{
 for(const m of G.meshes){assert.ok(G.rig[m.joint]);assert.ok(G.materials[m.material]);assert.equal(m.positions.length%3,0);assert.equal(m.indices.length%3,0);assert.ok(m.positions.every(Number.isFinite));assert.ok(m.indices.every(i=>Number.isInteger(i)&&i>=0&&i<m.positions.length/3));}
});
test('all mesh positions in rest pose fit the hero bounds, no floating armor',()=>{
 for(const m of G.meshes){const [x,y,z]=G.rig[m.joint].pivot;for(let i=0;i<m.positions.length;i+=3){assert.ok(Math.abs(m.positions[i]+x)<.68,m.slot);assert.ok(m.positions[i+1]+y>=-.005&&m.positions[i+1]+y<1.95,m.slot);assert.ok(Math.abs(m.positions[i+2]+z)<.5,m.slot);}}
});
test('each mesh parent resolves to its exact authored joint pivot',()=>{
 const {hero,meshes}=fixture();assert.equal(meshes.length,G.meshes.length);
 for(const [name,node] of Object.entries(hero.joints)) assert.ok(node.world.every((v,i)=>close(v,G.rig[name].pivot[i])),name);
 for(let i=0;i<meshes.length;i++)assert.ok(meshes[i].parent.world.every((v,k)=>close(v,G.rig[G.meshes[i].joint].pivot[k])),G.meshes[i].slot);
});
test('each equipment slot has appropriate local joint anchors and can be hidden separately',()=>{
 const {hero,meshes}=fixture();
 for(const [slot,names] of Object.entries(HERO_SLOT_JOINTS)){assert.equal(hero.equipmentSlots[slot].length,names.length);for(let i=0;i<names.length;i++)assert.equal(hero.equipmentSlots[slot][i].parent,hero.joints[names[i]]);}
 hero.setEquipmentVisible('chest',false);assert.ok(hero.equipmentSlots.chest.every(n=>!n.enabled));assert.ok(hero.equipmentSlots.weaponMain.every(n=>n.enabled));assert.ok(meshes.filter(m=>m.name.includes(':body:')).every(m=>m.parent.enabled));hero.setEquipmentVisible('chest',true);assert.ok(hero.equipmentSlots.chest.every(n=>n.enabled));
});
test('the sword follows the hand rather than the torso and shoes follow their own leg',()=>{
 const {hero}=fixture();assert.equal(hero.joints.mainHand.parent,hero.joints.handR);assert.equal(hero.joints.handR.parent,hero.joints.forearmR);assert.equal(hero.joints.footL.parent,hero.joints.shinL);assert.equal(hero.joints.footR.parent,hero.joints.shinR);
});
