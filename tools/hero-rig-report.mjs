import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
export function readGLBJSON(buffer){
 if(buffer.length<20||buffer.readUInt32LE(0)!==0x46546c67||buffer.readUInt32LE(4)!==2||buffer.readUInt32LE(8)!==buffer.length)throw Error('Invalid GLB 2.0 header');
 const size=buffer.readUInt32LE(12);if(buffer.readUInt32LE(16)!==0x4e4f534a||size>buffer.length-20)throw Error('Invalid GLB JSON chunk');
 return JSON.parse(buffer.toString('utf8',20,20+size).replace(/\0+$/,''));
}
const round=v=>v?.map(x=>Number(x.toFixed(7)));
export function describeRig(g){
 const nodes=g.nodes??[],parents=new Map();for(const [i,n] of nodes.entries())for(const c of n.children??[])parents.set(c,i);
 const name=i=>nodes[i]?.name??`node_${i}`;
 const list=[`GLB rig report | glTF ${g.asset?.version??'?'} | generator: ${g.asset?.generator??'?'}`,`Nodes: ${nodes.length}; skins: ${(g.skins??[]).length}; animations: ${(g.animations??[]).length}`];
 const describe=i=>{const n=nodes[i]??{};return JSON.stringify({i,name:name(i),parent:parents.get(i)??null,...(n.matrix?{matrix:round(n.matrix)}:{t:round(n.translation??[0,0,0]),q:round(n.rotation??[0,0,0,1]),s:round(n.scale??[1,1,1])})});};
 const all=new Set();for(const [i,skin] of (g.skins??[]).entries()){
  list.push(`SKIN ${i}: ${skin.name??''}; skeleton=${skin.skeleton??'not specified'}; joints=${skin.joints?.length??0}`);
  for(const j of skin.joints??[]){let p=j;while(p!==undefined&&!all.has(p)){all.add(p);p=parents.get(p);}}
 }
 list.push('JOINTS AND ANCESTORS (local rest transforms; glTF Y-up, quaternion x/y/z/w):');
 for(const i of [...all].sort((a,b)=>a-b))list.push(describe(i));
 list.push('SKINNED MESH NODES:');for(const [i,n] of nodes.entries())if(n.skin!==undefined)list.push(`${i}: ${name(i)} | skin ${n.skin} | mesh ${n.mesh}`);
 list.push('ANIMATION CLIPS:');for(const [i,a] of (g.animations??[]).entries())list.push(`${i}: ${a.name??'(unnamed)'} | channels ${a.channels?.length??0}`);
 return list.join('\n')+'\n';
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{const base=fileURLToPath(new URL('../',import.meta.url));const source=process.argv[2]??resolve(base,'public/assets/characters/civilian-male/hero.glb');const report=describeRig(readGLBJSON(readFileSync(source)));writeFileSync(resolve(base,'hero-rig-report.txt'),report,'utf8');console.log(report);console.log('Saved hero-rig-report.txt');}
 catch(e){console.error(e.message);process.exitCode=1;}
}
