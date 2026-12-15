import {propGrip} from './hero-rig-animation.js';

// Small local studio reflection for the prop only. No scene-wide IBL changes.
function silverSky(B,scene){
 const size=64,faces=[];
 for(let face=0;face<6;face++){
  const pixels=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++){
   const u=2*(i%size+.5)/size-1,v=2*(Math.floor(i/size)+.5)/size-1;
   const [x,y,z]=[[1,-v,-u],[-1,-v,u],[u,1,v],[u,-1,-v],[u,-v,1],[-u,-v,-1]][face];
   const r=Math.hypot(x,y,z),h=y/r;
   const band=(d,width)=>Math.exp(-((d/width)**2));
   const sky=.17+.32*Math.max(0,h)+.53*band(h-.22,.085);
   const cold=band((x+.48*z)/r-.23,.095),warm=.68*band(h+.38,.08);
   const rgb=[sky*.74+cold*.68+warm,sky*.89+cold*.88+warm*.73,sky+cold+warm*.41];
   pixels.set([...rgb.map(c=>Math.round(255*Math.min(1,c))),255],4*i);
  }
  faces.push(pixels);
 }
 const cube=new B.RawCubeTexture(scene,faces,size,B.Constants.TEXTUREFORMAT_RGBA,B.Constants.TEXTURETYPE_UNSIGNED_BYTE,true,false,B.Texture.TRILINEAR_SAMPLINGMODE);
 cube.gammaSpace=false;
 cube.name='Starlight reflections';
 return cube;
}

export async function mountStarlight(B,scene,hero,shadows,source=new URL('assets/props/starlight.glb',document.baseURI).href){
 if(hero?.animation.mode!=='procedural')return null;
 const hand=hero.container.skeletons.flatMap(s=>s.bones).find(b=>b.name==='hand_r')?.getTransformNode();
 if(!hand)return null;
 let asset,reflection;
 try{
  asset=await B.LoadAssetContainerAsync(source,scene,{pluginExtension:'.glb'});
  const root=asset.meshes.find(m=>!m.parent);
  if(!root||!asset.meshes.some(m=>m.getTotalVertices()))throw Error('Missing prop geometry');
  asset.addAllToScene();
  // The hero already applies the glTF coordinate conversion above the hand.
  root.parent=hand;
  root.scaling.setAll(1);
  root.position.set(...propGrip.t);
  root.rotationQuaternion=new B.Quaternion(...propGrip.q);
  if(!(scene.getEngine() instanceof B.NullEngine)){
   try{reflection=silverSky(B,scene);}catch(error){console.warn('Using direct lighting',error);}
  }
  for(const mat of asset.materials){
   if(reflection&&mat.metallic>.3){mat.reflectionTexture=reflection;mat.environmentIntensity=1.4;}
  }
  for(const mesh of asset.meshes){
   mesh.isPickable=false;
   if(mesh.getTotalVertices()){mesh.receiveShadows=true;shadows.addShadowCaster(mesh,false);}
  }
  root.onDisposeObservable.addOnce(()=>reflection?.dispose());
  return root;
 }catch(error){
  asset?.dispose();reflection?.dispose();
  console.warn('Starlight unavailable',error);
  return null;
 }
}


