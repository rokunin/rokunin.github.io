(async function initLab3(){
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const SCENES=__SCENES__, STAGE=__STAGE__;
  const hash=new URLSearchParams(location.hash.slice(1)), req=Number(hash.get('s')??10);
  const id=Number.isInteger(req)&&SCENES[req]?req:10,s=SCENES[id];
  for(let i=0;i<1200&&!window.__dbg;i++)await sleep(100);
  if(!window.__dbg)throw new Error('Не запустился WebGL 2');
  const d=window.__dbg,hx=window.__hx,run=(body,a)=>(new Function('d','a',body))(d,a);
  d.MUSIC.tick=()=>{};d.SFX.play=()=>{};
  document.querySelector('#rides button[data-ride=halo]').click();
  for(let i=0;i<300&&!(d.car?.alive&&d.ride==='halo');i++)await sleep(100);
  d.car.maxHp=d.car.hp=1e6;
  await sleep(1200);
  const look=createLabLighting(d);
  if(d.ride!==s.ride){hx.thaw();d.setRide(s.ride);await sleep(600);}
  let {x,z}=s;
  if(x===null)[x,z]=[d.LAIR_POS.x-12,d.LAIR_POS.z+6];
  run(STAGE+s.extra+'\nwindow.__hx.step(a[5],1/30);',[7,x,z,s.h,s.rng,s.n]);
  for(let i=0;i<3000&&hx.queue>0;i++)await sleep(20);
  if(hx.queue>0)throw new Error('Сцена не завершила подготовку');
  await sleep(120);
  run((s.nudge||'')+`d.calm();d.car.vel.set(0,0,0);d.camFocus.copy(d.car.pos);d.camera.position.copy(d.car.pos).add(d.ISO_OFFSET);d.camera.lookAt(d.camFocus);d.camera.updateMatrixWorld();`);
  hx.sub=0; // No more simulation while comparing. Only the lab clock can advance.
  look.place(d.car.pos,id===9);
  const studio=makeStudio(d,look,id),{st,defaults}=studio;
  let time=Math.min(1e5,Math.max(0,Number(hash.get('time')??3)))||3,last=performance.now(),ratio=0;
  let sync=()=>{};
  const limits={wet:[0,1],reflection:[0,1],shafts:[0,1.5],rain:[0,1],ambient:[.2,2],lights:[0,2],glow:[0,.8],ink:[0,1],shade:[0,1.7],mode:[0,2],zoom:[.75,2.4]};
  function apply(values) {
    for(const k of Object.keys(defaults)) {
      const v=values?.[k];
      if(typeof v!==typeof defaults[k])continue;
      if(typeof v==='boolean')st[k]=v;
      else if(Number.isFinite(v)){const [lo,hi]=limits[k];st[k]=Math.min(hi,Math.max(lo,k==='mode'?Math.round(v):v));}
    }
  }
  try{apply(JSON.parse(hash.get('settings')||'{}'));}catch{}
  if(hash.get('look')==='old')st.newLook=false;
  function render(force=false) {
    const target=Math.min(devicePixelRatio,1.5,Math.sqrt(3000000/(innerWidth*innerHeight)));
    if(target!==ratio){ratio=target;d.renderer.setPixelRatio(ratio);d.composer.setPixelRatio(ratio);force=true;}
    d.camera.zoom=st.zoom;d.camera.updateProjectionMatrix();d.camera.updateMatrixWorld(true);
    studio.update(time,force);
    const rt=d.composer.renderTarget1;
    for(const p of d.composer.passes)if(p.uniforms?.resolution)p.uniforms.resolution.value.set(1/rt.width,1/rt.height);
    d.gradePass.uniforms.time.value=1;d.gradePass.uniforms.hurt.value=0;d.gradePass.uniforms.lowHp.value=0;
    d.composer.render();
  }
  const lab=window.__lab={version:3,ready:false,look,studio,state:st,render,SCENES,id,limits,defaults,
    set(values){apply(values);sync();render(true);},get time(){return time;},reset(){time=3;this.set(defaults);}};
  document.body.classList.add('lab3');
  d.renderer.domElement.classList.add('stage3');
  for(const event of ['pointerdown','mousedown','touchstart','touchend','wheel','keydown','keyup','click']){
    document.body.addEventListener(event,e=>e.stopPropagation());
  }
  const css=document.createElement('style');css.textContent='.lab3>:not(.stage3):not(#lab):not(#boot3):not(style):not(script){display:none!important}.stage3{cursor:default;pointer-events:none}';
  document.head.append(css);
  render(true);
  if(typeof controls3==='function')sync=controls3(lab);
  document.getElementById('boot3')?.remove();
  lab.ready=true;
  let pending;
  addEventListener('resize',()=>{clearTimeout(pending);pending=setTimeout(()=>render(true),80);});
  function tick(now){
    if(st.animate&&!document.hidden&&now-last>=1000/30){time+=Math.min((now-last)/1000,.065);last=now;render();}
    if(!st.animate||document.hidden)last=now;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})().catch(err=>{console.error(err);window.__labError=String(err.stack||err);window.lab3Fail('Не удалось открыть лабораторию. '+err.message);});
