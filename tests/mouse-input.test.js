import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bindMouseInput} from '../src/mouse-input.js';
function fixture(){
 const win=new EventTarget(),doc=new EventTarget(),canvas=new EventTarget(),states=[];
 canvas.focus=()=>{};
 bindMouseInput(canvas,{onCursor:()=>{},onButtons:(...a)=>states.push(a),onReset:()=>states.push(['reset'])},win,doc);
 function send(type,buttons,target=canvas){const e=new Event(type,{cancelable:true});Object.defineProperties(e,{pointerType:{value:'mouse'},pointerId:{value:1},buttons:{value:buttons},target:{value:target}});win.dispatchEvent(e);return e;}
 return {win,doc,canvas,states,send};
}
test('left press and release outside canvas',()=>{const {send,states}=fixture();assert.ok(send('pointerdown',1).defaultPrevented);send('pointerup',0,{});assert.deepEqual(states,[[1,1],[0,0]]);});
test('right press, hold and release',()=>{const {send,states}=fixture();send('pointerdown',2);send('pointermove',2);send('pointerup',0);assert.deepEqual(states,[[2,2],[2,0],[0,0]]);});
test('second button arrives through pointermove',()=>{const {send,states}=fixture();send('pointerdown',1);send('pointermove',3);send('pointermove',1);send('pointerup',0);assert.deepEqual(states,[[1,1],[3,2],[1,0],[0,0]]);});
test('UI interactions do not start a game action',()=>{const {send,states}=fixture();send('pointerdown',1,{});send('pointermove',1);send('pointerup',0);assert.deepEqual(states,[]);});
test('blur clears held buttons',()=>{const {send,states,win}=fixture();send('pointerdown',2);win.dispatchEvent(new Event('blur'));send('pointermove',2);assert.deepEqual(states,[[2,2],['reset']]);});
