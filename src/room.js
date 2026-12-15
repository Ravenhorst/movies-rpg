import {createFire} from './fire.js';

// Register the global lights first so the WebGL material light budget
// always includes the hearth, even when the blade is lit.
export const roomLightLimit=7;
export const torchLayers=(x,z)=>(x>0?2:8)|(z>0?1:4);
export const halfRoom=7;
export const walkLimit=halfRoom-.58;
export function isBlocked(colliders,x,z){
 if(Math.abs(x)>walkLimit||Math.abs(z)>walkLimit)return true;
 return colliders.some(b=>Math.abs(x-b.x)<b.w/2+.32&&Math.abs(z-b.z)<b.d/2+.32);
}
export function roomColliders(){
 const blocks=[{x:0,z:0,w:2.55,d:2.55}];
 for(const sign of [-1,1]){
  blocks.push({x:0,z:sign*7.25,w:15,d:.68},{x:sign*7.25,z:0,w:.68,d:15});
  for(const p of [-6.65,-2.33,2.33,6.65]){
   blocks.push({x:p,z:sign*6.82,w:1,d:.85},{x:sign*6.82,z:p,w:.85,d:1});
  }
 }
 return blocks;
}

// Seamless ashlar. The same height field drives colour and tangent normals.
function stone(B,scene,mat,random,floor){
 const n=512,field=new Float32Array(n*n),shade=new Float32Array(n*n);
 const at=(x,y)=>(x&511)+((y&511)<<9);
 const layers=[];
 for(let cells=4;cells<=256;cells*=2){
  const grid=Float32Array.from({length:cells*cells},()=>random()-.5);
  const get=(x,y)=>grid[(x%cells)+(y%cells)*cells];
  layers.push((x,y)=>{
   x*=cells/n;y*=cells/n;
   const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
   return (1-v)*((1-u)*get(i,j)+u*get(i+1,j))+v*((1-u)*get(i,j+1)+u*get(i+1,j+1));
  });
 }
 const rows=floor?4:8;
 for(let row=0;row<rows;row++){
  const h=n/rows,offset=row%2?54:0;
  let left=0;
  for(let col=0;col<4;col++){
   const right=col===3?n:128*(col+1)+Math.floor((random()-.5)*(floor?10:48));
   const tint=.8+.36*random();
   for(let j=0;j<h;j++)for(let i=left;i<right;i++){
    const x=(i+offset)%n,y=row*h+j,k=at(x,y);
    let rough=0;
    for(let a=0;a<layers.length;a++)rough+=layers[a](x,y)/(1+a*.42);
    const edgeX=Math.min(i-left,right-i-1),edgeY=Math.min(j,h-1-j);
    const dist=Math.min(edgeX,edgeY,(edgeX+edgeY)*.68-1.6)+rough*2.7;
    const lip=Math.max(0,Math.min(1,(dist-.5)/4));
    field[k]=lip*2.4+rough*.68+random()*.22;
    shade[k]=tint*(.27+.73*lip)*(.95+rough*.27+random()*.09);
   }
   left=right;
  }
 }
 const m=mat(floor?'slate flagstones':'hewn basalt','#ffffff',.87);
 for(const normal of [false,true]){
  const tex=new B.DynamicTexture(normal?'stone relief':'stone colour',n,scene,true);
  const ctx=tex.getContext(),pixels=ctx.createImageData(n,n),data=pixels.data;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const k=at(x,y),i=k*4;
   if(normal){
    const u=field[at(x-1,y)]-field[at(x+1,y)],v=field[at(x,y+1)]-field[at(x,y-1)];
    const f=127/Math.hypot(u,v,1.4);
    data[i]=128+u*f;data[i+1]=128+v*f;data[i+2]=128+1.4*f;
   }else{
    const c=shade[k]*(floor?83:127);
    data[i]=c*.94;data[i+1]=c*.96;data[i+2]=c*1.03;
   }
   data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);tex.update();
  tex.wrapU=tex.wrapV=B.Texture.WRAP_ADDRESSMODE;
  tex.uScale=floor?2:3.5;tex.vScale=floor?2:1;
  if(normal){tex.gammaSpace=false;m.bumpTexture=tex;}else m.albedoTexture=tex;
 }
 return m;
}

