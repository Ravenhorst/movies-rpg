import {createDraw,bladeGlow} from './draw.js';
import {roomLightLimit} from '../room.js';
import {propGrip} from './hero-rig-animation.js';

export function createProps(B,scene,hero,sword,fallback,spill){
 const V=B.Vector3,build=B.MeshBuilder;
 const bone=name=>hero?.container.skeletons.flatMap(s=>s.bones).find(b=>b.name===name)?.getTransformNode();
 const hand=bone('hand_r')??fallback?.mainHand;
 function node(name,parent){
  const n=new B.TransformNode(name,scene);n.parent=parent;return n;
 }
 function grip(name){
  const n=node(name,hand);
  n.position.set(...propGrip.t);n.rotationQuaternion=new B.Quaternion(...propGrip.q);
  return n;
 }
 function paint(name,hex,metal=false){
  const m=new B.PBRMaterial(name,scene);
  m.albedoColor=B.Color3.FromHexString(hex);
  m.metallic=metal ? .63 : .04;
  m.roughness=metal ? .35 : .65;
  m.maxSimultaneousLights=roomLightLimit;
  if(metal)m.emissiveColor=m.albedoColor.scale(.075);
  return m;
 }
 function finish(mesh,parent,m,y){
  mesh.parent=parent;mesh.material=m;mesh.position.y=y;mesh.isPickable=false;
  return mesh;
 }
 function band(parent,m,y,h,r,top=r){
  return finish(build.CreateCylinder(m.name,{height:h,diameterTop:2*top,diameterBottom:2*r,tessellation:32},scene),parent,m,y);
 }
 function surface(m,w,h,draw){
  const t=new B.DynamicTexture(m.name,{width:w,height:h},scene,true);
  const c=t.getContext();draw(c);t.update();m.albedoTexture=t;
 }
 const silver=paint('Brushed alloy','#c6d3db',true),black=paint('Graphite','#222634',true);
 const brass=paint('Brass','#e2a04b',true);
 const bat=grip('Maple bat');
 const wood=paint('Maple','#ffffff');
 surface(wood,256,1024,c=>{
  c.fillStyle='#edb575';c.fillRect(0,0,256,1024);
  for(let i=0;i<110;i++){
   c.strokeStyle=i%3?'#79380f33':'#fff3ba55';c.beginPath();
   for(let j=0;j<=1024;j+=8)c.lineTo(i*2.4+4*Math.sin(j/89+i*.08)+2*Math.sin(j/55+i),j);
   c.stroke();
  }
 });
 const profile=[[-.115,.001],[-.114,.022],[-.11,.025],[-.1,.025],[-.093,.016],[.1,.016],[.25,.019],[.47,.032],[.55,.038],[.71,.039],[.721,.036],[.726,.029],[.727,.001]];
 finish(build.CreateLathe('Maple barrel',{shape:profile.map(([y,r])=>new V(r,y,0)),tessellation:36,sideOrientation:B.Mesh.DOUBLESIDE},scene),bat,wood,0);
 const leather=paint('Oxblood wrap','#65261a');
 for(let i=0;i<16;i++)band(bat,leather,-.084+i*.012,.0115,.017);
 for(const y of [.53,.55])band(bat,leather,y,.009,.0388);
 band(bat,brass,.112,.009,.017);
 const blue=grip('Azure');
 band(blue,black,0,.285,.022);
 for(let i=0;i<8;i++)band(blue,silver,-.101+i*.023,.005,.023);
 for(const y of [-.134,.093,.132])band(blue,silver,y,.025,.026);
 band(blue,brass,.113,.009,.025);
 band(blue,black,.158,.03,.024,.031);
 const blade=node('Azure blade',blue);
 blade.position.y=.172;
 const core=new B.StandardMaterial('Plasma',scene);
 core.disableLighting=true;core.emissiveColor=B.Color3.White().scale(12);
 band(blade,core,.46,.92,.019);
 finish(build.CreateSphere('Rounded tip',{diameter:.038,segments:12},scene),blade,core,.92);
 band(blue,core,.074,.006,.024);
 let tint=spill.diffuse.scale(3.8);
 function setBladeColor(hex){
  const rgb=B.Color3.FromHexString(hex);
  tint=rgb.toLinearSpace().scale(3.8);
  spill.diffuse=spill.specular=rgb.toLinearSpace();
 }
 const glow=bladeGlow(B,scene,blade);
 const label=paint('Ležák','#ffffff');
 surface(label,512,512,c=>{
  c.fillStyle='#075344';c.fillRect(0,0,512,512);
  for(const y of [8,28,474,494]){c.fillStyle='#ffcb53';c.fillRect(0,y,512,7);}
  for(const x of [128,384]){
   c.fillStyle='#ffe7a4';c.beginPath();c.ellipse(x,250,116,146,0,0,Math.PI*2);c.fill();
   c.textAlign='center';c.fillStyle='#902c1e';c.font='bold 54px Georgia';c.fillText('PIVO',x,235);
   c.fillStyle='#064633';c.font='bold 66px Georgia';c.fillText('12°',x,315);
  }
 });
 const can=node('Ležák 12°',bone('hand_l')??fallback?.offHand);
 can.position.set(.015,.096,.033);can.rotation.z=-1.24;
 band(can,label,0,.145,.041);
 for(const sign of [-1,1]){
  band(can,silver,sign*.077,.01,sign>0?.041:.035,sign>0?.035:.041);
  band(can,silver,sign*.083,.004,.036);
 }
 const tab=finish(build.CreateTorus('Ring pull',{diameter:.019,thickness:.004,tessellation:20},scene),can,black,.086);
 tab.scaling.z=1.5;
 can.setEnabled(false);
 const items=new Map([[2,sword],[3,blue],[4,bat]]);
 const draw=createDraw();
 let shown=0;
 function update(dt,attackTime){
  const {held,reach,length,phase}=draw.update(dt,attackTime>=0);
  if(shown!==held){
   shown=held;
   for(const [key,item] of items)item?.setEnabled(key===held&&!!hand);
  }
  blade.scaling.y=Math.max(.001,length);
  blade.setEnabled(length>.001);
  spill.intensity=hand?2.4*length:0;
  return {held,reach,lit:!!hand&&held===3&&(phase==='on'||phase==='idle')};
 }
 update(0,-1);
 const flying=new Map();
 function projectile(p,event){
  if(event==='remove'){flying.get(p)?.dispose();flying.delete(p);return;}
  if(event==='spawn'){
   const model=can.clone('Flying can',null);
   model.parent=null;model.setEnabled(true);
   const start=can.computeWorldMatrix(true).getTranslation();
   model.metadata={start,origin:{x:p.x,z:p.z}};
   flying.set(p,model);
  }
  const model=flying.get(p),{start,origin}=model.metadata;
  const t=Math.max(0,1-p.age/.16);
  model.position.set(p.x+(start.x-origin.x)*t,1.1+(start.y-1.1)*t+1.65*p.age-1.6*p.age*p.age,p.z+(start.z-origin.z)*t);
  model.rotation.set(p.age*16,Math.atan2(p.dx,p.dz),-1.24+p.age*5);
 }
 return {blade,bat,setBladeColor,select:draw.select,can,projectile,update,draw,
  trace(dt,t){
   if(spill.intensity>0){
    V.TransformCoordinatesFromFloatsToRef(0,.172+.46*blade.scaling.y,0,blue.computeWorldMatrix(true),spill.position);
   }
   glow(blade.isEnabled()?blade.scaling.y:0,dt,t>=0&&t<.57,tint);
  }
 };
}
