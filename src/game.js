import {wallScorch} from './scorch.js';
import {animatePonytail} from './characters/ponytail.js';
import {createProps} from './characters/props.js';
import {prepareDavid,goal} from './characters/david.js';
import {printHeroShirt} from './characters/hero-shirt.js';
import {createWalkers,patrolStarts} from './characters/enemies.js';
import {buildRoom,contactShade,isBlocked,roomColliders,roomLightLimit,torchLayers,walkLimit} from './room.js';
import {mountStarlight} from './characters/starlight.js';
/* RPG rendering sandbox - Babylon.js 8.0.0 */
import { makeNavigator } from "./navigation.js";
import { bindMouseInput, bindOrbit } from "./mouse-input.js";
import { pickingCoordinates } from "./cursor-ground.js";
import { createPlayerMotion } from "./player-motion.js";
import { createCombat, hotbarSlot, fireballDirection } from "./combat.js";
import { createHero } from "./characters/hero.js";
import { loadApprovedHero } from "./characters/hero-model.js";
export async function startGame(B,onEnding,stage,report,audio){
'use strict';
const V=B.Vector3, C=B.Color3, canvas=document.getElementById('view');
const $=id=>document.getElementById(id);
const transfer=(from,to)=>event=>{
 if(event.total>0){
  const fraction=Math.min(1,event.loaded/event.total);
  report(from+Math.floor((to-from)*fraction));
 }
};
const engine=new B.Engine(canvas,true,{preserveDrawingBuffer:false,stencil:true,adaptToDeviceRatio:true});
let shaderError='';
engine.onEffectErrorObservable.add(({errors})=>{shaderError=String(errors).slice(0,250);});
const scene=new B.Scene(engine); scene.clearColor=new B.Color4(.025,.022,.041,1); scene.fogMode=B.Scene.FOGMODE_EXP2; scene.fogDensity=.012;scene.fogColor=new C(.025,.022,.041);
let seed=7251; const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const rand=(a,b)=>a+(b-a)*rnd();const color=(h)=>C.FromHexString(h);
const hemi=new B.HemisphericLight('sky',new V(0,1,0),scene);hemi.intensity=.32;hemi.diffuse=color('#c3ddff');hemi.groundColor=color('#584d42');
const sun=new B.DirectionalLight('sun',new V(-.65,-1,.45),scene);sun.position=new V(22,35,-20);sun.intensity=.34;sun.diffuse=color('#94baff');sun.autoCalcShadowZBounds=true;
// Register the blade light before any meshes. Reordering lights later can
// invalidate the shared materials of patrols when they change wall layers.
const spill=new B.PointLight('Blade spill',new V(0,.5,0),scene);
spill.diffuse=new C(.025,.28,1);
spill.specular=spill.diffuse;spill.range=2.3;spill.intensity=0;
const shadows=new B.ShadowGenerator(2048,sun);shadows.usePercentageCloserFiltering=true;shadows.filteringQuality=B.ShadowGenerator.QUALITY_HIGH;shadows.bias=.00045;shadows.normalBias=.025;shadows.darkness=.24;
const cam=new B.ArcRotateCamera('camera',-Math.PI/2.5,.83,18,new V(0,.65,-1.24),scene);cam.minZ=.08;cam.maxZ=160;cam.fov=.72;scene.activeCamera=cam;
const pipe=new B.DefaultRenderingPipeline('post',true,scene,[cam]);pipe.fxaaEnabled=true;pipe.bloomEnabled=true;pipe.bloomThreshold=.85;pipe.bloomWeight=.18;pipe.bloomKernel=48;pipe.imageProcessingEnabled=true;
scene.imageProcessingConfiguration.toneMappingEnabled=true;scene.imageProcessingConfiguration.toneMappingType=B.ImageProcessingConfiguration.TONEMAPPING_ACES;scene.imageProcessingConfiguration.exposure=1.1;scene.imageProcessingConfiguration.contrast=1.12;
// Original procedural material textures, no remote assets.
function tex(name,base,kind){const t=new B.DynamicTexture(name,{width:512,height:512},scene,true);const g=t.getContext();g.fillStyle=base;g.fillRect(0,0,512,512);for(let i=0;i<18000;i++){let x=rnd()*512,y=rnd()*512;g.fillStyle=rnd()<.5?`rgba(0,0,0,${rand(.03,.17)})`:`rgba(255,255,255,${rand(.03,.12)})`;g.fillRect(x,y,rand(1,5),rand(1,4));}if(kind==='stone'){for(let y=0;y<512;y+=128){let off=(y/128%2)*128;for(let x=-256+off;x<512;x+=256){g.strokeStyle='rgba(20,25,29,.48)';g.lineWidth=4;g.strokeRect(x+2,y+2,252,124);g.strokeStyle='rgba(255,255,255,.13)';g.lineWidth=2;g.strokeRect(x+6,y+6,244,116);}}}if(kind==='metal'){for(let i=0;i<1000;i++){g.strokeStyle=`rgba(255,255,255,${rand(.01,.08)})`;let x=rnd()*512,y=rnd()*512;g.beginPath();g.moveTo(x,y);g.lineTo(x+rand(5,90),y+rand(-1,1));g.stroke();}}if(kind==='ground'){for(let i=0;i<1000;i++){let x=rnd()*512,y=rnd()*512;g.fillStyle='rgba(31,35,28,.12)';g.beginPath();g.ellipse(x,y,rand(1,8),rand(1,4),rnd()*6,0,Math.PI*2);g.fill();}}t.update();return t;}
function mat(n,h,rough=.8,metal=0,kind=null){const m=new B.PBRMaterial(n,scene);m.albedoColor=color(h);m.roughness=rough;m.metallic=metal;m.environmentIntensity=.65;m.maxSimultaneousLights=roomLightLimit;if(kind){m.albedoTexture=tex(n+' texture',h,kind);m.albedoColor=C.White();}return m;}
const M={pants:mat('trousers','#343b40',.94),leather:mat('leather','#40382f',.78),skin:mat('skin','#bc8e70',.72),hair:mat('hair','#362d28',.92)};
const colliders=roomColliders();
await stage(25);
const {walls,firePositions,update:updateRoom}=buildRoom(B,scene,mat,rnd);
const scorch=wallScorch(B,scene,walls);
function mesh(n,m,x,y,z,material,parent=null,shadow=true){m.name=n;m.position.set(x,y,z);m.material=material;if(parent)m.parent=parent;m.receiveShadows=true;if(shadow){shadows.addShadowCaster(m)}return m;}
function box(n,x,y,z,w,h,d,m,parent=null,shadow=true){return mesh(n,B.MeshBuilder.CreateBox(n,{width:w,height:h,depth:d},scene),x,y,z,m,parent,shadow)}
function cyl(n,x,y,z,d,h,m,parent=null,top=d,segments=16){return mesh(n,B.MeshBuilder.CreateCylinder(n,{diameterBottom:d,diameterTop:top,height:h,tessellation:segments},scene),x,y,z,m,parent)}
function sph(n,x,y,z,w,h,d,m,parent=null,segments=12){const s=mesh(n,B.MeshBuilder.CreateSphere(n,{diameter:1,segments},scene),x,y,z,m,parent);s.scaling.set(w,h,d);return s;}
// Dedicated articulated hero mesh asset; no primitive-box character construction.
const player=new B.TransformNode('player',scene);player.position.set(0,0,-3.3);
await stage(31);
const spawnPoints=patrolStarts();
const approvedHero=await loadApprovedHero(B,scene,player,shadows,{onProgress:transfer(31,43)});
for(const m of approvedHero?.container.materials??[])m.maxSimultaneousLights=roomLightLimit;
await stage(46);
await printHeroShirt(B,scene,approvedHero);
const starlight=await mountStarlight(B,scene,approvedHero,shadows);
await stage(51);
const fallbackHero=approvedHero?null:createHero(B,scene,player,mat,shadows);
const {torso,arms,legs,joints}=fallbackHero??{};
$('hero-status').textContent=approvedHero?(approvedHero.animation.mode==='procedural'?'Model: GLB + animace':'Model: GLB'):'Model: záložní';
$('hero-status').title=approvedHero?'Schválený model GLB':'Načten záložní model';
// A short stylized sweep, shown only during the active part of the animation.
const arcMat=new B.StandardMaterial('slash effect',scene);arcMat.diffuseColor=color('#e1eaff');arcMat.emissiveColor=color('#b4cfff');arcMat.disableLighting=true;arcMat.backFaceCulling=false;arcMat.alpha=.65;
const sweep=new B.Mesh('sword sweep',scene);sweep.parent=player;sweep.isPickable=false;sweep.material=arcMat;
const verts=[],indices=[];for(let i=0;i<=24;i++){let a=-1.05+i/24*2.1;for(const r of [1.05,1.50])verts.push(Math.sin(a)*r,1.1,Math.cos(a)*r);if(i<24){let j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}}const vd=new B.VertexData();vd.positions=verts;vd.indices=indices;const normals=[];B.VertexData.ComputeNormals(verts,indices,normals);vd.normals=normals;vd.applyToMesh(sweep);sweep.setEnabled(false);
await stage(54);
const walkers=await createWalkers(B,scene,shadows,transfer(54,69));
// Keep simple targets available if loading the character asset failed.
const enemyCloth=mat('practice target jacket','#8e3535',.9);
const enemyMeshes=walkers.length?walkers.map(w=>w.root):spawnPoints.map((p,i)=>{
 const root=new B.TransformNode('practice target '+(i+1),scene);root.position.set(p.x,0,p.z);root.rotation.y=Math.atan2(-p.x,-p.z);
 sph('target chest',0,1.22,0,.49,.59,.29,enemyCloth,root);sph('target pelvis',0,.91,0,.39,.29,.26,M.pants,root);
 cyl('target neck',0,1.52,0,.13,.16,M.skin,root);sph('target head',0,1.69,0,.25,.32,.25,M.skin,root,16);sph('target hair',0,1.78,-.025,.26,.18,.25,M.hair,root,16);
 for(const sign of [-1,1]){sph('target arm',sign*.29,1.17,0,.17,.55,.18,enemyCloth,root);sph('target hand',sign*.29,.84,0,.11,.15,.11,M.skin,root);sph('target leg',sign*.11,.48,0,.19,.82,.19,M.pants,root);box('target boot',sign*.11,.10,.045,.19,.18,.30,M.leather,root);}
 return root;
});
contactShade(B,scene,[player,...enemyMeshes]);
for(const enemy of enemyMeshes){
 const layer=torchLayers(enemy.position.x,enemy.position.z);
 for(const mesh of enemy.getChildMeshes())mesh.layerMask=layer;
}
const props=createProps(B,scene,approvedHero,starlight,joints,spill);
const ponytail=animatePonytail(approvedHero);
const playerMeshes=player.getChildMeshes();
let previousLayer=0;
function updateLighting(){
 const layer=torchLayers(player.position.x,player.position.z);
 if(layer===previousLayer)return;
 for(const mesh of playerMeshes)mesh.layerMask=layer;
 previousLayer=layer;
}
updateLighting();
await stage(72);
const david=await prepareDavid(B,scene,shadows,transfer(72,85));
await stage(88);
function mist({x,z},magic=false){
 const puffTexture=new B.DynamicTexture('mist',64,scene,false);
 const ctx=puffTexture.getContext();
 const fade=ctx.createRadialGradient(32,32,0,32,32,32);
 fade.addColorStop(0,'white');
 fade.addColorStop(.45,'rgba(255,255,255,.52)');
 fade.addColorStop(1,'rgba(255,255,255,0)');
 ctx.fillStyle=fade;
 ctx.fillRect(0,0,64,64);
 puffTexture.hasAlpha=true;
 puffTexture.update();
 const puff=new B.ParticleSystem(magic?'vanish':'red mist',magic?105:36,scene);
 puff.particleTexture=puffTexture;
 puff.emitter=new V(x,.92,z);
 puff.minEmitBox=new V(-.18,-.52,-.18);
 puff.maxEmitBox=new V(.18,.52,.18);
 puff.direction1=new V(-.8,-.25,-.8);
 puff.direction2=new V(.8,.95,.8);
 puff.blendMode=B.ParticleSystem.BLENDMODE_STANDARD;
 puff.color1=new B.Color4(.92,.032,.055,.86);
 puff.color2=new B.Color4(.46,.005,.022,.78);
 puff.colorDead=new B.Color4(.22,0,.01,0);
 puff.minSize=.43;puff.maxSize=.84;
 puff.minLifeTime=.48;puff.maxLifeTime=.86;
 puff.updateSpeed=1/60;
 if(magic){
  puff.color1=new B.Color4(.88,.9,1,.95);
  puff.color2=new B.Color4(.39,.34,.57,.9);
  puff.colorDead=new B.Color4(.21,.17,.32,0);
  puff.minSize=.62;puff.maxSize=1.1;
  puff.minLifeTime=.68;puff.maxLifeTime=1.4;
  puff.direction1.set(-1.15,.18,-1.15);
  puff.direction2.set(1.15,1.55,1.15);
 }
 puff.manualEmitCount=magic?105:36;
 puff.emitRate=0;
 puff.targetStopDuration=.1;
 puff.disposeOnStop=true;
 puff.start();
}
let ending='hunt',gesture=0;
function guest(){
 if(ending!=='free'||$('game').inert)return null;
 const {x,z}=david.root.position;
 return {x,z,alive:true};
}
function onGuestHit(){
 if(!guest())return;
 ending='snap';
 clearInput();
 pending=false;
 props.can.setEnabled(false);
 $('game').inert=true;
 document.body.dataset.stage='snap';
 audio.dialogue();
 for(const voice of audio.sources)audio.stop(voice,.18);
}
function retaliation(dt){
 const previous=gesture;
 gesture+=dt;
 const crossed=t=>previous<t&&gesture>=t;
 david.update(player.position,dt,gesture);
 const center=V.Center(player.position,david.root.position);
 center.y=1.05;
 const ease=1-Math.exp(-dt*5);
 cam.target.copyFrom(V.Lerp(cam.target,center,ease));
 const distance=V.Distance(player.position,david.root.position);
 cam.radius+=(Math.max(4.3,(distance+1.6)/Math.min(.67,.67*engine.getAspectRatio(cam)))-cam.radius)*ease;
 updateRoom(dt,cam);
 if(crossed(.8))audio.play('snap',.9);
 if(crossed(.9)){
  audio.play('vanish',.78);
  mist(player.position,true);
 }
 if(crossed(1.02)){
  player.setEnabled(false);
  spill.intensity=0;
 }
 if(crossed(1.9))$('judgment').classList.add('fade');
 if(crossed(3.05)){
  ending='judged';
  $('judgment').classList.add('shown');
  $('back-menu').focus();
  engine.stopRenderLoop();
 }
}
const combat=createCombat({guest,onGuestHit,spawnPoints,spawnLimit:goal,colliders,onEnemyChange:e=>{
 enemyMeshes[e.id].setEnabled(e.alive);
 if(!e.alive){audio.play('hurt',.75);mist(e);$('score').textContent=String(combat.defeated);}
},onProjectileChange:(p,event,hit)=>{
 props.projectile(p,event);
 if(event==='spawn')audio.play('throw',.75);
 if(event==='remove'&&hit)audio.play('impact',.75);
}});
$('goal').textContent=String(goal);
let boosted=false,phase=0,last=0,walk=0,zoom=18,playerYaw=0;
const hotbarButtons=[...document.querySelectorAll('#hotbar button')];
let hotbarFlash=0,flashedSlot=null,castTime=-1,castYaw=0;
let aim=null,pending=false;
function equip(slot){
 props.select(slot);
 for(const button of hotbarButtons.slice(1,4))button.setAttribute('aria-pressed',String(Number(button.dataset.slot)===slot));
}
equip(3);
function useSlot(slot){
 if(flashedSlot)flashedSlot.classList.remove('activated');
 flashedSlot=hotbarButtons[slot-1];flashedSlot?.classList.add('activated');hotbarFlash=.20;
 if(slot>=2&&slot<=4)equip(slot);
 if(slot===1&&castTime<0){
  aim=pickGround();
  const dir=fireballDirection(player.position,aim,playerYaw);
  castYaw=Math.atan2(dir.x,dir.z);castTime=0;pending=true;
  props.can.setEnabled(true);
 }
}
for(const button of hotbarButtons)button.addEventListener('click',()=>{useSlot(Number(button.dataset.slot));canvas.focus({preventScroll:true});});
let cursor=null;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const blocked=(x,z)=>isBlocked(colliders,x,z)||(ending==='free'&&Math.hypot(x-david.root.position.x,z-david.root.position.z)<.62);
const nav=makeNavigator(blocked,6.5);
function pickGround(){const screen=pickingCoordinates(cursor,canvas.getBoundingClientRect(),engine.getRenderWidth(),engine.getRenderHeight(),engine.getHardwareScalingLevel());if(!screen)return null;const ray=scene.createPickingRay(screen.x,screen.y,B.Matrix.Identity(),cam);if(Math.abs(ray.direction.y)<1e-6)return null;const t=-ray.origin.y/ray.direction.y;if(t<0)return null;const p=ray.origin.add(ray.direction.scale(t));return {x:clamp(p.x,-walkLimit,walkLimit),z:clamp(p.z,-walkLimit,walkLimit)};}
const motion=createPlayerMotion({position:player.position,pickGround,findRoute:(from,to)=>nav.find(from,to),clear:nav.clear,blocked});
function updateCursor(e){cursor={x:e.clientX,y:e.clientY};}
const picker=$('blade-color');
const bladeKey='movies-rpg.bladeColor';
try{
 const saved=localStorage.getItem(bladeKey);
 if(/^#[0-9a-f]{6}$/i.test(saved))picker.value=saved;
}catch{}
function applyBladeColor(){
 props.setBladeColor(picker.value);
 $('game').style.setProperty('--blade-color',picker.value);
}
picker.oninput=applyBladeColor;
picker.onchange=()=>{
 applyBladeColor();
 try{localStorage.setItem(bladeKey,picker.value);}catch{}
 canvas.focus({preventScroll:true});
};
applyBladeColor();
const brightness=$('brightness');
const brightnessKey='movies-rpg.brightness';
try{
 const saved=localStorage.getItem(brightnessKey);
 if(saved!==null&&/^([0-9]{1,2}|100)$/.test(saved))brightness.value=saved;
}catch{/* Storage may be disabled. */}
function applyBrightness(){
 const value=brightness.valueAsNumber;
 const fill=(value/70)**2;
 sun.intensity=boosted ? .73 : .34*fill;
 hemi.intensity=boosted ? .57 : .32*fill;
 scene.imageProcessingConfiguration.exposure=boosted ? 1.1 : .33+value*.011;
 $('brightnessValue').textContent=value+' %';
 $('light').setAttribute('aria-pressed',String(boosted));
}
function setLight(){
 boosted=!boosted;
 applyBrightness();
}
brightness.oninput=()=>{
 boosted=false;
 applyBrightness();
};
brightness.onchange=()=>{
 try{localStorage.setItem(brightnessKey,brightness.value);}catch{}
};
brightness.onpointerup=()=>canvas.focus();
applyBrightness();
function fullscreen(){if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{});}
window.addEventListener('keydown',e=>{
 if($('game').inert)return;
 if(e.target!==picker&&(e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target?.isContentEditable))return;
 const slot=hotbarSlot(e);
 if(slot!==null){e.preventDefault();if(!e.repeat)useSlot(slot);return;}
 if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
 const k=e.key.toLowerCase();if(k==='l')setLight();if(k==='f')fullscreen();
});
function clearInput(){motion.reset();cursor=null;}
bindMouseInput(canvas, {
 onCursor:updateCursor,
 onButtons:(buttons,pressed)=>motion.onButtons(buttons,props.draw.busy?pressed&~2:pressed),
 onReset:clearInput
});
bindOrbit(canvas,delta=>{cam.alpha+=delta;});
canvas.addEventListener('wheel',e=>{e.preventDefault();const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);if(e.shiftKey){cam.alpha+=delta*.0025;return;}zoom=clamp(zoom*Math.exp(delta*.0013),6,23);},{passive:false});
$('light').onclick=()=>{setLight();canvas.focus()};$('quality').onchange=e=>{let q=e.target.value;engine.setHardwareScalingLevel(q==='high'?1:q==='medium'?1.35:1.85);pipe.bloomEnabled=q!=='low';shadows.filteringQuality=q==='high'?B.ShadowGenerator.QUALITY_HIGH:B.ShadowGenerator.QUALITY_LOW;canvas.focus()};
scene.onBeforeRenderObservable.add(()=>{
 // Allow normal world speed at lower FPS, while capping long tab/resume stalls.
 const snapping=ending==='snap';
 const frozen=$('game').inert&&ending!=='approach'&&!snapping;
 const dt=frozen||document.hidden?0:clamp(engine.getDeltaTime()/1000,0,snapping ? .1 : .15);
 const {moved,yaw,attackTime,attackOffset}=motion.update(dt,!props.draw.busy);
 const {reach:drawWeight,held,lit}=props.update(dt,attackTime);
 if(dt>0){
  audio.weapon(held,lit,attackTime);
  audio.step(player,moved,dt,player.position,player.position);
  audio.ambience(dt,firePositions,player.position,cam.alpha);
 }
 ponytail(dt,moved,yaw);
 playerYaw=yaw;player.rotation.y=yaw;const moving=moved>.0001;if(moving)phase+=moved*3.1;walk+=(Number(moving)-walk)*Math.min(1,dt*12);const stride=.55*walk;
 if(castTime>=0){castTime+=dt;if(castTime>=.64)castTime=-1;}
 sweep.setEnabled(false);
 let swing=0,lift=0;
 if(attackTime>=0){const t=attackTime;if(t<.15)swing=-.9*t/.15;else if(t<.34)swing=-.9+2.05*(t-.15)/.19;else swing=1.15*(1-clamp((t-.34)/.23,0,1));lift=t<.15?t/.15:t<.34?1:1-clamp((t-.34)/.23,0,1);}
 if(fallbackHero){
  for(const {h,k,s} of legs){const wave=Math.sin(phase)*s;h.rotation.x=wave*stride;k.rotation.x=Math.max(0,-wave)*.52*walk;}
  for(const {a,e,s} of arms){a.rotation.set(-Math.sin(phase)*s*stride*.85,0,s*.07);e.rotation.x=-.16-.22*walk;}
  torso.rotation.y=0;torso.position.y=Math.abs(Math.sin(phase))*.022*walk;
  joints.head.rotation.y=0;joints.head.rotation.x=0;
  if(castTime>=0){const weight=Math.sin(Math.PI*clamp(castTime/.64,0,1));const left=arms.find(a=>a.s===-1);left.a.rotation.x=-1.24*weight;left.e.rotation.x=-.38-.62*weight;left.a.rotation.z=-.12-.20*weight;const offset=Math.atan2(Math.sin(castYaw-yaw),Math.cos(castYaw-yaw));if(attackTime<0)torso.rotation.y=offset*weight;joints.head.rotation.y=offset*.24*weight;}
  const right=arms.find(a=>a.s===1);right.a.rotation.x=-.35-Math.sin(phase)*stride*.25;right.e.rotation.x=-.35;
  if(attackTime>=0){right.a.rotation.set(-.35-1.10*lift,swing,.12+.23*lift);right.e.rotation.x=-.35-.35*lift;torso.rotation.y=attackOffset+swing*.28;}
 }else approvedHero.animation.update({drawWeight,equipped:!!starlight,moving,moved,dt,attackTime,castTime,attackOffset,castOffset:Math.atan2(Math.sin(castYaw-yaw),Math.cos(castYaw-yaw))});
 props.trace(dt,attackTime);
 if(snapping){
  if(!player.isEnabled())spill.intensity=0;
  retaliation(dt);
  return;
 }
 if(pending&&castTime>=.32){
  pending=false;
  combat.cast(player.position,aim,castYaw);
  props.can.setEnabled(false);
 }
 for(const [i,walker] of walkers.entries()){
  const enemy=combat.enemies[i];
  const distance=walker.update(enemy,player.position,dt);
  audio.step(walker,distance,dt,enemy,player.position);
 }
 // Hit timing and visual effect do not depend on asset availability or clip length.
 if(attackTime>=.15&&attackTime<.36){sweep.setEnabled(!starlight);sweep.rotation.y=attackOffset+swing*.3;arcMat.alpha=.42*(1-(attackTime-.15)/.21);combat.slash(player.position,yaw+sweep.rotation.y);}
 combat.update(dt,player.position);
 if(ending==='snap')return;
 if(ending==='hunt'&&combat.defeated===goal){
  clearInput();
  ending='approach';
  $('game').inert=true;
  david.enter(player.position,cam.alpha,nav.clear);
  audio.victory();
 }
 const arrived=david.update(player.position,dt);
 audio.step(david,david.distance,dt,david.root.position,player.position);
 if(arrived){
  ending='free';
  onEnding?.();
 }
 if(hotbarFlash>0){hotbarFlash-=dt;if(hotbarFlash<=0){flashedSlot?.classList.remove('activated');flashedSlot=null;}}
 updateLighting();
 updateRoom(dt,cam);
 const touching=scorch(dt,props.blade);
 if(dt>0)audio.contact(touching);
 const focus=clamp((zoom-8)/16,0,.8);
 const target=new V(player.position.x*(1-focus),.65,player.position.z*(1-focus));cam.target.copyFrom(B.Vector3.Lerp(cam.target,target,1-Math.exp(-dt*12)));cam.radius+=(zoom-cam.radius)*(1-Math.exp(-dt*12));last+=dt;if(last>.25){$('fps').textContent=Math.round(engine.getFps())+' FPS';last=0;}
});
window.addEventListener('resize',()=>engine.resize());$('backend').textContent='WebGL '+engine.webGLVersion;let timer,ready=false;
await stage(91);
const hidden=[david.root,starlight,props.can,props.bat].filter(node=>node&&!node.isEnabled());
for(const node of hidden)node.setEnabled(true);
try{
 await new Promise((resolve,reject)=>{
  const draw=()=>{
   if(ready){scene.render();return;}
   try{scene.render();}catch(error){engine.stopRenderLoop(draw);reject(error);}
  };
  timer=setTimeout(()=>reject(new Error(shaderError?
   'Grafická karta nedokončila přípravu shaderu. '+shaderError:
   'Scéna není po 45 sekundách připravena. Obnov stránku klávesami Ctrl + F5.')),45000);
  engine.runRenderLoop(draw);
  scene.whenReadyAsync().then(async()=>{
   await stage(96);
   for(const node of hidden)node.setEnabled(false);
   await new Promise(done=>scene.onAfterRenderObservable.addOnce(done));
   resolve();
  }).catch(reject);
 });
}catch(error){engine.stopRenderLoop();scene.dispose();engine.dispose();throw error;}
finally{clearTimeout(timer);}
ready=true;
}