export function buildRoom(B,scene,mat,random){
 const V=B.Vector3,wall=stone(B,scene,mat,random,false),slate=stone(B,scene,mat,random,true);
 const trim=mat('worn granite','#62616a',.84,0,'ground'),iron=mat('wrought iron','#302b30',.45,.42,'metal');
 const brass=mat('bronze edging','#b77b42',.42,.62),black=mat('deep recess','#16141c',.97);
 const coal=mat('hot embers','#5b1506');coal.emissiveColor=new B.Color3(1.25,.085,.003);
 const wood=mat('charred oak','#30211c',.93,0,'ground');
 black.albedoColor.scaleInPlace(.19);
 iron.metallic=.61;
 for(const x of [-3.65,3.65])for(const z of [-3.65,3.65]){
  const ground=B.MeshBuilder.CreateGround('flagstone floor',{width:7.3,height:7.3},scene);
  ground.position.set(x,0,z);
  ground.layerMask=torchLayers(x,z);
  ground.material=slate;ground.receiveShadows=true;
 }
 let batch=[];
 function put(mesh,m,x,y,z){
  mesh.material=m;mesh.position.set(x,y,z);batch.push(mesh);return mesh;
 }
 const box=(m,x,y,z,width,height,depth)=>put(B.MeshBuilder.CreateBox('block',{width,height,depth},scene),m,x,y,z);
 const drum=(m,x,y,z,diameterBottom,height,diameterTop=diameterBottom,tessellation=24)=>
  put(B.MeshBuilder.CreateCylinder('band',{diameterBottom,diameterTop,height,tessellation},scene),m,x,y,z);
 function finish(name,rotation=0,layer=16){
  const node=new B.TransformNode(name,scene);
  for(const m of new Set(batch.map(b=>b.material))){
   const merged=B.Mesh.MergeMeshes(batch.filter(b=>b.material===m),true,true);
   merged.layerMask=layer;merged.parent=node;merged.receiveShadows=true;merged.isPickable=false;
  }
  node.rotation.y=rotation;batch=[];return node;
 }
 const blaze=createFire(B,scene,new V(0,.72,0),2.18,0);
 const sides=[],firePositions=[{x:0,z:0}];
 for(let i=0;i<4;i++){
  const angle=i*Math.PI/2,dx=Math.round(Math.sin(angle)),dz=Math.round(Math.cos(angle));
  box(trim,0,.115,7,14.4,.23,.62);
  box(iron,0,.235,7,14.4,.035,.68);
  finish('threshold',angle,1<<i);
  box(wall,0,2.24,7.27,14.55,4,.58);
  for(const h of [.39,3.98,4.23])box(trim,0,h,7.01,14.48,.21,.56);
  {
   const x=0;
   box(black,x,1.31,6.96,2.38,1.83,.08);
   const arch=drum(black,x,2.21,6.96,2.38,.08,2.38,32);
   arch.rotation.x=Math.PI/2;
   for(let j=-4;j<=4;j++){
    const h=1.84+Math.sqrt(1.19**2-(j*.24)**2);
    box(iron,x+j*.24,.39+h/2,6.865,.045,h,.065);
   }
   for(const h of [.78,1.91])box(iron,x,h,6.82,2.49,.082,.06);
   for(let j=0;j<15;j++){
    const a=(j+.5)*Math.PI/15;
    box(trim,x+1.33*Math.cos(a),2.21+1.33*Math.sin(a),6.84,j===7?.49:.34,.264,.32).rotation.z=a;
   }
   for(const sign of [-1,1])for(let j=0;j<5;j++)box(trim,x+sign*1.33,.58+j*.37,6.84,.34,.355,.32);
  }
  // Solid side bays leave the illuminated courses of stone exposed.
  for(const x of [-4.53,4.53]){
   for(const h of [.65,3.54])box(trim,x,h,6.89,3.68,.105,.23);
   for(const sign of [-1,1]){
    const anchor=x+sign*1.52;
    box(iron,anchor,2.1,6.925,.085,2.82,.095);
    for(const y of [.83,2.08,3.36])box(brass,anchor,y,6.855,.128,.128,.055).rotation.z=Math.PI/4;
   }
  }
  const fires=[];
  for(const x of [-6.65,-2.33,2.33,6.65]){
   box(trim,x,2.17,6.83,.66,3.94,.76);
   for(const y of [.48,3.82])box(trim,x,y,6.8,.92,.44,.94);
   for(const y of [.76,3.54])box(iron,x,y,6.8,.8,.108,.89);
   if(Math.abs(x)>3)continue;
   box(iron,x,1.75,6.41,.32,.82,.13);
   box(iron,x,1.58,6.2,.085,.092,.52);
   drum(wood,x,1.79,5.99,.082,.82,.13,10);
   drum(iron,x,2.11,5.99,.15,.28,.31,10);
   for(const y of [2.01,2.235])drum(brass,x,y,5.99,y>2.1?.33:.20,.04);
   const flamePosition=new V(x*dz+5.99*dx,2.24,5.99*dz-x*dx);
   firePositions.push(flamePosition);
   fires.push(createFire(B,scene,flamePosition,.82,i*3+x,1<<i));
  }
  const arcade=finish('arcade',angle,1<<i);
  sides.push({dx,dz,wall:arcade,geometry:arcade.getChildMeshes(),fires});
 }
 for(const [d,h,y,m] of [[2.88,.12,.06,trim],[2.65,.14,.18,iron],[2.5,.1,.3,brass],[2.45,.22,.415,trim],[2.51,.07,.55,iron],[2.18,.06,.57,coal]])drum(m,0,y,0,d,h,d,32);
 for(const diameter of [3.42,3.58,4.94]){
  const ring=B.MeshBuilder.CreateTorus('inlay',{diameter,thickness:.034,tessellation:80},scene);
  put(ring,brass,0,.004,0);
 }
 for(let i=0;i<32;i++){
  const a=i*Math.PI/16;
  box(brass,2.1*Math.sin(a),.006,2.1*Math.cos(a),i%4?.04:.115,.012,i%4?.20:.56).rotation.y=a;
  if(i%2===0)box(iron,1.23*Math.sin(a),.42,1.23*Math.cos(a),.097,.43,.075).rotation.y=a;
 }
 for(let i=0;i<80;i++){
  const a=i*2.4,r=Math.sqrt(random())*1.03;
  const ember=put(B.MeshBuilder.CreateIcoSphere('coal',{radius:.09+random()*.09,subdivisions:1},scene),
   i%4?wood:coal,r*Math.sin(a),.60,r*Math.cos(a));
  ember.rotation.x=a;ember.scaling.y=.61;
 }
 for(let i=0;i<12;i++){
  const a=i*2.4;
  const log=drum(wood,.48*Math.sin(a),.68+random()*.12,.48*Math.cos(a),.19,.95,.15,9);
  log.rotation.z=.92+random()*.34;log.rotation.y=a+1.18+random()*.69;
 }
 finish('hearth');
 let clock=0;
 return {walls:sides,firePositions,update(dt,camera){
  clock+=dt;blaze(clock);
  for(const side of sides){
   const visible=camera.position.x*side.dx+camera.position.z*side.dz<6.85;
   side.wall.setEnabled(visible);
   for(const fire of side.fires)fire(clock,visible);
  }
 }};
}

export function contactShade(B,scene,actors){
 const tex=new B.DynamicTexture('contact',128,scene,false);
 const ctx=tex.getContext(),gradient=ctx.createRadialGradient(64,64,0,64,64,64);
 gradient.addColorStop(0,'rgba(0,0,0,.82)');
 gradient.addColorStop(.48,'rgba(0,0,0,.49)');
 gradient.addColorStop(1,'rgba(0,0,0,0)');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);tex.hasAlpha=true;tex.update();
 const shadow=new B.StandardMaterial('contact shade',scene);
 shadow.diffuseTexture=tex;shadow.useAlphaFromDiffuseTexture=true;shadow.disableLighting=true;
 for(const actor of actors){
  const disc=B.MeshBuilder.CreateGround('contact',{width:1.28,height:.93},scene);
  disc.parent=actor;disc.position.y=.008;disc.material=shadow;disc.isPickable=false;
 }
}

