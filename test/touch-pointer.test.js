import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
function exercise(code){
 const nodes=new Map(),input={mx:0,my:0,sprint:false},stick={x:0,y:0};
 const $=id=>{if(!nodes.has(id)){const listeners={};nodes.set(id,{listeners,style:{},classList:{add(){},remove(){}},addEventListener(n,fn){listeners[n]=fn},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0,width:100,height:100}}})}return nodes.get(id)};
 const fire=(id,type,pointerId,x=0,y=0)=>$(id).listeners[type]?.({pointerId,clientX:x,clientY:y,preventDefault(){},stopPropagation(){}});
 new Function("$","audio","toApp","input","stick",code+"\nbindTouch();")($,{unlock(){}},(x,y)=>({x,y}),input,stick);
 fire("stick-zone","pointerdown",1,150,50);const moves=Math.abs(stick.x-1)<1e-9&&input.sprint;
 fire("stick-zone","pointerdown",2,50,50);const stickOwner=Math.abs(stick.x-1)<1e-9&&input.sprint;
 fire("stick-zone","lostpointercapture",1);const stickReset=stick.x===0&&stick.y===0&&!input.sprint&&$("stick-knob").style.transform==="";
 fire("stick-zone","pointerdown",5,100,50);const newStick=Math.abs(stick.x-50/55)<1e-9;
 fire("stick-zone","pointercancel",5);const cancelReset=stick.x===0&&stick.y===0&&!input.sprint;
 fire("look-zone","pointerdown",3,10,10);fire("look-zone","pointerdown",4,100,100);fire("look-zone","pointermove",3,20,20);const lookOwner=input.mx===10&&input.my===10;
 fire("look-zone","lostpointercapture",3);const prev=input.mx;fire("look-zone","pointermove",3,50,50);const lookReset=input.mx===prev;
 fire("look-zone","pointerdown",6,0,0);fire("look-zone","pointermove",6,4,0);const newLook=input.mx===prev+4;
 return {moves,stickOwner,stickReset,newStick,cancelReset,lookOwner,lookReset,newLook};
}
const source=readFileSync(new URL('../js/brawl/main.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('function bindTouch(){'),source.indexOf('\nbindTouch();'));
for(const [name,pass] of Object.entries(exercise(code))) test(name,()=>assert.equal(pass,true));

const bundle=readFileSync(new URL('../js/bundle.js',import.meta.url),'utf8');
const start=bundle.indexOf('function Kg(){let n=yt("look-zone")');
const end=bundle.indexOf('Kg();function su()',start);
test('shipped bundle has the touch handler',()=>assert.ok(start>=0&&end>start));
if(start>=0&&end>start){
  const bundledCode='function bindTouch(){const yt=$,zt=audio,ta=toApp,vt=input,yi=stick;'+bundle.slice(start,end)+'Kg();}';
  for(const [name,pass] of Object.entries(exercise(bundledCode))) test('bundle: '+name,()=>assert.equal(pass,true));
}

function exerciseButtons(code){
 const nodes=new Map(),input={mx:0,my:0,sprint:false},stick={x:0,y:0};
 const $=id=>{if(!nodes.has(id)){const listeners={},classes=new Set(),captures=[];nodes.set(id,{listeners,classes,captures,style:{},classList:{add(c){classes.add(c)},remove(c){classes.delete(c)}},addEventListener(n,fn){listeners[n]=fn},setPointerCapture(id){captures.push(id)}})}return nodes.get(id)};
 const fire=(id,type,pointerId)=>$(id).listeners[type]?.({pointerId,clientX:0,clientY:0,preventDefault(){},stopPropagation(){}});
 new Function("$","audio","toApp","input","stick",code+"\nbindTouch();")($,{unlock(){}},(x,y)=>({x,y}),input,stick);
 const result={};
 for(const [id,held] of [["b-attack","attackHeld"],["b-block","block"]]){
   fire(id,"pointerdown",1);result[id+" active"]=input[held]===true&&$(id).classes.has("on");
   fire(id,"pointerdown",2);result[id+" capture owner"]=$(id).captures.join(",")==="1";
   for(const ev of ["pointerup","pointercancel","pointerleave","lostpointercapture"]){fire(id,ev,2);result[id+" ignores unrelated "+ev]=input[held]===true&&$(id).classes.has("on");}
   fire(id,"lostpointercapture",1);result[id+" owner capture loss"]=input[held]===false&&!$(id).classes.has("on");
   fire(id,"pointerdown",3);result[id+" reacquires"]=input[held]===true&&$(id).captures.at(-1)===3;
   fire(id,"pointercancel",3);result[id+" owner cancel"]=input[held]===false&&!$(id).classes.has("on");
 }
 fire("b-jump","pointerdown",10);input.jump=false;fire("b-jump","pointerdown",11);result["one-shot ignores extra finger"]=input.jump===false;fire("b-jump","pointerup",10);fire("b-jump","pointerdown",12);result["one-shot can fire again"]=input.jump===true;
 return result;
}
for(const [name,pass] of Object.entries(exerciseButtons(code))) test('source button: '+name,()=>assert.equal(pass,true));
if(start>=0&&end>start){
 const bundledCode='function bindTouch(){const yt=$,zt=audio,ta=toApp,vt=input,yi=stick;'+bundle.slice(start,end)+'Kg();}';
 for(const [name,pass] of Object.entries(exerciseButtons(bundledCode))) test('bundle button: '+name,()=>assert.equal(pass,true));
}
