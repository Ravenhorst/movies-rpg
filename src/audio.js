// One decoded buffer per file. Each playback owns its own source and envelope.
const variants=(stem,count)=>Array.from({length:count},(_,i)=>stem+String(i+1).padStart(2,'0'));
const swords=variants('weapons/sword/sword_swing_',3);
const steps=variants('movement/stone/footstep_stone_',14);
const saber='weapons/lightsaber/lightsaber_';
export const clips={
 snap:'sfx/finger_snap',vanish:'sfx/magic_disappear',
 on:saber+'on',off:saber+'off',hum:saber+'hum_loop',swing:saber+'swing',
 contact:saber+'wall_contact_loop',bat:'weapons/baseball_bat/baseball_bat_swing_01',
 throw:'weapons/beer_can/hand_throw_01',impact:'weapons/beer_can/beer_can_impact_01',
 fire:'ambience/fire/fire_ambient_loop',hurt:'characters/kara/kara_hurt_01',
 intro:'music/music_intro',victory:'music/music_victory',
 ...Object.fromEntries([...swords,...steps].map(path=>[path,path]))
};
const defaults={master:.8,music:.75,sfx:.85,ambient:.65,mute:false};
const clamp=x=>Math.min(1,Math.max(0,x));
const pick=(options,last)=>{
 const start=options.indexOf(last);
 return options[(start+1+Math.floor(Math.random()*(options.length-(start>=0?1:0))))%options.length];
};
export function fireLevels(fires,listener,alpha){
 const levels=fires.map(({x,z},i)=>{
  const dx=x-listener.x,dz=z-listener.z,d=Math.hypot(dx,dz);
  const pan=(dx*Math.sin(alpha)-dz*Math.cos(alpha))/Math.max(2,d);
  return {pan:Math.max(-1,Math.min(1,pan)),gain:(i===0 ? .39:.18)*clamp(1-d/(i===0?10:6))**1.3};
 });
 const divisor=Math.max(1,levels.reduce((sum,e)=>sum+e.gain,0)/.5);
 for(const e of levels)e.gain/=divisor;
 return levels;
}

