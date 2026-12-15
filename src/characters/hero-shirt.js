import {HERO_DIRECTORY} from './hero-model.js';

export async function printHeroShirt(B,scene,hero){
 const shirt=hero?.container.meshes.find(m=>m.material?.name==='OWN | black cotton');
 if(!shirt)return;
 const image=new Image();
 image.src=new URL(HERO_DIRECTORY+'shirt-logo.png',document.baseURI).href;
 try{await image.decode();}catch(error){
  console.warn('Shirt print unavailable',error);
  return;
 }
 // Project in rest space so the print deforms with the shirt. Keep the
 // original UV set for the fabric normal map. Back and sleeves use a corner.
 const positions=shirt.getVerticesData('position');
 const uv=new Float32Array(positions.length/3*2);
 const height=.263,width=height*image.naturalWidth/image.naturalHeight;
 for(let i=0,k=0;i<positions.length;i+=3,k+=2){
  const x=positions[i],z=positions[i+2];
  // Extend the front projection past the image on each side before
  // folding it onto the blank bottom border across the back.
  const side=Math.max(0,Math.min(1,(.105-z)/.065));
  // Collapse the back only after reaching the blank border. Otherwise
  // the jump in U across the spine picks up the logo from coarse mipmaps.
  const front=Math.max(0,Math.min(1,(z+.04)/.06));
  uv[k]=.5+front*(-.026+x/width+Math.sign(x)*side*.55);
  uv[k+1]=.52+(positions[i+1]-1.293)/height;
  if(z<.025)uv[k+1]=0;
 }
 shirt.setVerticesData('uv2',uv);
 const print=new B.DynamicTexture('Hero chest print',{width:image.naturalWidth,height:image.naturalHeight},scene,true);
 const ctx=print.getContext();
 ctx.fillStyle='#212123';ctx.fillRect(0,0,image.naturalWidth,image.naturalHeight);
 ctx.globalCompositeOperation='screen';ctx.drawImage(image,0,0);
 print.wrapU=print.wrapV=B.Texture.CLAMP_ADDRESSMODE;
 print.coordinatesIndex=1;print.update();
 shirt.material.albedoTexture=print;
}
