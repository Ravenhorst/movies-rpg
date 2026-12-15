const smooth=x=>x*x*(3-2*x);

// Stow the current item, swap at the hip, draw, then ignite if needed.
export function createDraw(initial=3){
 let held=initial,wanted=initial,phase='idle',time=0,reach=0,length=initial===3?1:0;
 return {
  select(slot){wanted=slot;},
  get busy(){return phase!=='idle'||wanted!==held;},
  update(dt,attacking){
   if(phase==='idle'&&!attacking&&wanted!==held)phase=held===3?'off':'stow';
   while(dt>0&&phase!=='idle'){
    const duration={off:.24,stow:.23,draw:.26,on:.29}[phase];
    const step=Math.min(duration-time,dt);
    dt-=step;time+=step;
    const t=smooth(time/duration);
    if(phase==='off')length=1-t;
    if(phase==='stow')reach=t;
    if(phase==='draw')reach=1-t;
    if(phase==='on')length=t;
    if(time<duration)break;
    time=0;
    if(phase==='off')phase='stow';
    else if(phase==='stow'){held=wanted;phase='draw';}
    else if(phase==='draw'&&held===3)phase='on';
    else phase='idle';
   }
   return {held,reach,length,phase};
  }
 };
}

// Project a continuous falloff around the segment. Distance is evaluated
// in world units so the halo also stays round when viewed along the blade.
export function bladeGlow(B,scene,blade){
 const shell=B.MeshBuilder.CreateCapsule('Azure halo',{height:1.54,radius:.57,tessellation:24},scene);
 shell.isPickable=false;
 const shader=new B.ShaderMaterial('Azure falloff',scene,{
  vertexSource:`
   precision highp float;
   attribute vec3 position;
   uniform mat4 world,worldViewProjection;
   varying vec3 point;
   void main(){
    point=(world*vec4(position,1.)).xyz;
    gl_Position=worldViewProjection*vec4(position,1.);
   }`,
  fragmentSource:`
   precision highp float;
   varying vec3 point;
   uniform vec3 start,end,eye,tail;
   float edgeDistance(vec3 a,vec3 b){
    vec3 ab=b-a;
    return length(a+ab*clamp(-dot(a,ab)/max(dot(ab,ab),1.e-9),0.,1.));
   }
   uniform float intensity;
   uniform vec3 tint;
   void main(){
    vec3 ray=normalize(point-eye);
    // Project the swept blade onto the plane perpendicular to this view ray.
    vec3 a=cross(start-eye,ray),b=cross(end-eye,ray),c=cross(tail-eye,ray);
    float d=edgeDistance(a,b);
    if(length(end-tail)>.001){
     vec3 sides=vec3(dot(cross(a,b),ray),dot(cross(b,c),ray),dot(cross(c,a),ray));
     bool inside=all(greaterThan(sides,vec3(0.)))||all(lessThan(sides,vec3(0.)));
     d=inside?0.:min(d,min(edgeDistance(b,c),edgeDistance(c,a)));
    }
    float core=1.-smoothstep(.017,.023,d);
    float glow=exp(-max(0.,d-.018)*31.)+.25*exp(-d*13.);
    glow*=1.-smoothstep(.17,.24,d);
    vec3 color=mix(tint*glow,vec3(12.),core);
    gl_FragColor=vec4(color*intensity,1.);
   }`
 },{attributes:['position'],uniforms:['world','worldViewProjection','start','end','eye','tail','intensity','tint'],needAlphaBlending:true});
 shader.alphaMode=B.Engine.ALPHA_ADD;shader.disableDepthWrite=true;
 shell.material=shader;
 shell.parent=blade.parent;
 let previous=null,tail=null;
 return (length,dt,active,tint)=>{
  shell.setEnabled(length>0);
  if(!length){previous=null;return;}
  shell.position.y=.172+.46*length;
  const matrix=blade.computeWorldMatrix(true);
  const start=matrix.getTranslation();
  const end=B.Vector3.TransformCoordinates(new B.Vector3(0,.92,0),matrix);
  if(dt>0||!previous){
   tail=end;
   if(active&&previous){
    // Fixed shutter time, independent of frame rate. Keep both edges at full length.
    const delta=previous.subtract(end);
    const axis=end.subtract(start);
    const view=scene.activeCamera.position.subtract(start).normalize();
    const lateral=B.Vector3.Cross(view,axis).normalize();
    const travel=B.Vector3.Dot(delta,lateral)/dt;
    const projected=B.Vector3.Cross(axis,view).length();
    const width=Math.min(.29*projected,.042*Math.abs(travel));
    const offset=lateral.scale(Math.sign(travel)*width);
    tail=start.add(axis.add(offset).normalize().scale(.92*length));
   }
   previous=end;
  }
  shader.setColor3('tint',tint);
  shader.setVector3('start',start);
  shader.setVector3('end',end);
  shader.setVector3('tail',tail);
  shader.setVector3('eye',scene.activeCamera.position);
  shader.setFloat('intensity',Math.min(1,length*6));
 };
}
