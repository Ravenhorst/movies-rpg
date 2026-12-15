import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('NPC 01 denim and seams blend only the matching thigh and calf around each knee',()=>{
 const raw=readFileSync(new URL('../public/assets/characters/npc01/npc01.glb',import.meta.url));
 const end=20+raw.readUInt32LE(12);
 const gltf=JSON.parse(raw.toString('utf8',20,end));
 const legs=gltf.nodes.find(n=>n.name==='NPC01 legs');
 const names=gltf.skins[legs.skin].joints.map(i=>gltf.nodes[i].name);
 function reader(index,width){
  const a=gltf.accessors[index],v=gltf.bufferViews[a.bufferView];
  const size={5121:1,5123:2,5126:4}[a.componentType];
  const base=end+8+(v.byteOffset??0)+(a.byteOffset??0);
  return (i,j)=>{
   const at=base+i*(v.byteStride??width*size)+j*size;
   return size===4?raw.readFloatLE(at):raw.readUIntLE(at,size);
  };
 }
 const blended=new Set();
 for(const {attributes:a} of gltf.meshes[legs.mesh].primitives){
  const pos=reader(a.POSITION,3),bone=reader(a.JOINTS_0,4),weight=reader(a.WEIGHTS_0,4);
  for(let i=0;i<gltf.accessors[a.POSITION].count;i++){
   const height=pos(i,1);
   if(height<.25||height>.69)continue;
   const side=pos(i,0)>0?'l':'r';
   let thigh=0,calf=0;
   for(let j=0;j<4;j++){
    const name=names[bone(i,j)];
    if(name==='thigh_'+side)thigh+=weight(i,j);
    if(name==='calf_'+side)calf+=weight(i,j);
   }
   assert.ok(Math.abs(thigh+calf-1)<.001,'Foreign influence at '+height);
   if(height<.4)assert.ok(calf>.99);
   if(height>.62)assert.ok(thigh>.99);
   if(Math.abs(height-.511)<.01&&Math.min(thigh,calf)>.3)blended.add(side);
  }
 }
 assert.equal(blended.size,2);
});
