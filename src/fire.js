// A noisy vertical field gives each fire an independent rising silhouette.
const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUV;
void main(){vUV=uv;gl_Position=worldViewProjection*vec4(position,1.);}
`;
const fragmentSource=`
precision highp float;
varying vec2 vUV;
uniform float time,intensity;
float hash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
void main(){
 float y=vUV.y,x=(vUV.x-.5)*2.;
 float t=time*1.35;
 // Advect the broad eddies more slowly than the thin rising filaments.
 vec2 p=vec2(4.6*x,3.8*y-2.7*t);
 float swirl=noise(.54*p+vec2(0.,.48*t))-.5;
 float bend=noise(p+vec2(7.4,1.3))-.5;
 float u=x+(.14+.56*y)*swirl+.13*bend+.09*y*sin(7.*y-t);
 vec2 q=vec2(6.*u,3.4*y-t*2.9);
 q.y+=.74*bend;
 float n=.53*noise(q)+.28*noise(2.07*q-vec2(0.,t))
        +.13*noise(4.23*q)+.06*noise(8.7*q);
 float heat=.88-1.08*abs(u)-1.12*y+(n-.5)*1.48;
 float fade=smoothstep(.02,.15,y-.09*x*x)*(1.-smoothstep(.72,.99,y))*(1.-smoothstep(.68,.98,abs(x)));
 float aura=exp(-5.*x*x-8.*(y-.22)*(y-.22));
 float edge=smoothstep(-.075,.055,heat);
 vec3 rgb=vec3(1.65,.074,.002)*edge
   +vec3(1.4,.51,.02)*smoothstep(.035,.31,heat)
   +vec3(.85,1.34,.32)*smoothstep(.3,.72,heat);
 gl_FragColor=vec4((rgb+.19*aura*vec3(1.,.24,.018))*fade*intensity,1.);
}`;

export function createFire(B,scene,position,scale,seed,layer=0){
 const V=B.Vector3;
 const center=scale>1;
 // Smaller plumes around the logs give the fire depth as the camera rotates.
 const plumes=[];
 function plume(origin,size,phase,intensity){
  const flame=B.MeshBuilder.CreatePlane('flame',{width:center?size*1.28:.34,height:center?size*1.64:.94},scene);
  flame.position=origin.add(new V(0,center ? .645*size:.383,0));
  flame.billboardMode=center?B.Mesh.BILLBOARDMODE_ALL:B.Mesh.BILLBOARDMODE_Y;
  flame.isPickable=false;
  const shader=new B.ShaderMaterial('flame light',scene,{vertexSource,fragmentSource},
   {attributes:['position','uv'],uniforms:['worldViewProjection','time','intensity'],needAlphaBlending:true});
  shader.backFaceCulling=false;
  shader.alphaMode=B.Constants.ALPHA_ADD;
  shader.disableDepthWrite=true;
  shader.setFloat('intensity',intensity);
  flame.material=shader;
  plumes.push({flame,shader,phase});
 }
 plume(position,scale,0,center ? .84:1.55);
 if(center)for(let i=0;i<5;i++){
  const a=i*Math.PI*2/5;
  plume(position.add(new V(.59*Math.cos(a),0,.59*Math.sin(a))),1.02+.26*Math.sin(4*a),i*2.37+1,.63);
 }
 const light=new B.PointLight(center?'bonfire':'torch',position.add(new V(0,center ? .64*scale:.44,0)),scene);
 light.includeOnlyWithLayerMask=layer;
 light.diffuse=new B.Color3(1,.32,.068);
 light.specular=new B.Color3(1,.52,.18).scale(center?1:.17);
 light.range=center?7.2:4.7;
 const sparks=new B.ParticleSystem('embers',center?110:14,scene);
 const tex=new B.DynamicTexture('spark',32,scene,false);
 const ctx=tex.getContext(),glow=ctx.createRadialGradient(16,16,0,16,16,16);
 glow.addColorStop(0,'white');glow.addColorStop(.35,'#ffb238');glow.addColorStop(1,'transparent');
 ctx.fillStyle=glow;ctx.fillRect(0,0,32,32);tex.update();tex.hasAlpha=true;
 sparks.particleTexture=tex;
 sparks.emitter=position;
 const radius=center ? .26*scale:.091;
 sparks.minEmitBox=new V(-radius,0,-radius);
 sparks.maxEmitBox=new V(radius,.12*scale,radius);
 sparks.direction1=new V(-.32,.68,-.32);sparks.direction2=new V(.32,1.5,.32);
 sparks.minEmitPower=center?scale*.7:.26;sparks.maxEmitPower=center?scale*1.3:.43;
 sparks.minLifeTime=.38;sparks.maxLifeTime=1.32;sparks.emitRate=center?52:8;
 sparks.minSize=.009;sparks.maxSize=center?.031:.025;
 sparks.color1=new B.Color4(2,.8,.2,1);sparks.color2=new B.Color4(1,.28,.01,1);
 sparks.colorDead=new B.Color4(.4,.04,0,0);sparks.updateSpeed=.013;
 sparks.start();
 let wasVisible=true;
 return (clock,visible=true)=>{
  const t=clock+seed;
  for(const {shader,phase,flame} of plumes){
   shader.setFloat('time',t+phase);
   if(flame.isEnabled()!==visible)flame.setEnabled(visible);
  }
  light.intensity=(center?42:16)*(1+.065*Math.sin(t*7)+.043*Math.sin(t*13.7)+.032*Math.sin(t*19));
  if(wasVisible!==visible){
   wasVisible=visible;
   if(visible)sparks.start();
   else{sparks.stop();sparks.reset();}
  }
 };
}

