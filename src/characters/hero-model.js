import {proceduralRigController} from './hero-rig-animation.js';
// Runtime adapter for the approved, locally exported Blender character.
// Gameplay is independent of the model and of the presence of animation clips.
export const HERO_DIRECTORY = 'assets/characters/civilian-male/';
export const DEFAULT_HERO_CONFIG = Object.freeze({height:1.82,yawDegrees:0,clips:{}});
export function heroConfig(raw={}) {
  const height=Number(raw?.height), yaw=Number(raw?.yawDegrees);
  return {height:Number.isFinite(height)&&height>=1&&height<=3?height:1.82,
    yawDegrees:Number.isFinite(yaw)?yaw:0,
    clips:raw?.clips&&typeof raw.clips==='object'?raw.clips:{}};
}
const aliases={idle:['idle','stand','standing','rest'],walk:['walk','walking','walkforward','run','running'],slash:['slash','attack','swordattack','swordslash','melee'],cast:['cast','fireball','spellcast','casting']};
const normalize=name=>String(name).toLowerCase().replace(/[^a-z0-9]/g,'');
export function resolveClips(groups,config={}) {
  const result={};
  for(const [role,names] of Object.entries(aliases)) {
    const explicit=config.clips?.[role];
    if(typeof explicit==='string') {result[role]=groups.find(g=>g.name===explicit);continue;}
    result[role]=groups.find(g=>names.includes(normalize(g.name))) ?? groups.find(g=>names.some(n=>normalize(g.name).endsWith(n)));
  }
  return result;
}
export function animationController(groups,config={}) {
  const clips=resolveClips(groups,config);
  for(const group of groups) group.stop();
  let active=null, activeRole=null;
  return {clips,update({moving,attackTime=-1,castTime=-1}) {
    // Full-body clips are exclusive; movement and damage logic are NOT.
    const role=attackTime>=0&&clips.slash?'slash':castTime>=0&&clips.cast?'cast':moving&&clips.walk?'walk':clips.idle?'idle':null;
    if(role===activeRole)return;
    active?.stop();activeRole=role;active=role?clips[role]:null;
    if(active)active.start(role==='idle'||role==='walk');
  },stop(){active?.stop();active=null;activeRole=null;}};
}
export function placement(bounds,height) {
  const {min,max}=bounds;
  if(![min.x,min.y,min.z,max.x,max.y,max.z].every(Number.isFinite)||max.y-min.y<1e-5)throw new Error('Invalid character bounds');
  const scale=height/(max.y-min.y);
  return {scale,x:-(min.x+max.x)*.5*scale,y:-min.y*scale,z:-(min.z+max.z)*.5*scale};
}
export async function readHeroConfig(base,fetcher=globalThis.fetch) {
  try {const response=await fetcher(new URL('hero.config.json',base));if(response.ok)return heroConfig(await response.json());}catch(error){console.warn('Hero config unavailable:',error);}
  return heroConfig();
}
export async function loadApprovedHero(B,scene,player,shadows,{base=new URL(HERO_DIRECTORY,document.baseURI),load=B.SceneLoader.LoadAssetContainerAsync.bind(B.SceneLoader),fetcher=globalThis.fetch,copyCount=0,onProgress,filename='hero.glb',config:settings}={}) {
  let container, pivot, offset, roots=[];const casters=[],copies=[];
  const previousCamera=scene.activeCamera;
  try {
    const config=settings??await readHeroConfig(base,fetcher);
    // Import self-contained GLB. Keep it detached until validation succeeds.
    container=await load(base.href,filename,scene,onProgress,'.glb');
    const meshes=container.meshes.filter(m=>m.getTotalVertices()>0);
    if(!meshes.length)throw new Error('GLB contains no visible mesh geometry');
    // A character export should not replace scene cameras or lights.
    if(container.cameras.length||container.lights.length)throw new Error('GLB must contain only character assets (no cameras or lights)');
    let animation=animationController(container.animationGroups,config);
    // Clone while the GLB hierarchy is still detached, in its rest pose and
    // before any player-only equipment is mounted. Babylon remaps linked bones.
    if(!container.animationGroups.length){
      for(let i=0;i<copyCount;i++){
        copies.push(container.instantiateModelsToScene(n=>'enemy'+i+':'+n,false,{doNotInstantiate:true}));
      }
    }
    container.addAllToScene();
    roots=[...new Set([...container.meshes,...container.transformNodes])].filter(n=>!n.parent);
    if(!roots.length)throw new Error('GLB has no root nodes');
    pivot=new B.TransformNode('hero:approved:yaw',scene);
    offset=new B.TransformNode('hero:approved:fit',scene);offset.parent=pivot;
    // Retain glTF root conversion and all internal skeleton/mesh transforms.
    for(const node of roots)node.parent=offset;
    const min=new B.Vector3(Infinity,Infinity,Infinity),max=new B.Vector3(-Infinity,-Infinity,-Infinity);
    for(const mesh of meshes){
      mesh.computeWorldMatrix(true);const box=mesh.getBoundingInfo().boundingBox;
      min.minimizeInPlace(box.minimumWorld);max.maximizeInPlace(box.maximumWorld);
    }
    const fit=placement({min,max},config.height);
    offset.scaling.setAll(fit.scale);offset.position.set(fit.x,fit.y,fit.z);
    pivot.rotation.y=config.yawDegrees*Math.PI/180;pivot.parent=player;
    for(const mesh of meshes){mesh.isPickable=false;mesh.receiveShadows=true;shadows.addShadowCaster(mesh);casters.push(mesh);}
    scene.activeCamera=previousCamera;
    // Use original rig-specific motion for the animation-free export. Imported
    // clips retain priority if a future export supplies its own animation.
    if(!container.animationGroups.length)animation=proceduralRigController(container,{...config,fitScale:fit.scale})??animation;
    animation.update({moving:false});
    console.info('Approved GLB loaded:',filename,{meshes:meshes.length,skeletons:container.skeletons.map(s=>s.name),animations:container.animationGroups.map(g=>g.name),mode:animation.mode??"imported/static",clips:Object.keys(animation.clips).filter(k=>animation.clips[k])});
    return {animation,container,pivot,config,fit:offset,copies};
  }catch(error){
    for(const copy of copies)copy.dispose();
    for(const mesh of casters)shadows.removeShadowCaster(mesh);
    // Detach imported roots before disposing wrapper nodes and container.
    if(container&&offset)for(const node of roots)if(node.parent===offset)node.parent=null;
    if(container){container.removeAllFromScene();container.dispose();}
    pivot?.dispose();scene.activeCamera=previousCamera;
    console.warn('Character unavailable; using procedural fallback.',filename,error);
    return null;
  }
}
