import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {GameAudio,clips,fireLevels} from '../src/audio.js';
import {createCombat} from '../src/combat.js';
import {createDraw} from '../src/characters/draw.js';

const origin={x:0,z:0};
function fixture(){
 const audio=new GameAudio(),events=[];
 audio.play=key=>{events.push(key);return {key};};
 audio.stop=voice=>{if(voice)events.push('stop:'+voice.key);};
 audio.enterGame();
 return {audio,events};
}

test('the 31 runtime tracks are unique Ogg files without source masters',()=>{
 const root=new URL('../public/assets/audio/',import.meta.url);
 const paths=new Set(Object.values(clips).map(p=>p+'.ogg'));
 assert.equal(paths.size,31);
 const files=readdirSync(root,{recursive:true}).map(f=>f.replaceAll('\\','/')).filter(f=>f.includes('.'));
 assert.deepEqual(new Set(files),paths);
 for(const file of paths)assert.equal(readFileSync(new URL(file,root)).toString('ascii',0,4),'OggS');
});

test('draws, rapid reselection, swings and brief contacts do not restart persistent sounds',()=>{
 const {audio,events}=fixture(),draw=createDraw();
 const tick=(frames,contact=false)=>{
  for(let i=0;i<frames;i++){
   const {held,phase}=draw.update(1/60,false);
   audio.weapon(held,held===3&&['on','idle'].includes(phase),-1);
   audio.contact(contact);
  }
 };
 tick(12);draw.select(3);tick(120,true);
 for(const t of [0,.11,.14,.3,.5,0,.2])audio.weapon(3,true,t);
 tick(10);tick(1,true);draw.select(4);tick(2,true);
 draw.select(2);tick(60);draw.select(3);tick(60);
 assert.deepEqual(events,['on','hum','contact','swing','swing','stop:contact','contact','off','stop:hum','stop:contact','on','hum']);
 audio.dialogue();assert.equal(audio.loops.size,0);
 audio.enterGame();tick(3);
 assert.equal(events.at(-1),'hum');
 assert.equal(events.filter(x=>x==='on').length,2);
});

test('successive sword swings avoid repeats, music and victory are separate cues',()=>{
 const {audio,events}=fixture();
 audio.beginIntro();audio.enterGame();
 for(let i=0;i<15;i++){
  audio.weapon(2,false,0);
  audio.weapon(2,false,.15);
  audio.weapon(2,false,.28);
 }
 audio.victory();audio.victory();
 const swings=events.filter(s=>s.includes('sword_swing'));
 assert.equal(swings.length,15);
 assert.ok(swings.every((s,i)=>s!==swings[i-1]));
 assert.equal(events.filter(s=>s==='victory').length,1);
 assert.deepEqual(events.slice(0,2),['intro','stop:intro']);
});

test('walkers track actual distance separately and never catch up missed sounds',()=>{
 const {audio,events}=fixture(),walk={},run={},far={x:11,z:1};
 for(let i=0;i<120;i++){
  audio.step(walk,.015,1/60,origin,origin);
  audio.step(run,0,1/60,origin,origin);
 }
 assert.equal(events.length,2);
 for(let i=0;i<120;i++)audio.step(run,3.35/60,1/60,origin,origin);
 assert.equal(events.length,7);
 audio.step(walk,5,.1,origin,origin);
 for(let i=0;i<120;i++)audio.step(walk,.015,1/60,far,origin);
 audio.step(walk,.001,.02,origin,origin);
 assert.equal(events.length,7);
});

test('fire mix bounds and panning follow the listener and camera',()=>{
 const fires=[origin,{x:2,z:0},{x:-2,z:0},{x:0,z:9},...Array(5).fill(origin)];
 const levels=fireLevels(fires,origin,Math.PI/2);
 assert.ok(levels.reduce((sum,e)=>sum+e.gain,0)<=.500001);
 assert.equal(levels[3].gain,0);
 assert.equal(levels[1].pan,-levels[2].pan);
 assert.equal(levels[1].pan,-fireLevels(fires,origin,-Math.PI/2)[1].pan);
});

test('one can release, one impact for a collision and one hurt only for a hit',()=>{
 for(const kind of ['enemy','wall','expiry']){
  const events=[];
  const combat=createCombat({
   spawnPoints:kind==='enemy'?[{x:0,z:2}]:[],
   colliders:kind==='wall'?[{x:0,z:2,w:1,d:1}]:[],
   onEnemyChange:e=>{if(!e.alive)events.push('hurt');},
   onProjectileChange:(p,event,hit)=>{
    if(event==='spawn')events.push('release');
    if(event==='remove'&&hit)events.push('impact');
   }
  });
  combat.cast(origin,null,0);
  assert.deepEqual(events,['release']);
  combat.update(3,origin);combat.update(.01,origin);
  assert.deepEqual(events,kind==='expiry'?['release']:kind==='enemy'?['release','hurt','impact']:['release','impact']);
 }
});

test('a guest only reacts after the finale, never counts as a defeat and can intercept a can',()=>{
 const target={x:0,z:1,alive:true};
 let available=false,hits=0;
 const combat=createCombat({spawnPoints:[],guest:()=>available?target:null,onGuestHit:()=>{hits++;available=false;}});
 combat.slash(origin,0);
 available=true;
 combat.slash(origin,Math.PI);
 assert.equal(hits,0);
 combat.slash(origin,0);
 combat.slash(origin,0);
 assert.equal(hits,1);
 available=true;
 combat.cast(origin,target,0);
 combat.update(.12,origin);
 assert.equal(hits,2);
 assert.equal(combat.projectiles.length,0);
 assert.equal(combat.defeated,0);
 assert.ok(target.alive);
});
