import {shoot,duration} from './shot.js';
const $=sel=>document.querySelector(sel);
const stage=$('main'),canvas=$('canvas'),status=$('#loading'),scrub=$('#time'),toggle=$('#pause'),speaker=$('#sound');
const params=new URLSearchParams(location.search),capture=params.has('capture');
const width=capture?Math.min(3840,Number(params.get('width'))||1280):Math.max(960,Math.min(1920,Math.round(stage.clientWidth*devicePixelRatio/16)*16));
async function start(){
  if(capture)stage.classList.add('capture');
  const mix=capture?null:fetch('./mix.mp3').then(r=>r.ok?r.blob():null).catch(()=>null);
  const render=await shoot(canvas,width,width*9/16);
  render(0);status.hidden=true;
  if(capture){window.draw=render;return}
  const audio=new Audio();
  // A local blob keeps seeking reliable on static hosts that ignore byte ranges.
  // The download is small enough to finish during the first silent shot.
  speaker.disabled=true;
  mix.then(source=>{
    audio.src=source?URL.createObjectURL(source):'./mix.mp3';
    speaker.disabled=false;
  });
  audio.preload='auto';audio.volume=.85;
  let playing=true,sound=false,raf=0,now=0,last=0,wait=0,drag=false,wasPlaying=false;
  function show(){
    stage.classList.add('active');clearTimeout(wait);
    if(playing&&!drag)wait=setTimeout(()=>stage.classList.remove('active'),2050)
  }
  function quiet(){
    sound=false;audio.pause();speaker.textContent='SOUND OFF';speaker.setAttribute('aria-pressed','false');
    stage.classList.add('muted')
  }
  async function listen(){
    if(!sound||!playing||drag)return;
    try{
      audio.currentTime=now;await audio.play()
    }catch(e){if(e.name!=='AbortError')quiet()}
  }
  function mute(){
    if(speaker.disabled)return;
    if(sound)quiet();
    else{
      sound=true;speaker.textContent='SOUND ON';speaker.setAttribute('aria-pressed','true');
      stage.classList.remove('muted');listen()
    }
    show()
  }
  function draw(){
    render(now);scrub.value=now;
    $('time').textContent='0:'+String(Math.floor(now)).padStart(2,'0')
  }
  function tick(ts){
    if(!playing)return;
    const dt=last?Math.max(0,(ts-last)*.001):0;last=ts;
    if(sound&&audio.readyState>=2&&!audio.paused&&!audio.seeking)now=audio.currentTime;
    else if(!sound||audio.paused)now+=Math.min(.1,dt);
    if(now>=duration||sound&&audio.ended){now=0;listen()}
    draw();raf=requestAnimationFrame(tick)
  }
  function play(on){
    playing=on;last=0;cancelAnimationFrame(raf);
    toggle.textContent=on?'Ⅱ':'▶';
    if(on){listen();raf=requestAnimationFrame(tick)}else audio.pause();
    show()
  }
  function seek(t){
    now=Math.min(duration-.001,Math.max(0,t));last=0;
    draw();if(playing&&sound)audio.currentTime=now;show()
  }
  function full(){
    if(document.fullscreenElement)document.exitFullscreen();
    else if(stage.requestFullscreen)stage.requestFullscreen().catch(()=>{});
  }
  stage.addEventListener('pointermove',show,{passive:true});
  stage.addEventListener('pointerdown',show,{passive:true});
  canvas.onclick=()=>play(!playing);
  toggle.onclick=()=>play(!playing);speaker.onclick=mute;
  $('#full').onclick=full;$('#full').hidden=!document.fullscreenEnabled;
  scrub.max=duration;
  scrub.onpointerdown=e=>{
    drag=true;wasPlaying=playing;scrub.setPointerCapture(e.pointerId);play(false)
  };
  scrub.oninput=()=>seek(+scrub.value);
  scrub.onlostpointercapture=()=>{if(drag){drag=false;play(wasPlaying)}};
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.code==='Space'){if(e.target.nodeName==='BUTTON')return;play(!playing)}
    else if(e.code==='KeyM')mute();
    else if(e.code==='KeyF')full();
    else if(e.code==='ArrowRight')seek(now+2);
    else if(e.code==='ArrowLeft')seek(now-2);
    else if(e.code==='Home')seek(0);
    else return;
    e.preventDefault()
  });
  let resume=false;
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){resume=playing;play(false)}
    else if(resume)play(true)
  });
  quiet();play(true)
}
start().catch(e=>{
  console.error(e);status.hidden=false;status.textContent='WebGL 2 required';
});
