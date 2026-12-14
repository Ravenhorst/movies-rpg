/* RPG rendering sandbox — Babylon.js 8.0.0 */
import { makeNavigator } from "./navigation.js";
import { bindMouseInput } from "./mouse-input.js";
import { createPlayerMotion } from "./player-motion.js";
import { createCombat, hotbarSlot } from "./combat.js";
export async function startGame(B){
'use strict';
const V=B.Vector3, C=B.Color3, canvas=document.getElementById('view');
const $=id=>document.getElementById(id);
try{
const engine=new B.Engine(canvas,true,{preserveDrawingBuffer:false,stencil:true,adaptToDeviceRatio:true});
const scene=new B.Scene(engine); scene.clearColor=new B.Color4(.39,.48,.56,1); scene.fogMode=B.Scene.FOGMODE_EXP2; scene.fogDensity=.012;scene.fogColor=new C(.39,.48,.56);
let seed=7251; const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const rand=(a,b)=>a+(b-a)*rnd();const color=(h)=>C.FromHexString(h);
const hemi=new B.HemisphericLight('sky',new V(0,1,0),scene);hemi.intensity=.7;hemi.diffuse=color('#c3ddff');hemi.groundColor=color('#584d42');
const sun=new B.DirectionalLight('sun',new V(-.65,-1,.45),scene);sun.position=new V(22,35,-20);sun.intensity=2.1;sun.diffuse=color('#ffe2bb');sun.autoCalcShadowZBounds=true;
const shadows=new B.ShadowGenerator(2048,sun);shadows.usePercentageCloserFiltering=true;shadows.filteringQuality=B.ShadowGenerator.QUALITY_HIGH;shadows.bias=.00045;shadows.normalBias=.025;shadows.darkness=.24;
const cam=new B.ArcRotateCamera('camera',-Math.PI/2.5,.69,12,new V(0,.65,0),scene);cam.minZ=.08;cam.maxZ=160;cam.fov=.72;scene.activeCamera=cam;
const pipe=new B.DefaultRenderingPipeline('post',true,scene,[cam]);pipe.fxaaEnabled=true;pipe.bloomEnabled=true;pipe.bloomThreshold=.85;pipe.bloomWeight=.15;pipe.bloomKernel=48;pipe.imageProcessingEnabled=true;
scene.imageProcessingConfiguration.toneMappingEnabled=true;scene.imageProcessingConfiguration.toneMappingType=B.ImageProcessingConfiguration.TONEMAPPING_ACES;scene.imageProcessingConfiguration.exposure=1.1;scene.imageProcessingConfiguration.contrast=1.12;
// Original procedural material textures, no remote assets.
function tex(name,base,kind){const t=new B.DynamicTexture(name,{width:512,height:512},scene,true);const g=t.getContext();g.fillStyle=base;g.fillRect(0,0,512,512);for(let i=0;i<18000;i++){let x=rnd()*512,y=rnd()*512;g.fillStyle=rnd()<.5?`rgba(0,0,0,${rand(.03,.17)})`:`rgba(255,255,255,${rand(.03,.12)})`;g.fillRect(x,y,rand(1,5),rand(1,4));}if(kind==='stone'){for(let y=0;y<512;y+=128){let off=(y/128%2)*128;for(let x=-256+off;x<512;x+=256){g.strokeStyle='rgba(20,25,29,.48)';g.lineWidth=4;g.strokeRect(x+2,y+2,252,124);g.strokeStyle='rgba(255,255,255,.13)';g.lineWidth=2;g.strokeRect(x+6,y+6,244,116);}}}if(kind==='metal'){for(let i=0;i<1000;i++){g.strokeStyle=`rgba(255,255,255,${rand(.01,.08)})`;let x=rnd()*512,y=rnd()*512;g.beginPath();g.moveTo(x,y);g.lineTo(x+rand(5,90),y+rand(-1,1));g.stroke();}}if(kind==='ground'){for(let i=0;i<1000;i++){let x=rnd()*512,y=rnd()*512;g.fillStyle='rgba(31,35,28,.12)';g.beginPath();g.ellipse(x,y,rand(1,8),rand(1,4),rnd()*6,0,Math.PI*2);g.fill();}}t.update();return t;}
function mat(n,h,rough=.8,metal=0,kind=null){const m=new B.PBRMaterial(n,scene);m.albedoColor=color(h);m.roughness=rough;m.metallic=metal;m.environmentIntensity=.65;m.maxSimultaneousLights=8;if(kind){m.albedoTexture=tex(n+' texture',h,kind);m.albedoColor=C.White();}return m;}
function emissive(n,h,p=1){let m=mat(n,h,.45,0);m.emissiveColor=color(h).scale(p);return m;}
const M={ground:mat('gravel','#74776e',.96,0,'ground'),stone:mat('masonry','#858a89',.91,0,'stone'),slab:mat('concrete','#959b99',.88,0,'ground'),dark:mat('dark steel','#353e46',.52,.38,'metal'),steel:mat('brushed steel','#78828a',.44,.55,'metal'),rust:mat('oxide','#8d5741',.84,.12,'metal'),wood:mat('wood','#6d5440',.91,0,'ground'),leaf:mat('foliage','#5b7752',.93),leaf2:mat('foliage 2','#82936b',.95),cloth:mat('jacket','#344f64',.94),pants:mat('trousers','#343b40',.94),leather:mat('leather','#40382f',.78),skin:mat('skin','#bc8e70',.72),hair:mat('hair','#362d28',.92),lamp:emissive('warm lamp','#ffbe72',3),blue:emissive('cool lamp','#70c6ff',2)};
const colliders=[];const shadowMeshes=[];
function mesh(n,m,x,y,z,material,parent=null,shadow=true){m.name=n;m.position.set(x,y,z);m.material=material;if(parent)m.parent=parent;m.receiveShadows=true;if(shadow){shadows.addShadowCaster(m);shadowMeshes.push(m)}return m;}
function box(n,x,y,z,w,h,d,m,parent=null,shadow=true){return mesh(n,B.MeshBuilder.CreateBox(n,{width:w,height:h,depth:d},scene),x,y,z,m,parent,shadow)}
function cyl(n,x,y,z,d,h,m,parent=null,top=d,segments=16){return mesh(n,B.MeshBuilder.CreateCylinder(n,{diameterBottom:d,diameterTop:top,height:h,tessellation:segments},scene),x,y,z,m,parent)}
function sph(n,x,y,z,w,h,d,m,parent=null,segments=12){const s=mesh(n,B.MeshBuilder.CreateSphere(n,{diameter:1,segments},scene),x,y,z,m,parent);s.scaling.set(w,h,d);return s;}
function solid(x,z,w,d){colliders.push({x,z,w,d});}
const floor=B.MeshBuilder.CreateGround('terrain',{width:90,height:90,subdivisions:1},scene);floor.material=M.ground;floor.receiveShadows=true;M.ground.albedoTexture.uScale=24;M.ground.albedoTexture.vScale=24;
// Neutral courtyard: surface detail, depth, mixed materials and modular architecture.
for(let x=-12;x<=12;x+=2)for(let z=-12;z<=12;z+=2){if(Math.abs(x)>8&&Math.abs(z)>8)continue;const s=box('paving',x,-.06,z,1.96,.14,1.96,(Math.abs(x)<=2||Math.abs(z)<=2)?M.slab:M.stone,null,false);s.rotation.y=(rnd()>.5?Math.PI:0);}
function wall(x,z,w,d,h=4){box('wall',x,h/2,z,w,h,d,M.stone);box('wall plinth',x,.23,z,w+.14,.45,d+.14,M.slab);box('coping',x,h+.07,z,w+.25,.22,d+.25,M.dark);solid(x,z,w,d);}
wall(0,12,24,.65);wall(-12,3,.65,18);wall(12,5,.65,14);wall(-7,-12,10,.65);wall(7,-12,10,.65);
for(let x=-11;x<=11;x+=4.4){box('pier',x,2.1,11.55,.65,4.2,.9,M.slab);box('pier cap',x,4.28,11.55,.93,.22,1.15,M.dark);}
// Central gateway and steel shelter.
for(let x of [-2.7,2.7]){box('gate pier',x,2.5,-12,1.05,5,1.35,M.stone);box('gate cap',x,5.08,-12,1.35,.3,1.65,M.dark);solid(x,-12,1.05,1.35);}
box('gate lintel',0,4.65,-12,5.5,.65,1.15,M.dark);box('gate light',0,4.29,-11.45,3.8,.075,.09,M.blue);
function shelter(x,z){for(let dx of [-2.5,2.5])for(let dz of [-1.6,1.6]){box('shelter pillar',x+dx,1.65,z+dz,.19,3.3,.19,M.steel);solid(x+dx,z+dz,.24,.24);}box('shelter roof',x,3.35,z,5.5,.22,3.8,M.dark);for(let i=-2;i<=2;i++){box('roof rib',x+i,3.51,z,.065,.09,3.85,M.steel);}box('shelter back',x,1.4,z+1.6,5,.22,.2,M.steel);solid(x,z+1.6,5,.2);box('light strip',x,3.19,z,3.7,.08,.13,M.blue);}
shelter(-7,7);
function crate(x,z,size=1){const y=size*.5;box('crate',x,y,z,size,size,size,M.wood);for(let dx of [-.43,.43])for(let dz of [-.43,.43])box('crate corner',x+dx*size,y,z+dz*size,.12*size,size*1.03,.12*size,M.dark);for(let dz of [-.505,.505])for(let dy of [-.33,.33])box('crate trim',x,y+dy*size,z+dz*size,size,.12*size,.06*size,M.steel);solid(x,z,size,size);}
crate(-7,6,1.1);crate(-8.3,6,.9);crate(8,8,1.2);crate(9.4,8,1);crate(8.8,9.3,.8);
function barrel(x,z){cyl('drum',x,.55,z,.66,1.1,M.rust);for(let y of [.09,.35,.76,1.02])cyl('drum rim',x,y,z,.7,.055,M.dark);cyl('drum lid',x,1.11,z,.58,.035,M.steel);solid(x,z,.67,.67);}
barrel(7,8);barrel(7.5,9);barrel(-9,-7);
const lamps=[];function lamp(x,z){cyl('lamp base',x,.1,z,.55,.2,M.slab);cyl('lamp pole',x,1.75,z,.12,3.5,M.dark);box('lamp head',x,3.5,z,.7,.2,.45,M.dark);box('diffuser',x,3.37,z,.58,.08,.32,M.lamp);const l=new B.PointLight('lamp light',new V(x,3.22,z),scene);l.diffuse=color('#ffbf7e');l.range=9;l.intensity=2.1;lamps.push(l);solid(x,z,.5,.5);}
for(const p of [[-5,-7],[5,-7],[-5,8],[5,8]])lamp(...p);
function planter(x,z){box('planter',x,.32,z,2.1,.64,2.1,M.slab);box('soil',x,.66,z,1.86,.06,1.86,M.ground);solid(x,z,2.1,2.1);cyl('tree trunk',x,1.65,z,.25,2,M.wood,null,.12,9);for(let i=0;i<14;i++){const a=i*2.399;const r=rand(.2,1);const y=rand(2.4,3.8);sph('tree crown',x+Math.cos(a)*r,y,z+Math.sin(a)*r,rand(.85,1.5),rand(.8,1.35),rand(.85,1.5),i%3?M.leaf:M.leaf2,null,9);}}
planter(-8,-3);planter(8,-3);planter(-8,2);planter(8,2);
// Distant silhouettes and ground dressing provide context without defining the RPG world.
for(let i=0;i<20;i++){let x=rand(-36,36),z=rand(18,38),h=rand(3,14);box('distant structure',x,h/2,z,rand(3,7),h,rand(3,7),i%2?M.stone:M.dark,null,false);}
for(let i=0;i<80;i++){const x=rand(-18,18),z=rand(-18,18);if(Math.abs(x)<11&&Math.abs(z)<11)continue;let r=rand(.06,.27);const s=sph('loose stone',x,r*.25,z,r*2,r*.65,r*1.5,i%2?M.stone:M.slab,null,6);s.rotation.y=rand(0,6);}
// Articulated neutral humanoid placeholder, with proportions closer to a human than a tycoon pawn.
const player=new B.TransformNode('player',scene);player.position.set(0,0,0);
function joint(name,x,y,z,parent){const p=new B.TransformNode(name,scene);p.parent=parent;p.position.set(x,y,z);return p;}
const torso=joint('torso',0,0,0,player);sph('pelvis',0,.91,0,.39,.29,.26,M.pants,torso);sph('chest',0,1.24,0,.49,.59,.29,M.cloth,torso);sph('abdomen',0,1.02,0,.39,.29,.25,M.cloth,torso);cyl('neck',0,1.52,0,.13,.16,M.skin,torso);sph('head',0,1.69,0,.24,.32,.25,M.skin,torso,20);sph('hair',0,1.78,-.025,.249,.18,.25,M.hair,torso,18);sph('nose',0,1.67,.128,.05,.055,.05,M.skin,torso);for(let s of [-1,1]){sph('ear',s*.122,1.68,0,.047,.09,.055,M.skin,torso);sph('eye',s*.043,1.70,.117,.035,.02,.012,M.hair,torso,8);}box('belt',0,.99,0,.38,.075,.28,M.leather,torso);box('buckle',0,.99,.148,.085,.055,.025,M.steel,torso);box('backpack',0,1.25,-.18,.34,.4,.18,M.leather,torso);box('pack flap',0,1.4,-.275,.31,.12,.045,M.dark,torso);
const arms=[],legs=[];for(let s of [-1,1]){let a=joint('shoulder',s*.235,1.44,0,torso);sph('upper arm',s*.035,-.15,0,.17,.34,.17,M.cloth,a);let e=joint('elbow',s*.045,-.30,0,a);sph('forearm',0,-.13,0,.14,.29,.14,M.cloth,e);sph('hand',0,-.29,0,.105,.15,.1,M.skin,e);arms.push({a,e,s});let h=joint('hip',s*.107,.9,0,player);sph('thigh',0,-.205,0,.195,.46,.205,M.pants,h);let k=joint('knee',0,-.42,0,h);sph('shin',0,-.19,0,.155,.43,.16,M.pants,k);box('boot',0,-.40,.045,.18,.16,.29,M.leather,k);box('sole',0,-.474,.045,.19,.035,.30,M.dark,k);legs.push({h,k,s});}
// A temporary physical sword attached to the right hand, not a combat system.
const sword=joint('sword grip',0,-.29,0,arms.find(a=>a.s===1).e);
const bladeMat=mat('sword polished metal','#c7d7e3',.28,.65);
box('sword grip',0,0,0,.065,.19,.065,M.leather,sword);
box('sword crossguard',0,-.10,0,.23,.055,.09,M.steel,sword);
box('sword blade',0,-.45,0,.095,.66,.035,bladeMat,sword);
const tip=box('sword tip',0,-.80,0,.067,.067,.035,bladeMat,sword);tip.rotation.z=Math.PI/4;
// A short stylized sweep, shown only during the active part of the animation.
const arcMat=new B.StandardMaterial('slash effect',scene);arcMat.diffuseColor=color('#e1eaff');arcMat.emissiveColor=color('#b4cfff');arcMat.disableLighting=true;arcMat.backFaceCulling=false;arcMat.alpha=.65;
const sweep=new B.Mesh('sword sweep',scene);sweep.parent=player;sweep.isPickable=false;sweep.material=arcMat;
const verts=[],indices=[];for(let i=0;i<=24;i++){let a=-1.05+i/24*2.1;for(const r of [1.05,1.50])verts.push(Math.sin(a)*r,1.1,Math.cos(a)*r);if(i<24){let j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}}const vd=new B.VertexData();vd.positions=verts;vd.indices=indices;const normals=[];B.VertexData.ComputeNormals(verts,indices,normals);vd.normals=normals;vd.applyToMesh(sweep);sweep.setEnabled(false);
// Three non-aggressive practice targets. No AI, loot or character statistics.
const spawnPoints=[{x:-2.7,z:3.1},{x:2.7,z:3.1},{x:0,z:-4.3}];
const enemyCloth=mat('practice target jacket','#8e3535',.9);
const enemyMeshes=spawnPoints.map((p,i)=>{
 const root=new B.TransformNode('practice target '+(i+1),scene);root.position.set(p.x,0,p.z);root.rotation.y=Math.atan2(-p.x,-p.z);
 sph('target chest',0,1.22,0,.49,.59,.29,enemyCloth,root);sph('target pelvis',0,.91,0,.39,.29,.26,M.pants,root);
 cyl('target neck',0,1.52,0,.13,.16,M.skin,root);sph('target head',0,1.69,0,.25,.32,.25,M.skin,root,16);sph('target hair',0,1.78,-.025,.26,.18,.25,M.hair,root,16);
 for(const sign of [-1,1]){sph('target arm',sign*.29,1.17,0,.17,.55,.18,enemyCloth,root);sph('target hand',sign*.29,.84,0,.11,.15,.11,M.skin,root);sph('target leg',sign*.11,.48,0,.19,.82,.19,M.pants,root);box('target boot',sign*.11,.10,.045,.19,.18,.30,M.leather,root);}
 return root;
});
const fireCore=emissive('fireball core','#ffe2a1',4),fireOuter=emissive('fireball outer','#ff660f',2.4),fireTail=emissive('fireball embers','#ff3d08',2);
const fireVisuals=new Map();
function fireVisual(p,action){
 if(action==='spawn'){
  const root=new B.TransformNode('fireball',scene);root.rotation.y=Math.atan2(p.dx,p.dz);
  for(const [name,z,size,material] of [['core',.03,.22,fireCore],['flame',-.09,.33,fireOuter],['tail',-.30,.21,fireTail],['ember',-.48,.11,fireOuter]]){
   const m=B.MeshBuilder.CreateSphere('fireball '+name,{diameter:size,segments:12},scene);m.parent=root;m.position.z=z;m.material=material;m.isPickable=false;
  }
  fireVisuals.set(p,root);root.position.set(p.x,1.1,p.z);
 }else if(action==='move'){fireVisuals.get(p)?.position.set(p.x,1.1,p.z);}
 else{fireVisuals.get(p)?.dispose();fireVisuals.delete(p);}
}
const combat=createCombat({spawnPoints,colliders,onEnemyChange:e=>enemyMeshes[e.id].setEnabled(e.alive),onProjectileChange:fireVisual});
let night=false,phase=0,last=0,walk=0,zoom=12,playerYaw=0;
const hotbarButtons=[...document.querySelectorAll('#hotbar button')];
let hotbarFlash=0,flashedSlot=null;
function useSlot(slot){
 if(flashedSlot)flashedSlot.classList.remove('activated');
 flashedSlot=hotbarButtons[slot-1];flashedSlot?.classList.add('activated');hotbarFlash=.20;
 if(slot===1)combat.cast(player.position,pickGround(),playerYaw);
}
for(const button of hotbarButtons)button.addEventListener('click',()=>{useSlot(Number(button.dataset.slot));canvas.focus({preventScroll:true});});
let cursor=null;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function blocked(x,z){if(Math.abs(x)>17||Math.abs(z)>17)return true;const r=.32;return colliders.some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r);}
const nav=makeNavigator(blocked);
function pickGround(){if(!cursor)return null;const rect=canvas.getBoundingClientRect();const x=cursor.x-rect.left,y=cursor.y-rect.top;if(x<0||y<0||x>rect.width||y>rect.height)return null;const ray=scene.createPickingRay(x,y,B.Matrix.Identity(),cam);if(Math.abs(ray.direction.y)<1e-6)return null;const t=-ray.origin.y/ray.direction.y;if(t<0)return null;const p=ray.origin.add(ray.direction.scale(t));return {x:clamp(p.x,-17,17),z:clamp(p.z,-17,17)};}
const motion=createPlayerMotion({position:player.position,pickGround,findRoute:(from,to)=>nav.find(from,to),blocked});
function updateCursor(e){cursor={x:e.clientX,y:e.clientY};}
function setLight(){night=!night;scene.clearColor=night?new B.Color4(.055,.078,.13,1):new B.Color4(.39,.48,.56,1);scene.fogColor=night?new C(.055,.078,.13):new C(.39,.48,.56);sun.intensity=night?.22:2.1;sun.diffuse=color(night?'#819dff':'#ffe2bb');hemi.intensity=night?.25:.7;for(let l of lamps)l.intensity=night?12:2.1;scene.imageProcessingConfiguration.exposure=night?1.38:1.1;}
function fullscreen(){if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{});}
window.addEventListener('keydown',e=>{
 if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target?.isContentEditable)return;
 const slot=hotbarSlot(e);
 if(slot!==null){e.preventDefault();if(!e.repeat&&$('loading').hidden)useSlot(slot);return;}
 if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
 const k=e.key.toLowerCase();if(k==='l')setLight();if(k==='f')fullscreen();
});
function clearInput(){motion.reset();cursor=null;}
bindMouseInput(canvas, {
 onCursor:updateCursor,
 onButtons:motion.onButtons,
 onReset:clearInput
});
canvas.addEventListener('wheel',e=>{e.preventDefault();const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);zoom=clamp(zoom*Math.exp(delta*.0013),6,23);},{passive:false});
$('light').onclick=()=>{setLight();canvas.focus()};$('quality').onchange=e=>{let q=e.target.value;engine.setHardwareScalingLevel(q==='high'?1:q==='medium'?1.35:1.85);pipe.bloomEnabled=q!=='low';shadows.filteringQuality=q==='high'?B.ShadowGenerator.QUALITY_HIGH:B.ShadowGenerator.QUALITY_LOW;canvas.focus()};
scene.onBeforeRenderObservable.add(()=>{
 const dt=Math.min(.05,engine.getDeltaTime()/1000);
 const {moved,yaw,attackTime,attackOffset}=motion.update(dt);
 playerYaw=yaw;player.rotation.y=yaw;const moving=moved>.0001;if(moving)phase+=moved*3.1;walk+=(Number(moving)-walk)*Math.min(1,dt*12);const stride=.55*walk;
 for(const {h,k,s} of legs){const wave=Math.sin(phase)*s;h.rotation.x=wave*stride;k.rotation.x=Math.max(0,-wave)*.52*walk;}
 for(const {a,e,s} of arms){a.rotation.set(-Math.sin(phase)*s*stride*.85,0,s*.07);e.rotation.x=-.16-.22*walk;}
 torso.rotation.y=0;torso.position.y=Math.abs(Math.sin(phase))*.035*walk;sweep.setEnabled(false);
 const right=arms.find(a=>a.s===1);right.a.rotation.x=-.35-Math.sin(phase)*stride*.25;right.e.rotation.x=-.35;
 if(attackTime>=0){const t=attackTime;let swing;if(t<.15)swing=-.9*t/.15;else if(t<.34)swing=-.9+2.05*(t-.15)/.19;else swing=1.15*(1-clamp((t-.34)/.23,0,1));const lift=t<.15?t/.15:t<.34?1:1-clamp((t-.34)/.23,0,1);right.a.rotation.set(-.35-1.10*lift,swing,.12+.23*lift);right.e.rotation.x=-.35-.35*lift;torso.rotation.y=attackOffset+swing*.28;if(t>=.15&&t<.36){sweep.setEnabled(true);sweep.rotation.y=attackOffset+swing*.3;arcMat.alpha=.42*(1-(t-.15)/.21);combat.slash(player.position,yaw+sweep.rotation.y);}}
 combat.update(dt,player.position);
 if(hotbarFlash>0){hotbarFlash-=dt;if(hotbarFlash<=0){flashedSlot?.classList.remove('activated');flashedSlot=null;}}
 const target=player.position.add(new V(0,.65,0));cam.target.copyFrom(B.Vector3.Lerp(cam.target,target,1-Math.exp(-dt*12)));cam.radius+=(zoom-cam.radius)*(1-Math.exp(-dt*12));last+=dt;if(last>.25){$('fps').textContent=Math.round(engine.getFps())+' FPS';last=0;}
});
window.addEventListener('resize',()=>engine.resize());$('backend').textContent='WebGL '+engine.webGLVersion;engine.runRenderLoop(()=>scene.render());await scene.whenReadyAsync();$('loading').hidden=true;canvas.focus();
}catch(err){console.error(err);$('loadtitle').textContent='Chyba při spuštění 3D scény';$('loadtext').textContent=String(err?.message||err);}
}
