// Pointer events precede compatibility mouse events, which the engine may cancel.
// Listen in capture phase, independently of Babylon's input manager.
export function bindMouseInput(canvas, {onCursor, onButtons, onReset}, win=window, doc=document) {
  const mask=3;
  let held=0, active=null;
  const change=(e, next)=>{
    onCursor(e);
    const pressed=next & ~held;
    held=next;
    onButtons(held, pressed);
    if(!held) active=null;
  };
  const reset=()=>{held=0;active=null;onReset();};
  win.addEventListener('pointerdown', e=>{
    if(e.pointerType!=='mouse'||e.target!==canvas||!(e.buttons&mask)) return;
    active=e.pointerId;
    e.preventDefault();
    canvas.focus({preventScroll:true});
    change(e,e.buttons&mask);
  }, {capture:true, passive:false});
  win.addEventListener('pointermove', e=>{
    if(e.pointerType!=='mouse') return;
    // Mouse chords change buttons via pointermove rather than pointerdown.
    if(active===e.pointerId) change(e,e.buttons&mask);
    else if(e.target===canvas) onCursor(e);
  }, true);
  win.addEventListener('pointerup', e=>{
    if(active===e.pointerId) change(e,e.buttons&mask);
  }, true);
  win.addEventListener('pointercancel', e=>{if(active===e.pointerId) reset();}, true);
  win.addEventListener('blur',reset);
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden) reset();});
  canvas.addEventListener('contextmenu', e=>e.preventDefault());
}

export function bindOrbit(canvas,rotate,win=window){
 let drag=null;
 const stop=()=>{drag=null;canvas.style.cursor='';};
 const track=e=>{
  if(e.pointerType!=='mouse')return;
  if(!(e.buttons&4)){if(drag)stop();return;}
  if(!drag&&e.target===canvas){
   drag={id:e.pointerId,x:e.clientX};
   canvas.setPointerCapture?.(e.pointerId);
   canvas.style.cursor='grabbing';
  }
  if(drag?.id!==e.pointerId)return;
  e.preventDefault();
  rotate((drag.x-e.clientX)*.009);
  drag.x=e.clientX;
 };
 for(const name of ['pointerdown','pointermove','pointerup'])win.addEventListener(name,track,{capture:true,passive:false});
 for(const name of ['pointercancel','blur'])win.addEventListener(name,stop);
 canvas.addEventListener('lostpointercapture',stop);
 for(const name of ['mousedown','auxclick'])canvas.addEventListener(name,e=>{if(e.button===1)e.preventDefault();});
}