export class GameAudio {
 constructor(){
  this.settings={...defaults};
  this.buffers=new Map();
  this.sources=new Set();
  this.loops=new Map();
  this.walkers=new Map();
  this.buses={};
  this.fireTimer=0;
  this.previousAttack=-1;
  this.active=false;
  this.paused=false;
  this.lit=false;
  this.won=false;
 }
 bind(){
  document.addEventListener('visibilitychange',()=>{
   this.paused=document.hidden;
   if(this.paused){
    this.silenceLoops();
    this.ctx?.suspend().catch(()=>{});
   }else this.resume();
  });
  const unlock=()=>{if(this.ctx?.state==='suspended'&&!this.paused)this.resume();};
  document.addEventListener('pointerdown',unlock);
  document.addEventListener('keydown',unlock);
  window.addEventListener('pagehide',e=>{if(!e.persisted)this.dispose();});
 }
 resume(){
  if(!this.paused)this.ctx?.resume().catch(()=>{});
 }
 apply(){
  if(!this.ctx)return;
  for(const [name,node] of Object.entries(this.buses)){
   const value=name==='master'&&this.settings.mute?0:this.settings[name];
   node.gain.setTargetAtTime(value,this.ctx.currentTime,.009);
  }
 }
 async load(){
  try{
   const c=this.ctx=new AudioContext();
   this.resume();
   const limiter=c.createDynamicsCompressor();
   limiter.threshold.value=-7;limiter.ratio.value=12;
   limiter.connect(c.destination);
   for(const key of ['master','music','sfx','ambient']){
    const node=this.buses[key]=c.createGain();
    node.gain.value=key==='master'&&this.settings.mute?0:this.settings[key];
    node.connect(key==='master'?limiter:this.buses.master);
   }
   this.apply();
   const jobs=Object.entries(clips);
   const signal=AbortSignal.timeout(12000);
   const worker=async()=>{
    while(jobs.length&&!signal.aborted){
     const [key,path]=jobs.shift();
     try{
      const response=await fetch(new URL('assets/audio/'+path+'.ogg',document.baseURI),{signal});
      if(!response.ok)throw Error(String(response.status));
      const buffer=await c.decodeAudioData(await response.arrayBuffer());
      this.buffers.set(key,buffer);
     }catch(error){console.warn('Zvuk není dostupný',key,error);}
    }
   };
   await Promise.all(Array.from({length:5},worker));
  }catch(error){console.warn('Zvuk není dostupný',error);}
 }
 play(key,level,{bus='sfx',loop=false,fade=0,offset=0,rate=1,pan=0}={}){
  const c=this.ctx,buffer=this.buffers.get(key);
  if(!buffer||!c||this.paused||c.state!=='running'||this.sources.size>=36)return;
  const source=c.createBufferSource(),gain=c.createGain(),stereo=c.createStereoPanner();
  source.buffer=buffer;source.loop=loop;source.playbackRate.value=rate;
  gain.gain.value=fade?0:level;
  if(fade)gain.gain.linearRampToValueAtTime(level,c.currentTime+fade);
  stereo.pan.value=pan;
  source.connect(gain).connect(stereo).connect(this.buses[bus]);
  const voice={key,source,gain,stereo};
  this.sources.add(voice);
  source.onended=()=>{
   source.disconnect();gain.disconnect();stereo.disconnect();
   this.sources.delete(voice);
   if(this.intro===voice)this.intro=null;
  };
  source.start(0,offset*buffer.duration);
  return voice;
 }
 stop(voice,seconds){
  if(!voice||voice.stopped)return;
  voice.stopped=true;
  const now=this.ctx.currentTime,volume=voice.gain.gain;
  if(volume.cancelAndHoldAtTime)volume.cancelAndHoldAtTime(now);
  else{
   const value=volume.value;
   volume.cancelScheduledValues(now);
   volume.setValueAtTime(value,now);
  }
  volume.linearRampToValueAtTime(0,now+seconds);
  voice.source.stop(now+seconds+.005);
 }
 loop(id,enabled,level,fade){
  const current=this.loops.get(id);
  if(!enabled){
   if(current){this.stop(current,fade);this.loops.delete(id);}
  }else if(!current){
   const voice=this.play(id,level,{loop:true,fade});
   if(voice)this.loops.set(id,voice);
  }
 }
 silenceLoops(){
  for(const voice of this.loops.values())this.stop(voice,.05);
  this.loops.clear();
  this.fireTimer=0;
 }
 beginIntro(){this.intro=this.play('intro',.4,{bus:'music',fade:.25});}
 enterGame(){
  this.stop(this.intro,.5);
  this.active=true;
 }
 victory(){
  if(this.won)return;
  this.won=true;
  this.stop(this.intro,.1);
  this.play('victory',.78,{bus:'music'});
 }
 dialogue(){
  this.active=false;
  this.silenceLoops();
 }
 weapon(held,lit,attackTime){
  if(!this.active||this.paused)return;
  if(this.lit!==lit){
   this.lit=lit;
   this.play(lit?'on':'off',.8);
  }
  this.loop('hum',lit,.54,lit ? .08:.12);
  if(attackTime>=.105&&this.previousAttack<.105){
   let key=held===3?'swing':'bat';
   if(held===2)key=this.lastSword=pick(swords,this.lastSword);
   this.play(key,.8,{rate:.96+Math.random()*.08});
  }
  this.previousAttack=attackTime;
 }
 contact(touching){
  this.loop('contact',this.active&&!this.paused&&this.lit&&touching,.65,.045);
 }
 step(actor,moved,dt,position,listener){
  if(!this.active||this.paused||dt<=0||moved<=0||moved>dt*4.5)return;
  let state=this.walkers.get(actor);
  if(!state){
   state={phase:0,last:null};
   this.walkers.set(actor,state);
  }
  state.phase+=moved/(.66+.49*clamp((moved/dt-1.6)/1.6));
  if(state.phase<1)return;
  state.phase%=1;
  const distance=Math.hypot(position.x-listener.x,position.z-listener.z);
  if(distance>=9)return;
  let count=0;
  for(const v of this.sources)if(v.key.startsWith('movement/'))count++;
  if(count>=10)return;
  state.last=pick(steps,state.last);
  this.play(state.last,.7*(1-distance/9),{rate:.95+Math.random()*.1});
 }
 ambience(dt,fires,listener,alpha){
  if(!this.active||this.paused||dt<=0||!this.ctx)return;
  this.fireTimer-=dt;
  if(this.fireTimer>0)return;
  this.fireTimer=.075;
  const now=this.ctx.currentTime;
  fireLevels(fires,listener,alpha).forEach(({gain,pan},id)=>{
   let voice=this.loops.get(id);
   if(gain<.002){
    if(voice){this.stop(voice,.25);this.loops.delete(id);}
    return;
   }
   if(!voice){
    voice=this.play('fire',0,{bus:'ambient',loop:true,offset:Math.random(),pan});
    if(!voice)return;
    this.loops.set(id,voice);
   }
   voice.gain.gain.setTargetAtTime(gain,now,.095);
   voice.stereo.pan.setTargetAtTime(pan,now,.085);
  });
 }
 dispose(){
  this.active=false;
  this.loops.clear();
  for(const voice of this.sources)voice.source.stop();
  this.sources.clear();this.buffers.clear();
  this.ctx?.close().catch(()=>{});
  this.ctx=null;
 }
}
