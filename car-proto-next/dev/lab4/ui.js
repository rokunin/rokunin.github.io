import './ui.css';
import {clamp} from './kit.js';

const icons={
  play:'<path fill="currentColor" stroke="none" d="M5 2.8v18.4L21 12z"/>',
  pause:'<path stroke-width="5" d="M7.5 5v14m9-14v14"/>',
  tune:'<path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',
  wipe:'<path d="M12 2v20M8 5H3v14h5m8-14h5v14h-5"/><path stroke-width="3" d="M6.5 7v10"/>',
  hide:'<path d="M2 12Q12 -2 22 12Q12 26 2 12z"/><circle cx="12" cy="12" r="3"/>',
  share:'<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 4a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>',
  close:'<path d="M5 5l14 14m0-14L5 19"/>',
  zoom:'<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M10 7v6m-3-3h6"/>',
  drag:'<path d="M8 8l-4 4 4 4m8-8 4 4-4 4"/>',
};
const svg=key=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg>`;
const captions={
  toon:'Ступенчатый свет',ink:'Контуры',print:'Растр в тенях',
  plants:'Растительность',props:'Заправка и обломки',dust:'Пылевой шлейф',suspension:'Работа подвески',
};
export function controls(lab){
  const {state:s,initial,apply,paint,compose,travel}=lab;
  const root=document.createElement('main');root.id='hud4';
  const square=(id,key,title)=>`<button class="square" id="${id}" title="${title}" aria-label="${title}">${svg(key)}</button>`;
  root.innerHTML=`
    <header><strong>CHUBZ</strong><span>LAB 04 <i></i> ПУСТОШЬ</span></header>
    <div id="modes" class="panel">
      <button data-look="base" title="Базовые материалы (B)">База</button>
      <button data-look="split" class="square" title="Сравнить (C)" aria-label="Сравнить">${svg("wipe")}</button>
      <button data-look="ink" title="Стилизация (B)">Комикс</button>
    </div>
    <div class="panel" id="tools">
      ${square("tune","tune","Настройки (V)")} ${square("link","share","Скопировать ссылку на кадр")} ${square("hide","hide","Скрыть панель (H)")}
    </div>
    <button id="divider" aria-label="Передвинуть границу" hidden><span>${svg("drag")}</span></button>
    <aside id="drawer" hidden class="panel">
      <div id="title">Настройки ${square("close","close","Закрыть")}</div>
      <div class="pair"><button data-sun="0">Полдень</button><button data-sun="1">Закат</button></div>
      <div class="measure"><label for="view">Камера</label><output id="measure"></output></div>
      <input type="range" min="4.7" max="18" step=".1" id="view">
      <div class="pair" id="frames"><button data-view="5.6">Ближе</button><button data-view="7.7">Общий</button><button data-view="18">В игре</button></div>
      ${Object.entries(captions).map(([k,text])=>`<label class="row"><input type="checkbox" data-fx="${k}"><span>${text}</span></label>`).join("")}
      <div id="shortcuts">Пробел — заезд · B — стиль · H — интерфейс</div>
      <button id="reset">Сбросить</button>
    </aside>
    <nav id="timeline" class="panel" aria-label="Управление заездом">
      <button id="play" title="Заезд или пауза (пробел)"></button>
      <div id="strip"><input id="seek" aria-label="Время заезда" type="range" min="0" max="${travel}" step=".005"><output id="clock"></output></div>
      <button id="rate" title="Скорость воспроизведения">1×</button>
      <div class="marks">
        <button data-time="4" title="Первый кадр (1)">Занос</button>
        <button data-time="5.83" title="Второй кадр (2)">Прыжок</button>
        <button data-time="7.77" title="Третий кадр (3)">Таран</button>
      </div>
    </nav>
    <div id="message" role="status" hidden></div>
  `;
  document.body.append(root);
  const el=id=>document.getElementById(id);
  const all=q=>root.querySelectorAll(q);
  const pressed=(e,on)=>e.setAttribute('aria-pressed',String(on));
  let playing=false,rate=1,prev=0,raf=0,toast,dirty=false;
  const drawer=el('drawer'),divider=el('divider'),seek=el('seek');
  function open(on){drawer.hidden=!on;el('tune').setAttribute('aria-expanded',String(on));}
  function msg(text){
    clearTimeout(toast);const m=el('message');
    m.textContent=text;m.hidden=false;
    toast=setTimeout(()=>{m.hidden=true;},2100);
  }
  function timeBar(){
    seek.value=s.time;
    seek.style.setProperty('--pos',100*s.time/travel+'%');
    el('clock').value=s.time.toFixed(2).replace('.',',')+' с';
    for(const b of all('[data-time]'))pressed(b,Math.abs(s.time-Number(b.dataset.time))<.035);
  }
  function sync(){
    for(const b of all('[data-look]'))pressed(b,b.dataset.look===s.look);
    for(const b of all('[data-sun]'))pressed(b,Boolean(+b.dataset.sun)===s.sunset);
    for(const b of all('[data-view]'))pressed(b,+b.dataset.view===s.view);
    for(const b of all('[data-fx]')){
      b.checked=s[b.dataset.fx];
      b.disabled=s.look==='base'&&['toon','print','ink'].includes(b.dataset.fx);
    }
    el('view').value=s.view;
    el('measure').value=s.view.toFixed(1).replace('.',',')+' м';
    el('play').innerHTML=svg(playing?'pause':'play')+(playing?'Пауза':'Заезд');
    el('rate').textContent=String(rate).replace('.',',')+'×';
    divider.hidden=s.look!=='split';divider.style.left=s.cut*100+'%';
    timeBar();
  }
  // Dragging a paused comparison only composites the two cached renders.
  function change(q){
    apply(q);sync();
    if(!dirty){
      dirty=true;
      requestAnimationFrame(()=>{dirty=false;paint();});
    }
  }
  function tick(now){
    if(!playing)return;
    const dt=prev?(now-prev)/1000:0;prev=now;
    s.time=Math.min(travel,s.time+Math.min(.1,dt)*rate);
    timeBar();paint();
    if(s.time>=travel){play(false);return;}
    raf=requestAnimationFrame(tick);
  }
  function play(on){
    cancelAnimationFrame(raf);playing=on;
    if(on){if(s.time>=travel-.01)s.time=0;prev=0;raf=requestAnimationFrame(tick);}
    sync();
  }
  function pose(t){play(false);change({time:t});}
  const look=v=>{if(v==='split')play(false);change({look:v});};
  el('tune').onclick=()=>open(drawer.hidden);
  el('close').onclick=()=>open(false);
  el('reset').onclick=()=>{play(false);rate=1;change(initial);};
  el('play').onclick=()=>play(!playing);
  el('rate').onclick=()=>{rate=rate===1?.5:rate===.5?.25:1;sync();};
  function hide(){
    open(false);root.hidden=!root.hidden;
    document.getElementById('viewport').style.cursor=root.hidden?'pointer':'default';
  }
  el('hide').onclick=hide;
  el('viewport').onclick=()=>{if(root.hidden)hide();else open(false);};
  for(const b of all('[data-look]'))b.onclick=()=>look(b.dataset.look);
  for(const b of all('[data-time]'))b.onclick=()=>pose(+b.dataset.time);
  for(const b of all('[data-view]'))b.onclick=()=>change({view:+b.dataset.view});
  for(const b of all('[data-sun]'))b.onclick=()=>change({sunset:Boolean(+b.dataset.sun)});
  for(const b of all('[data-fx]'))b.onchange=()=>change({[b.dataset.fx]:b.checked});
  el('view').oninput=e=>change({view:+e.target.value});
  seek.oninput=e=>pose(+e.target.value);
  const move=x=>{
    s.cut=clamp(x/innerWidth,.025,.975);
    divider.style.left=s.cut*100+'%';compose(s.cut);
  };
  divider.onpointerdown=e=>{divider.setPointerCapture(e.pointerId);move(e.clientX);};
  divider.onpointermove=e=>{if(divider.hasPointerCapture(e.pointerId))move(e.clientX);};
  divider.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(s.cut*innerWidth+(e.key==='ArrowRight'?18:-18));}
  };
  el('link').onclick=async()=>{
    play(false);
    const data={...s,time:+s.time.toFixed(4),cut:+s.cut.toFixed(4)};
    const url=new URL(location.href);url.hash=encodeURIComponent(JSON.stringify(data));
    try{history.replaceState(null,'',url);}catch{}
    try{await navigator.clipboard.writeText(url.href);msg('Ссылка на кадр скопирована');}
    catch{window.prompt('Ссылка на кадр',url.href);}
  };
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.code==='Escape'){if(root.hidden)hide();open(false);}
    if(e.code==='KeyH')hide();
    if(e.code==='KeyB')look(s.look==='base'?'ink':'base');
    if(e.code==='KeyC')look(s.look==='split'?'ink':'split');
    if(e.code==='KeyV'){if(root.hidden)hide();open(drawer.hidden);}
    if(e.code==='Space'&&!e.target.matches('input[type=checkbox]')){e.preventDefault();play(!playing);}
    if(/^Digit[123]$/.test(e.code))pose([4,5.83,7.77][Number(e.code.slice(-1))-1]);
  });
  document.addEventListener('visibilitychange',()=>{prev=0;});
  el('viewport').onwheel=e=>{e.preventDefault();change({view:Math.round(clamp(s.view*Math.exp(e.deltaY*.0011),4.7,18)*10)/10});};
  lab.set=values=>{play(false);apply(values);sync();paint();};
  lab.play=play;lab.running=()=>playing;
  open(false);sync();return sync;
}
