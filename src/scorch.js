// Project short strokes onto the actual visible geometry of each wall.
// One bounded dynamic buffer per marked wall; cooling runs on the GPU.
function strokeBuffer(B,scene,wall){
 const mesh=new B.Mesh('Wall scorch',scene);
 mesh.isPickable=false;
 mesh.alwaysSelectAsActiveMesh=true;
 const material=new B.ShaderMaterial('Cooling embers',scene,{
  vertexSource:`
   precision highp float;
   attribute vec3 position;
   attribute vec4 stroke;
   uniform mat4 worldViewProjection;
   varying vec4 v;
   varying vec3 point;
   void main(){v=stroke;point=position;gl_Position=worldViewProjection*vec4(position,1.);}
  `,
  fragmentSource:`
   precision highp float;
   uniform float clock;
   varying vec4 v;
   varying vec3 point;
   void main(){
    float age=max(0.,clock-v.w);
    // Avoid dark overlapping end caps on adjacent segments.
    float over=max(0.,abs(v.x)-v.z);
    float d=length(vec2(over,v.y));
    float cover=v.z<.0005?1.:1.-smoothstep(.0005,.003,over);
    float grain=fract(sin(dot(floor(point*95.),vec3(3.43,18.75,7.23)))*431.84);
    d*=.83+.33*grain;
    float heat=1.-smoothstep(.06,1.7,age);
    float soot=1.-smoothstep(.019,.044,d);
    float halo=exp(-d*38.)*heat;
    float seam=(1.-smoothstep(.002,.016,d))*heat;
    vec3 rgb=vec3(.009,.004,.002)+vec3(4.8,.43,.015)*halo+vec3(5.,2.4,.29)*seam*heat*(.65+.6*grain);
    gl_FragColor=vec4(rgb,max(soot,halo)*cover);
   }
  `
 },{attributes:['position','stroke'],uniforms:['worldViewProjection','clock'],needAlphaBlending:true});
 material.backFaceCulling=false;material.disableDepthWrite=true;material.zOffset=-2;
 mesh.material=material;
 const capacity=384,xyz=new Float32Array(capacity*12),data=new Float32Array(capacity*16),indices=[];
 for(let i=0;i<capacity*4;i+=4)indices.push(i,i+1,i+2,i+2,i+1,i+3);
 mesh.setVerticesData('position',xyz,true);
 mesh.setVerticesData('stroke',data,true,4);
 mesh.setIndices(indices);
 let cursor=0,dirty=false;
 return {
  mark(a,b,normal,time){
   const delta=b.subtract(a),half=delta.length()*.5;
   const along=half>.0001?delta.normalize():B.Vector3.Up();
   const across=B.Vector3.Cross(normal,along).normalize();
   const center=B.Vector3.Center(a,b).add(normal.scale(.004));
   for(let j=0;j<4;j++){
    const u=(j&1?1:-1)*(half+.085),v=j<2?-.085:.085;
    const k=cursor*4+j;
    center.add(along.scale(u)).add(across.scale(v)).toArray(xyz,3*k);
    data.set([u,v,half,time],4*k);
   }
   cursor=(cursor+1)%capacity;dirty=true;
  },
  update(time){
   mesh.setEnabled(wall.isEnabled());
   material.setFloat('clock',time);
   if(dirty){
    mesh.updateVerticesData('position',xyz);
    mesh.updateVerticesData('stroke',data);
    dirty=false;
   }
  }
 };
}

export function wallScorch(B,scene,walls){
 const buffers=new Map();
 let time=0,last=null,previous=null;
 function touch(a,b){
  const axis=b.subtract(a),distance=axis.length();
  const ray=new B.Ray(a,axis.normalize(),distance);
  let nearest=null;
  for(const {wall,dx,dz,geometry} of walls){
   if(Math.max(a.x*dx+a.z*dz,b.x*dx+b.z*dz)<5.8)continue;
   for(const mesh of geometry){
    const hit=ray.intersectsMesh(mesh,false);
    if(hit.hit&&hit.distance<=distance&&(!nearest||hit.distance<nearest.hit.distance))nearest={wall,hit};
   }
  }
  if(!nearest){last=null;return false;}
  const {wall,hit}=nearest,p=hit.pickedPoint,n=hit.getNormal(true,false);
  if(!n||Math.abs(n.y)>.95){last=null;return true;}
  if(B.Vector3.Dot(n,axis)>0)n.scaleInPlace(-1);
  const gap=last&&p.subtract(last.p);
  const join=last&&wall===last.wall&&gap.length()<.23&&B.Vector3.Dot(n,last.n)>.99&&Math.abs(B.Vector3.Dot(gap,n))<.006;
  if(join&&gap.length()<.012&&time-last.time<.12)return true;
  if(!buffers.has(wall))buffers.set(wall,strokeBuffer(B,scene,wall));
  buffers.get(wall).mark(join?last.p:p,p,n,time);
  last={wall,p,n,time};
  return true;
 }
 return (dt,blade)=>{
  if(dt<=0)return;
  time+=dt;
  let contact=false;
  if(blade.isEnabled()){
   const matrix=blade.computeWorldMatrix(true);
   const a=matrix.getTranslation(),b=B.Vector3.TransformCoordinates(new B.Vector3(0,.92,0),matrix);
   if(previous){
    const steps=Math.min(16,Math.ceil(B.Vector3.Distance(previous.b,b)/.07));
    for(let i=1;i<steps;i++)contact=touch(B.Vector3.Lerp(previous.a,a,i/steps),B.Vector3.Lerp(previous.b,b,i/steps))||contact;
   }
   contact=touch(a,b)||contact;previous={a,b};
  }else last=previous=null;
  for(const buffer of buffers.values())buffer.update(time);
  return contact;
 };
}
