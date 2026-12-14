import {defaultVideo, readVideo, lighting} from '../../car-proto-next/src/render/videoSettings.ts';
import './style.css';

// Receiver for Lab 03. Both renderers share a single settings panel.
let setStorm;
export function videoMenu(_mobile, apply){setStorm=apply;}
export const rainSettings=v=>setStorm(v);
const key='carproto.next2.graphics.v1';
const looks={desert:'Lab 04',rain:'Lab 03',classic:'Classic'};
const scales=[100,85,70];
const times=['Noon','Sunset','Twilight'];
const layers={
  desert:{cel:'Cel shading',ink:'Ink outlines',print:'Halftone',paint:'Rally paint',dust:'Tyre dust',trail:'Tyre tracks',brush:'Desert plants',props:'Roadside details'},
  rain:{wet:'Wet concrete',mirror:'Live reflections',rain:'Rain & ripples',lamps:'Floodlights',beams:'Light shafts',ao:'Contact shadows',ink:'Outlines',paint:'Buggy paint'},
};
function defaults(mobile){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {look:'classic',scale:100,fxaa:true,desert:{mode:'Noon',cel:true,ink:true,print:!mobile,paint:true,dust:!reduced,trail:true,brush:true,props:true},
    rain:defaultVideo(mobile,reduced)};
}
function read(mobile){
  const state=defaults(mobile);
  try{
    const v=JSON.parse(localStorage.getItem(key));
    if(Object.hasOwn(looks,v?.look))state.look=v.look;
    if(scales.includes(v?.scale))state.scale=v.scale;
    if(typeof v?.fxaa==='boolean')state.fxaa=v.fxaa;
    if(times.includes(v?.desert?.mode))state.desert.mode=v.desert.mode;
    for(const k of Object.keys(layers.desert))if(typeof v?.desert?.[k]==='boolean')state.desert[k]=v.desert[k];
    state.rain=readVideo(JSON.stringify(v?.rain),state.rain);
  }catch{}
  return state;
}
export function createPanel(mobile,apply){
  const state=read(mobile);
  const toggle=document.createElement('button'), panel=document.createElement('section');
  toggle.id='videoBtn';toggle.title='Graphics (V)';toggle.setAttribute('aria-label',toggle.title);
  toggle.setAttribute('aria-controls','videoMenu');
  toggle.innerHTML=`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 5h4m5 0h11M2 12h11m5 0h4M2 19h6m5 0h11"/><circle cx="8.5" cy="5" r="2.5"/><circle cx="15.5" cy="12" r="2.5"/><circle cx="10.5" cy="19" r="2.5"/></svg><span>Graphics <kbd>V</kbd></span>`;
  panel.id='videoMenu';panel.hidden=true;panel.setAttribute('aria-label','Graphics');
  panel.innerHTML=`<header>GRAPHICS<button data-close aria-label="Close graphics">×</button></header>
   <div class="vTabs"></div>
   <fieldset><legend>Lighting</legend><div class="vTabs"></div><div class="vRows"></div></fieldset>
   <div class="vDisplay">
     <div class="vLine"><span>Render scale</span><strong data-size></strong></div>
     <div class="vTabs" role="group" aria-label="Render scale">${scales.map(n=>'<button data-scale="'+n+'">'+n+'%</button>').join('')}</div>
     <div class="vLine"><button role="switch" aria-label="FXAA" data-aa>FXAA<i></i></button><span data-stats>Measuring…</span></div>
   </div>
   <footer><button data-lite>Low GPU</button><button data-reset>Reset</button><span><kbd>B</kbd> Compare</span></footer>`;
  panel.querySelector('.vTabs').innerHTML=Object.entries(looks).map(([k,v])=>'<button data-look="'+k+'">'+v+'</button>').join('');
  document.body.append(toggle,panel);
  const field=panel.querySelector('fieldset');
  let last=state.look==='classic'?'desert':state.look, shown='';
  function refresh(save=true){
    const look=state.look, current=state[look];
    if(current)last=look;
    field.hidden=!current;
    if(look!==shown && current){
      field.querySelector('.vTabs').innerHTML=(look==='desert'?times:lighting).map(k=>'<button data-mode="'+k+'">'+k+'</button>').join('');
      field.querySelector('.vRows').innerHTML=Object.entries(layers[look]).map(([k,label])=>'<button role="switch" data-fx="'+k+'">'+label+'<i></i></button>').join('');
      shown=look;
    }
    for(const b of panel.querySelectorAll('button')){
      const d=b.dataset;
      if(d.look)b.setAttribute('aria-pressed',String(d.look===look));
      if(d.mode)b.setAttribute('aria-pressed',String(d.mode===current?.mode));
      if(d.fx&&current){
        b.disabled=d.fx==='mirror'&&!current.wet;
        b.setAttribute('aria-checked',String(!b.disabled&&current[d.fx]));
      }
      if(d.scale)b.setAttribute('aria-pressed',String(+d.scale===state.scale));
      if(d.aa!=null)b.setAttribute('aria-checked',String(state.fxaa));
      if(d.lite!=null)b.disabled=!current;
    }
    document.body.dataset.look=look;
    apply(state);
    if(save)try{localStorage.setItem(key,JSON.stringify(state));}catch{}
  }
  function open(on){
    panel.hidden=!on;toggle.setAttribute('aria-expanded',String(on));
    if(on)document.getElementById('volBox')?.classList.remove('on');
  }
  for(const el of [toggle,panel]){
    for(const name of ['wheel','pointerdown','mousedown','touchstart','click'])el.addEventListener(name,e=>e.stopPropagation());
    el.addEventListener('keydown',e=>{if(['Space','Enter'].includes(e.code))e.stopPropagation();});
  }
  toggle.onclick=()=>{toggle.blur();open(panel.hidden);};
  panel.onclick=e=>{
    const b=e.target.closest('button');
    if(!b||b.disabled)return;
    b.blur();
    const d=b.dataset,current=state[state.look];
    if(d.close!=null)return open(false);
    if(d.look)state.look=d.look;
    if(d.mode)current.mode=d.mode;
    if(d.fx)current[d.fx]=!current[d.fx];
    if(d.scale)state.scale=+d.scale;
    if(d.aa!=null)state.fxaa=!state.fxaa;
    if(d.lite!=null)Object.assign(current,state.look==='desert'?{brush:false,props:false,print:false,dust:false}:{mirror:false,ao:false,beams:false});
    if(d.reset!=null)Object.assign(state,defaults(mobile));
    refresh();
  };
  addEventListener('pointerdown',()=>open(false));
  addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.matches?.('input,textarea,[contenteditable]'))return;
    if(e.code==='Escape')open(false);
    if(e.code==='KeyV')open(panel.hidden);
    if(e.code==='KeyB'){state.look=state.look==='classic'?last:'classic';refresh();}
  });
  open(false);refresh(false);
}
