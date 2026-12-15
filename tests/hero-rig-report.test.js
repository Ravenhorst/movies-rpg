import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readGLBJSON,describeRig} from '../tools/hero-rig-report.mjs';
function pack(g){let s=JSON.stringify(g);s+=' '.repeat((4-s.length%4)%4);const b=Buffer.alloc(20+Buffer.byteLength(s));b.writeUInt32LE(0x46546c67,0);b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8);b.writeUInt32LE(b.length-20,12);b.writeUInt32LE(0x4e4f534a,16);b.write(s,20);return b;}
test('GLB JSON rig extraction includes ancestors, transforms, skin meshes and clips',()=>{const g={asset:{version:'2.0'},nodes:[{name:'root',children:[1,2]},{name:'thigh.L',translation:[.1,0,0]},{name:'pants',skin:0,mesh:0}],skins:[{joints:[1]}],animations:[{name:'Walk',channels:[]}]};assert.deepEqual(readGLBJSON(pack(g)),g);const s=describeRig(g);assert.match(s,/"name":"root"/);assert.match(s,/"name":"thigh.L","parent":0/);assert.match(s,/pants \| skin 0/);assert.match(s,/Walk/);});
test('malformed GLB rejected',()=>assert.throws(()=>readGLBJSON(Buffer.alloc(20))));
