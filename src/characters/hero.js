import geometry from './hero-geometry.js';

// Slots attach to joints, not world-space coordinates. Multiple pieces of an
// outfit can share a slot even if they must follow separate joints.
export const HERO_SLOT_JOINTS = Object.freeze({
  head:['head'], hair:['head'], chest:['torso'], cape:['torso'], belt:['waist'],
  legs:['waist'], pants:['thighL','thighR'], shoulderL:['upperArmL'], shoulderR:['upperArmR'],
  glovesL:['forearmL','handL'], glovesR:['forearmR','handR'],
  bootsL:['shinL','footL'], bootsR:['shinR','footR'], weaponMain:['mainHand'], weaponOff:['offHand'],
});
export const heroGeometry = geometry;

export function createHero(B, scene, root, makeMaterial, shadows) {
  const joints = {}, slots = {}, slotNodes = new Map(), materials = new Map();
  for (const [name, def] of Object.entries(geometry.rig)) {
    const node = new B.TransformNode(`hero:${name}`,scene);
    const parent = def.parent ? geometry.rig[def.parent].pivot : [0,0,0];
    node.parent = def.parent ? joints[def.parent] : root;
    node.position.set(...def.pivot.map((v,i)=>v-parent[i]));
    joints[name]=node;
  }
  function slotNode(slot,joint){
    const key=`${slot}/${joint}`;
    if(!slotNodes.has(key)) {
      const node=new B.TransformNode(`hero:slot:${key}`,scene);node.parent=joints[joint];
      slotNodes.set(key,node);(slots[slot]??=[]).push(node);
    }
    return slotNodes.get(key);
  }
  for(const [slot,names] of Object.entries(HERO_SLOT_JOINTS)) for(const name of names) slotNode(slot,name);
  for(const [name,[hex,roughness,metallic]] of Object.entries(geometry.materials)) {
    const mat=makeMaterial(`hero ${name}`,hex,roughness,metallic);
    // Cape is a thin, double-sided cloth surface; only this material is shared with the tabard.
    if(name==='red'||name==='redEdge')mat.backFaceCulling=false;
    materials.set(name,mat);
  }
  for(const def of geometry.meshes) {
    const mesh=new B.Mesh(`hero:${def.joint}:${def.slot}:${def.material}`,scene);
    mesh.parent=slotNode(def.slot,def.joint);
    mesh.material=materials.get(def.material);
    const positions=def.positions, indices=def.indices.slice();
    // Source uses right-handed outward winding; Babylon's default LH winding
    // and ComputeNormals require reversing the triangle order.
    for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
    const normals=[]; B.VertexData.ComputeNormals(positions,indices,normals);
    const data=new B.VertexData(); data.positions=positions;data.indices=indices;data.normals=normals;
    // Restrained variation across the sculpted surfaces, not painted blocks.
    const colors=[];
    for(let i=0;i<positions.length;i+=3){
      const x=positions[i],y=positions[i+1],z=positions[i+2];
      const grain=Math.sin(x*83+y*119+z*131)*Math.cos(x*61-y*73+z*97);
      const coarse=Math.sin(x*15+y*31+z*22)*Math.cos(x*22-z*18);
      const v=.96+grain*.022+coarse*.025; colors.push(v,v,v,1);
    }
    data.colors=colors;data.applyToMesh(mesh);mesh.isPickable=false;mesh.receiveShadows=true;
    shadows.addShadowCaster(mesh);
  }
  const setEquipmentVisible=(slot,visible)=>{
    if(slot==='body'||!slots[slot])throw new Error(`Unknown equipment slot: ${slot}`);
    for(const node of slots[slot])node.setEnabled(Boolean(visible));
  };
  const equipmentSlots=Object.fromEntries(Object.keys(HERO_SLOT_JOINTS).map(key=>[key,slots[key]]));
  root.metadata={...(root.metadata||{}),equipmentSlots,setEquipmentVisible};
  return {torso:joints.torso,arms:[{a:joints.upperArmL,e:joints.forearmL,s:-1},{a:joints.upperArmR,e:joints.forearmR,s:1}],legs:[{h:joints.thighL,k:joints.shinL,s:-1},{h:joints.thighR,k:joints.shinR,s:1}],joints,equipmentSlots,setEquipmentVisible};
}
