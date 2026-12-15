import {GameAudio} from './audio.js';
import './style.css';
import './intro.css';
import {startGame} from './game.js';
import {version} from '../package.json';
import lines from './intro.json';

const el = (id:string) => document.getElementById(id)!;
const game = el('game');
const intro = el('intro');
const advance = el('advance') as HTMLButtonElement;
const speakers = {david:'David',kara:'Kára',hero:'Hrdina'};
el('version').textContent = version;
let index = 0;
const audio=new GameAudio();
audio.bind();
const muteButton=el('toggle-mute');
function setMuted(muted:boolean){
  audio.settings.mute=muted;
  audio.apply();
  muteButton.title=muted?'Zapnout zvuk':'Vypnout zvuk';
  muteButton.setAttribute('aria-label',muteButton.title);
  muteButton.classList.toggle('muted',muted);
}
muteButton.onclick=()=>setMuted(!audio.settings.mute);

const movieLines=[
  'Spouštím flux capacitor…',
  'Sestavuji Knight Industries Two Thousand…',
  'Hledám parkování pro Krotitele duchů…',
  'Přemlouvám B. A. z A-Teamu, aby nastoupil do letadla…',
  'Vyměňuji zlatou sošku za pytlík písku…',
  'Kontroluji, jestli KITT nemá prošlou technickou…',
  'Počítám hady v Indiana Jonesově kufru…',
  'Schovávám svačinu před Gremliny. Už je půlnoc…',
  'Ladím vysílačku na frekvenci A-Teamu…',
  'Odlepuji sliz z kombinéz Krotitelů duchů…',
  'Přetáčím kazetu na začátek…'
];
let quip=Math.floor(Math.random()*movieLines.length);
function movieLine(){
  el('loadtext').textContent=movieLines[quip++%movieLines.length];
}


function speak(){
  const [id,text] = lines[index];
  const solo = id === 'hero';
  document.body.dataset.stage = solo ? 'awakening' : 'dialogue';
  el('dialogue').dataset.speaker = id;
  el('hero').hidden = !solo;
  el('david').hidden = el('kara').hidden = solo;
  el('speaker').textContent = speakers[id as keyof typeof speakers];
  el('line').textContent = text;
  el('next').textContent = solo ? 'Začít hrát' : 'Pokračovat';
  advance.disabled = false;
  advance.focus({preventScroll:true});
}

const start = el('start-demo') as HTMLButtonElement;
const bar = el('load-bar') as HTMLProgressElement;
function report(value:number){
  if(document.body.dataset.stage!=='loading')return;
  bar.value = value;
  el('load-percent').textContent = value+' %';
  if(value===100)el('loadtext').textContent='Promítačka připravena!';
}
// Let the browser paint the label and bar before synchronous scene work.
async function stage(value:number){
  report(value);
  await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
}

async function prepareImages(){
  const portraits = ['david','kara','hero'].map(id=>el(id) as HTMLImageElement);
  let done=0;
  await Promise.all(portraits.map(async image=>{
    image.src=image.dataset.src!;
    try { await image.decode(); }
    catch { throw new Error('Nelze načíst portrét postavy '+image.alt+'.'); }
    done++;
    report(2+done*3);
  }));
  await stage(11);
  const icons = new Image();
  icons.src = new URL('assets/props/hotbar.png',document.baseURI).href;
  try { await icons.decode(); }
  catch { throw new Error('Nelze načíst ikony výbavy.'); }
  return portraits;
}

start.onclick = async () => {
  if(start.disabled)return;
  start.disabled=true;
  el('launch').hidden=true;
  const muted=(el('silent-start') as HTMLInputElement).checked;
  setMuted(muted);
  document.body.dataset.stage='loading';
  el('preload').hidden=false;
  const sounds=audio.load();
  movieLine();
  const timer=window.setInterval(movieLine,1450);
  try {
    await stage(2);
    const portraits = await prepareImages();
    await stage(13);
    const engine = await import('@babylonjs/core');
    await stage(20);
    await import('@babylonjs/loaders/glTF');
    await stage(23);
    await startGame(engine,showEnding,stage,report,audio);
    await sounds;
    await stage(99);
    await Promise.all(portraits.map(image=>image.decode()));
    clearInterval(timer);
    await stage(100);
    el('title-screen').hidden=true;
    el('dialogue').hidden=false;
    audio.beginIntro();
    speak();
  } catch(error) {
    clearInterval(timer);
    audio.dispose();
    console.error(error);
    document.body.dataset.stage='error';
    el('loadtext').textContent='Načítání se nezdařilo. '+(error instanceof Error?error.message:String(error));
    el('retry').hidden=false;
    el('retry').focus();
  }
};
el('retry').onclick=()=>location.reload();
function showEnding(){
  audio.dialogue();
  document.body.dataset.stage='ending';
  intro.hidden=false;
  el('dialogue').dataset.speaker='david';
  el('hero').hidden=true;
  el('david').hidden=false;
  el('speaker').textContent=speakers.david;
  el('line').textContent='Probuď se, ten film už skončil... stejně jako tohle demo.';
  el('next').textContent='Pokračovat';
  advance.focus({preventScroll:true});
}
el('back-menu').onclick=el('exit-demo').onclick=()=>{audio.dispose();location.reload();};
advance.onclick = () => {
  if(document.body.dataset.stage==='ending'){
    el('mission').hidden=true;
    el('exit-demo').hidden=false;
  }
  if(index === lines.length-1){
    intro.hidden=true;
    document.body.dataset.stage = 'play';
    audio.enterGame();
    game.inert = false;
    el('view').focus();
    return;
  }
  index++;
  speak();
};
intro.addEventListener('keydown',event=>{
  if(event.repeat && ['Enter',' '].includes(event.key))event.preventDefault();
});
el('dialogue').onclick = event=>{
  if(!advance.contains(event.target as Node))advance.click();
};
el('start-demo').focus();
