// Lab-only controller. Roman reviews the look; checks cover compilation and controls.
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  for (let i=0;i<600&&!window.__dbg;i++) await sleep(100);
  if(!window.__dbg) throw new Error('Не загрузилась тестовая сцена');
  const d=window.__dbg,hx=window.__hx,run=(body,a)=>(new Function('d','a',body))(d,a);
  document.querySelector('#rides button[data-ride=halo]').click();
  for(let i=0;i<300&&!(d.car&&d.car.alive&&d.ride==='halo');i++)await sleep(100);
  d.car.maxHp=1e6;d.car.hp=1e6;await sleep(1200);
  const look=createLabLighting(d),st=look.state,SCENES=__SCENES__,STAGE=__STAGE__,STORE='chubzLab2';
  const hash=new URLSearchParams(location.hash.slice(1)),requested=Number(hash.get('s')??9);
  const cur=Number.isInteger(requested)&&requested>=0&&requested<SCENES.length?requested:9;
  let saved={};try{saved=JSON.parse(hash.get('settings')||localStorage.getItem(STORE)||'{}');}catch(_){}
  for(const key of Object.keys(st))if(typeof saved?.[key]===typeof st[key]&&(typeof st[key]!=='number'||Number.isFinite(saved[key])))st[key]=saved[key];
  if(hash.get('look')==='new')st.enhanced=true;
  let ready=false,busy=true,time=3,lastTick=0,ratio=0;
  const controls=[],save=()=>{try{localStorage.setItem(STORE,JSON.stringify(st));}catch(_){}};
  const css=document.createElement('style');css.textContent=`
#lab{position:fixed;top:10px;right:10px;z-index:99999;width:290px;max-width:calc(100vw - 20px);max-height:calc(100dvh - 20px);overflow:auto;box-sizing:border-box;background:#17131ef0;color:#eee;font:12px/1.4 system-ui,sans-serif;border:1px solid #ffffff30;border-radius:10px;padding:10px 12px;box-shadow:0 6px 24px #0006}
#lab label{display:flex;align-items:center;gap:6px;margin:7px 0}#lab label span{flex:0 0 118px}#lab input[type=range]{min-width:50px;flex:1;accent-color:#ffc886}#lab input[type=checkbox]{accent-color:#ffc886}
#lab b{flex:0 0 32px;text-align:right;font-weight:400;color:#c5bfcd}#lab button{background:#302738;color:#eee;border:1px solid #ffffff26;border-radius:5px;padding:6px 8px;margin:2px 3px 2px 0;font:inherit;cursor:pointer}#lab button.on{background:#ffc886;color:#201a10;border-color:#ffc886}#lab button:focus-visible{outline:2px solid white;outline-offset:2px}
#labhead{display:flex;align-items:center;justify-content:space-between;font-weight:600}#labhead small{display:block;font-weight:400;color:#aaa2b4}#lab.min>:not(#labhead){display:none}#labscenes{display:flex;flex-wrap:wrap}#labscenes button{font-size:11px}#labst{margin-top:6px;color:#b6adbf}#lab details{border-top:1px solid #ffffff15;margin-top:8px;padding-top:7px}#lab summary{cursor:pointer;color:#ffc886;font-weight:600}#lab .hint{font-size:11px;color:#aaa2b4;margin:7px 0}.labkeep>:not(.labkeep):not(#lab):not(script):not(style){display:none!important}
@media(max-width:600px){#lab{width:270px;font-size:11px}#lab label span{flex-basis:110px}}
`;
  document.head.appendChild(css);
  const el=document.createElement('div');el.id='lab';document.body.appendChild(el);
  for(const ev of ['pointerdown','pointerup','mousedown','mouseup','click','touchstart','touchend','keydown','wheel'])el.addEventListener(ev,e=>e.stopPropagation());
  el.innerHTML='<div id="labhead"><span>Лаборатория света<small>Проба 2 · car-proto-next</small></span><button id="labmin" aria-label="Свернуть панель">—</button></div><div id="labcompare"></div><div id="labst">Подготовка сцены…</div><p class="hint">Один ракурс, два варианта. Движение воздуха можно остановить.</p><details><summary>Сцена</summary><div id="labscenes"></div></details>';
  const status=el.querySelector('#labst'),compare=el.querySelector('#labcompare');
  el.querySelector('#labmin').onclick=()=>el.classList.toggle('min');
  const button=(parent,text,action)=>{const b=document.createElement('button');b.textContent=text;b.onclick=action;parent.appendChild(b);return b;};
  function syncButtons(){
    baseButton.classList.toggle('on',!st.enhanced);newButton.classList.toggle('on',st.enhanced);
    baseButton.setAttribute('aria-pressed',String(!st.enhanced));newButton.setAttribute('aria-pressed',String(st.enhanced));
    pauseButton.textContent=st.animate?'Пауза воздуха':'Движение воздуха';
  }
  const change=()=>{save();syncButtons();if(ready&&!busy)render(true);};
  const baseButton=button(compare,'Базовый',()=>{st.enhanced=false;change();});
  const newButton=button(compare,'Новый',()=>{st.enhanced=true;change();});
  const pauseButton=button(compare,'Пауза воздуха',()=>{st.animate=!st.animate;change();});
  SCENES.forEach((s,i)=>{
    const b=button(el.querySelector('#labscenes'),s.label,()=>{if(i===cur)return;const next=new URL(location.href);next.hash=new URLSearchParams({s:String(i)}).toString();location.replace(next.href);location.reload();});
    if(i===cur)b.classList.add('on');
  });
  const section=(title,open=false)=>{const box=document.createElement('details');box.open=open;const s=document.createElement('summary');s.textContent=title;box.appendChild(s);el.appendChild(box);return box;};
  function slider(parent,name,key,min,max,step){
    st[key]=Math.min(max,Math.max(min,st[key]));
    const label=document.createElement('label'),span=document.createElement('span'),input=document.createElement('input'),out=document.createElement('b');
    span.textContent=name;input.type='range';input.min=min;input.max=max;input.step=step;input.setAttribute('aria-label',name);
    const sync=()=>{input.value=st[key];out.textContent=Number(st[key].toFixed(2));};sync();controls.push(sync);
    input.oninput=()=>{st[key]=+input.value;sync();change();};label.append(span,input,out);parent.appendChild(label);
  }
  function check(parent,name,key){
    const label=document.createElement('label'),input=document.createElement('input'),span=document.createElement('span');
    input.type='checkbox';span.textContent=name;span.style.flex='1';
    const sync=()=>{input.checked=st[key];};sync();controls.push(sync);
    input.onchange=()=>{st[key]=input.checked;change();};label.append(input,span);parent.appendChild(label);
  }
  let box=section('Локальный свет',true);
  check(box,'Включить локальные огни','local');check(box,'Тени от огней','shadows');
  slider(box,'Яркость огней','localPower',0,3,0.05);slider(box,'Общий свет','ambient',0.15,1.2,0.05);
  box=section('Контактные тени',true);check(box,'Контактные тени','ao');
  slider(box,'Сила затемнения','aoPower',0,5,0.1);slider(box,'Радиус, м','aoRadius',0.2,2.5,0.05);check(box,'Только затемнение','aoOnly');
  box=section('Дымка');check(box,'Дымка у земли','mist');
  slider(box,'Плотность','mistDensity',0,1,0.025);slider(box,'Высота, м','mistHeight',0.25,4,0.05);
  slider(box,'Неоднородность','mistPatch',0,1,0.05);slider(box,'Свет в дымке','mistLight',0,3,0.05);
  box=section('Дым и пыль');check(box,'Показывать дым и пыль','particles');check(box,'Освещать частицы','particleLight');
  slider(box,'Количество','particleAmount',0,1,0.05);slider(box,'Скорость воздуха','speed',0.1,2,0.1);
  box=section('Материалы поверхностей');check(box,'Обработка поверхностей','surfaces');
  slider(box,'Износ и пятна','wear',0,1,0.05);slider(box,'Мокрота','wetness',0,1,0.05);slider(box,'Рельеф','relief',0,2,0.05);
  box=section('Свечение');slider(box,'Сохранение цвета','hueKeep',0,1,0.05);
  const bottom=document.createElement('div');bottom.style.marginTop='10px';el.appendChild(bottom);
  button(bottom,'Сбросить',()=>{Object.assign(st,look.defaults);for(const sync of controls)sync();time=3;change();});
  button(bottom,'Ссылка с настройками',async()=>{
    const url=new URL(location.href);url.hash=new URLSearchParams({s:String(cur),settings:JSON.stringify(st)}).toString();
    try{await navigator.clipboard.writeText(url.href);status.textContent='Ссылка скопирована';}
    catch(_){const field=document.createElement('input');field.value=url.href;field.style.width='100%';bottom.appendChild(field);field.select();status.textContent='Скопируй ссылку из поля';}
  });
  syncButtons();
  function render(force=false){
    if(!ready||busy)return;
    const wanted=Math.min(devicePixelRatio,1.25);
    if(ratio!==wanted){ratio=wanted;d.renderer.setPixelRatio(ratio);d.composer.setPixelRatio(ratio);}
    d.camera.updateMatrixWorld(true);look.update(time,force);
    const rt=d.composer.renderTarget1;
    for(const p of d.composer.passes)if(p.uniforms?.resolution)p.uniforms.resolution.value.set(1/rt.width,1/rt.height);
    d.gradePass.uniforms.time.value=1;d.gradePass.uniforms.hurt.value=0;d.gradePass.uniforms.lowHp.value=0;
    d.composer.render();
  }
  async function stage(s){
    busy=true;if(d.ride!==s.ride){hx.thaw();d.setRide(s.ride);await sleep(600);}
    let x=s.x,z=s.z;if(x===null)[x,z]=[d.LAIR_POS.x-12,d.LAIR_POS.z+6];
    run(STAGE+s.extra+'\nwindow.__hx.step(a[5],1/30);',[7,x,z,s.h,s.rng,s.n]);
    for(let i=0;i<3000&&hx.queue>0;i++)await sleep(20);
    if(hx.queue>0)throw new Error('Сцена не завершила подготовку');await sleep(120);
    run((s.nudge||'')+`d.calm();d.car.vel.set(0,0,0);d.camFocus.copy(d.car.pos);d.camera.position.copy(d.car.pos).add(d.ISO_OFFSET);d.camera.lookAt(d.camFocus);d.camera.updateMatrixWorld();`);
    look.place(d.car.pos,cur===9);busy=false;ready=true;render(true);
    status.textContent=s.label+' · игра '+d.BUILD;window.__lab.ready=true;
  }
  window.__lab={version:2,ready:false,look,state:st,U:look.U,pass:look.pass,render,SCENES,
    set(values){for(const key of Object.keys(st))if(typeof values[key]===typeof st[key]&&(typeof values[key]!=='number'||Number.isFinite(values[key])))st[key]=values[key];for(const sync of controls)sync();change();},get time(){return time;}};
  for(let n=d.renderer.domElement;n&&n!==document.body;n=n.parentElement)n.classList.add('labkeep');document.body.classList.add('labkeep');
  addEventListener('resize',()=>setTimeout(()=>render(true),100));
  await stage(SCENES[cur]);
  function tick(now){
    if(ready&&!busy&&st.animate&&!document.hidden&&now-lastTick>=1000/30){time+=Math.min((now-lastTick)/1000,0.05)*st.speed;lastTick=now;render();}
    else if(!st.animate||document.hidden)lastTick=now;
    requestAnimationFrame(tick);
  }
  lastTick=performance.now();requestAnimationFrame(tick);
})().catch(error=>{
  console.error(error);window.__labError=String(error.stack||error);
  const message=document.createElement('pre');message.id='lab';message.textContent='Лаборатория не запустилась: '+error.message;
  message.style.cssText='position:fixed;inset:20px;background:#281822;color:white;padding:20px;z-index:100000;white-space:pre-wrap';document.body.appendChild(message);
});
