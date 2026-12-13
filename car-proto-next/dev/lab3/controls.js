function controls3(lab){
  const {state:st,SCENES,id,limits}=lab;
  const styles=document.createElement('style');
  styles.textContent=`
  #lab{--ink:#071321;--gold:#ffba51;--glass:rgba(9,18,31,.94);font:500 14px/1.35 system-ui,sans-serif;color:#f5f8ff;position:fixed;inset:0;pointer-events:none;z-index:10700;touch-action:manipulation}
  #lab *{box-sizing:border-box}#lab [hidden]{display:none!important}
  #lab button,#lab input{pointer-events:auto;font:inherit;cursor:pointer}
  #lab button{border:0;background:transparent;color:inherit;display:flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:0 12px;border-radius:10px;font-weight:650;transition:background .15s,color .15s}
  #lab svg{width:20px;height:20px;flex-shrink:0;stroke-width:1.75;stroke:currentColor;fill:none;stroke-linecap:round;stroke-linejoin:round}
  #lab :focus-visible:not(.drag3){outline:2px solid #ffdd87;outline-offset:3px}
  #lab button:hover{background:#ffffff1a}#lab button[aria-pressed=true],#lab button[aria-expanded=true]{background:var(--gold);color:var(--ink)}
  #lab .plate{pointer-events:auto;background:var(--glass);border-radius:15px;box-shadow:0 6px 26px #050e2160,inset 0 0 0 1px #e2ecff2b}
  #lab .name{display:flex;gap:11px;align-items:center;position:absolute;top:24px;left:27px;text-shadow:0 2px 6px #051120,0 1px 14px #061324}
  #lab .name strong{font:42px/.94 Londrina,system-ui;color:var(--gold);letter-spacing:.5px;transform:rotate(-5deg);-webkit-text-stroke:.6px #201929;paint-order:stroke fill}
  #lab .name span{font:750 13px ui-monospace,monospace;letter-spacing:1px;color:#fff4d8;border-left:1px solid #ffffff80;padding:2px 0 2px 11px}
  #lab .top{display:flex;align-items:center;gap:4px;padding:5px;position:absolute;right:22px;top:20px}
  #lab .dock3{position:absolute;bottom:max(24px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:4px;padding:6px;max-width:calc(100vw - 20px)}
  #lab .sep{height:23px;width:1px;background:#ffffff30;margin:0 4px;flex:none}
  #lab .sq{min-width:40px;padding:0 9px}
  #lab .scene3{min-width:150px;justify-content:space-between}
  #lab .scene3 span{max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #lab .scene3 svg:last-child{width:14px}
  #lab .drawer{position:absolute;max-height:calc(100dvh - 177px);overflow:auto;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#506178 transparent}
  #lab .tune{width:min(316px,calc(100vw - 32px));top:80px;right:22px;padding:18px}
  #lab .tune h3{margin:0 0 14px;display:flex;justify-content:space-between;font-size:16px;align-items:baseline}
  #lab .tune h3 small{font-size:12px;color:#9daec2;font-weight:500}
  #lab .tune h4{margin:14px 0 8px;padding-top:12px;border-top:1px solid #eeeeff20;letter-spacing:1px;text-transform:uppercase;font-size:12px;color:#a6bdd5}
  #lab .tune label{display:flex;align-items:center;gap:9px;min-height:33px;font-weight:500}
  #lab .tune label span{width:111px;flex:none}#lab input{accent-color:var(--gold);margin:0;min-width:36px}
  #lab input[type=range]{width:100%;touch-action:pan-y}#lab input[type=checkbox]{min-width:17px;width:17px;height:17px}
  #lab output{width:35px;flex:none;color:#b9cbda;font:13px ui-monospace,monospace;text-align:right}
  #lab .profiles,#lab .links{display:flex;gap:4px}
  #lab .profiles button{padding:0 8px;flex:1}#lab .profiles button[aria-pressed=false]{background:#ffffff0e}
  #lab .links{margin-top:12px}#lab .links button{flex:1;background:#233247;padding:0 10px}
  #lab .shots{width:265px;left:0;bottom:calc(100% + 10px);padding:7px;display:grid;gap:2px}
  #lab .shots button{justify-content:flex-start;padding:0 14px}
  #lab .shots button span{font:13px ui-monospace,monospace;opacity:.73;padding-right:6px}
  #lab .wipe{position:absolute;inset:0;pointer-events:none}#lab .wipe canvas{width:100%;height:100%;position:absolute;inset:0}
  #lab .drag3{position:absolute;top:0;bottom:0;left:50%;width:40px;transform:translateX(-50%);pointer-events:auto;cursor:ew-resize;touch-action:none;display:grid;place-items:center}
  #lab .drag3:focus{outline:none}#lab .drag3:focus-visible svg{outline:2px solid #ffbc57}#lab .drag3:before{content:'';position:absolute;inset:0 19px;background:#fff3dd;box-shadow:0 0 7px #12213780}
  #lab .drag3 svg{z-index:1;background:#ffe4ad;color:#112336;border:2px solid #fff3dd;border-radius:50%;width:36px;height:36px;padding:6px}
  #lab .note3{position:fixed;top:86px;left:50%;transform:translateX(-50%);padding:11px 16px;max-width:85vw}
  #lab .note3 input{width:100%;color:#fff;background:#13243d;border:1px solid #ccd7e880;padding:7px}
  @media(max-width:670px){
    #lab .name{top:19px;left:14px;gap:8px}#lab .name strong{font-size:33px}#lab .name span{padding-left:8px;font-size:12px}
    #lab .top{top:11px;right:11px}#lab .top button span{display:none}
    #lab .dock3{bottom:max(13px,env(safe-area-inset-bottom));gap:1px;padding:5px}
    #lab .dock3 button{padding:0 9px;white-space:nowrap}#lab .dock3 .scene3{min-width:0;max-width:36vw;flex:1;gap:4px}
    #lab .scene3 svg:first-child{display:none}#lab .sep{margin:0 2px}
    #lab .drawer{max-height:calc(100dvh - 150px)}#lab .tune{top:70px;right:12px}
    #lab .dock3 .switch3{padding:0 9px;min-width:41px}#lab .switch3 span{display:none}
  }
  @media(max-height:500px){#lab .top{top:7px;right:8px}#lab .name{top:14px;left:14px}
    #lab .dock3{bottom:8px}#lab .tune{top:62px;right:8px}#lab .drawer{max-height:calc(100dvh - 133px)}}
  `;
  document.head.append(styles);
  const el=document.createElement('div');el.id='lab';
  const svg=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
  const pause=svg('M8 5v14M16 5v14'),play=svg('M6 4l13 8-13 8z');
  el.innerHTML=`
    <div class="wipe" hidden><canvas></canvas><div class="drag3" tabindex="0" role="slider" aria-label="Граница сравнения" aria-valuemin="4" aria-valuemax="96"></div></div>
    <div class="name"><strong>CHUBZ</strong><span>LAB 03</span></div>
    <div class="top plate">
      <button id="tune3" aria-label="Настройки" aria-expanded="false"></button>
      <button id="hide3" class="sq" aria-label="Скрыть интерфейс" title="Скрыть интерфейс (H). Клик вернёт его"></button>
    </div>
    <div class="tune drawer plate" hidden>
      <h3>Свет и материалы <small>Билд 152</small></h3>
      <div class="profiles"></div><div class="fields"></div>
      <div class="links"><button id="reset3">Сбросить</button><button id="share3">Ссылка на кадр</button></div>
    </div>
    <div class="dock3 plate">
      <button id="scene3" class="scene3" aria-expanded="false" aria-label="Выбрать сцену"></button>
      <div class="sep"></div>
      <button id="old3" class="switch3" aria-label="Лаба 02"><span>Лаба</span> 02</button>
      <button id="new3" class="switch3" aria-label="Лаба 03"><span>Лаба</span> 03</button>
      <button id="split3" class="sq" aria-label="Сравнить" title="Сравнить на одном кадре"></button>
      <div class="sep"></div>
      <button id="play3" class="sq"></button>
      <div class="shots drawer plate" hidden></div>
    </div>
    <div class="note3 plate" hidden role="status"></div>`;
  document.body.append(el);
  const $=q=>el.querySelector(q),btn=(name,html,fn)=>{const b=$('#'+name+'3');if(html)b.innerHTML=html;b.onclick=fn;return b;};
  const drawer=$('.tune'),shots=$('.shots'),wipe=$('.wipe'),handle=$('.drag3'),still=$('.wipe canvas'),note=$('.note3');
  let activeSplit=false,previousMotion=false,percent=50,noteTimer;
  const panel=(name='')=>{
    drawer.hidden=name!=='tune';shots.hidden=name!=='scene';
    $('#tune3').setAttribute('aria-expanded',!drawer.hidden);$('#scene3').setAttribute('aria-expanded',!shots.hidden);
  };
  function hide(){panel();el.hidden=true;}
  function toast(msg){clearTimeout(noteTimer);note.textContent=msg;note.hidden=false;noteTimer=setTimeout(()=>note.hidden=true,2800);}
  function position(v) {
    percent=Math.min(96,Math.max(4,Math.round(v)));
    still.style.clipPath='inset(0 '+(100-percent)+'% 0 0)';
    handle.style.left=percent+'%';handle.setAttribute('aria-valuenow',percent);
  }
  handle.innerHTML=svg('M8 6l-6 6 6 6M16 6l6 6-6 6');
  handle.onpointerdown=e=>{handle.setPointerCapture(e.pointerId);position(e.clientX/innerWidth*100);};
  handle.onpointermove=e=>{if(handle.hasPointerCapture(e.pointerId))position(e.clientX/innerWidth*100);};
  handle.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft')position(percent+(e.key==='ArrowRight'?2:-2));};
  function capture(){
    const canvas=window.__dbg.renderer.domElement;
    lab.set({newLook:false,animate:false});
    still.width=canvas.width;still.height=canvas.height;still.getContext('2d').drawImage(canvas,0,0);
    lab.set({newLook:true});position(percent);wipe.hidden=false;
  }
  function stopSplit(){
    if(!activeSplit)return;
    activeSplit=false;wipe.hidden=true;st.animate=previousMotion;
  }
  function change(values){
    stopSplit();lab.set(values);
  }
  function choose(on){panel();change({newLook:on});}
  const old=btn('old',null,()=>choose(false)),modern=btn('new',null,()=>choose(true));
  const split=btn('split',svg('M12 2v20M8 5H3v14h5M16 5h5v14h-5M6 9v6M18 9v6'),()=>{
    panel();
    if(activeSplit){stopSplit();sync();return;}
    activeSplit=true;previousMotion=st.animate;capture();
  });
  const motion=btn('play',null,()=>{panel();if(activeSplit){stopSplit();lab.set({animate:true});}else lab.set({animate:!st.animate});});
  btn('scene',svg('M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M16 8h.1')+'<span>'+SCENES[id].label+'</span>'+svg('M5 15l7-7 7 7'),()=>panel(shots.hidden?'scene':''));
  btn('tune',svg('M4 6h4m4 0h8M4 18h8m4 0h4M8 3v6h4V3zM12 15v6h4v-6z')+'<span>Настройки</span>',()=>panel(drawer.hidden?'tune':''));
  btn('hide',svg('M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6'),hide);
  function urlFor(next,freeze=false) {
    const url=new URL(location.href);
    url.hash=new URLSearchParams({s:next,settings:JSON.stringify(freeze?{...st,animate:false}:st),time:lab.time.toFixed(3)}).toString();return url;
  }
  const order=[10,9,8,7,6,5,4,0,1,2,3];
  for(const n of order) {
    const b=document.createElement('button');b.innerHTML='<span>'+String(n).padStart(2,'0')+'</span>'+SCENES[n].label;
    b.setAttribute('aria-pressed',n===id);shots.append(b);
    b.onclick=()=>{panel();if(n===id)return;stopSplit();const url=urlFor(n);location.replace(url.href);location.reload();};
  }
  const profiles=['Ливень','Закат','Неон'].map((name,i)=>{
    const b=document.createElement('button');b.textContent=name;b.onclick=()=>change({newLook:true,mode:i});$('.profiles').append(b);return b;
  });
  const syncFields=[];
  function section(s){const h=document.createElement('h4');h.textContent=s;$('.fields').append(h);}
  function field(key,label){
    const row=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
    input.setAttribute('aria-label',label);
    if(limits[key]){
      input.type='range';[input.min,input.max]=limits[key];input.step='.01';
      const txt=document.createElement('span');txt.textContent=label;row.append(txt,input,out);
      syncFields.push(()=>{input.value=st[key];out.value=st[key].toFixed(2);});
    }else{
      input.type='checkbox';row.append(input,label);syncFields.push(()=>input.checked=st[key]);
    }
    let raf=0;
    input.oninput=()=>{
      const v=input.type==='checkbox'?input.checked:+input.value;
      cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>change({newLook:true,[key]:v}));
    };
    $('.fields').append(row);
  }
  section('Освещение');field('ambient','Общий свет');field('lights','Фонари');field('shafts','Лучи и дымка');field('glow','Свечение');field('shade','Затемнение');field('shadows','Тени от фонарей');
  section('Поверхности');field('rain','Дождь');field('wet','Лужи');field('reflection','Отражения');field('ink','Контуры');
  section('Кадр');field('zoom','Масштаб');field('props','Новые декорации');
  btn('reset',null,()=>{stopSplit();lab.reset();});
  btn('share',null,async()=>{
    const url=urlFor(id,true);
    try{await navigator.clipboard.writeText(url.href);toast('Ссылка на кадр скопирована');}
    catch{clearTimeout(noteTimer);note.hidden=false;note.innerHTML='<input aria-label="Ссылка на кадр" readonly>';const field=note.querySelector('input');field.value=url.href;field.select();}
  });
  function sync(){
    for(const [b,on] of [[old,!activeSplit&&!st.newLook],[modern,!activeSplit&&st.newLook],[split,activeSplit],...profiles.map((p,i)=>[p,i===st.mode&&st.newLook])])b.setAttribute('aria-pressed',on);
    motion.innerHTML=st.animate?pause:play;
    motion.title=st.animate?'Пауза (пробел)':'Продолжить (пробел)';motion.setAttribute('aria-label',st.animate?'Пауза':'Продолжить');
    syncFields.forEach(fn=>fn());
  }
  let resize;
  addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(()=>{if(activeSplit)capture();},150);});
  document.addEventListener('pointerdown',e=>{if(!el.contains(e.target)){if(el.hidden)el.hidden=false;else panel();note.hidden=true;}},true);
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input'))return;
    if(e.code==='Escape'){panel();el.hidden=false;note.hidden=true;}
    if(e.code==='KeyH'){if(el.hidden)el.hidden=false;else hide();}
    if(e.code==='KeyB')choose(!st.newLook);
    if(e.code==='Space'&&!e.target.matches('button')){e.preventDefault();motion.click();}
  },true);
  sync();return sync;
}
