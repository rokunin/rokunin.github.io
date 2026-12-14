import {GS} from '../../car-proto-next/src/game/state.ts';

// 100% is the base game's initial pixel density. Scale changes are explicit,
// independent of lighting, frame time, shader compilation and background tabs.
export function display(game){
  const renderer=game.renderer, canvas=renderer.domElement, info=renderer.info;
  let scale=100,seconds=0,frames=0,started=false;
  info.autoReset=false;
  const panel=document.getElementById('videoMenu');
  const resolution=panel.querySelector('[data-size]');
  const stats=panel.querySelector('[data-stats]');
  function resize(){
    const ratio=Math.min(devicePixelRatio,game.COARSE?1.5:2)*scale/100;
    if(ratio!==GS.PR){
      GS.PR=ratio;
      renderer.setPixelRatio(ratio);
      GS.composer.setPixelRatio(ratio);
    }
    GS.fxaaPass?.uniforms.resolution.value.set(1/canvas.width,1/canvas.height);
    resolution.textContent=canvas.width+' × '+canvas.height;
  }
  // The original resize listener runs first and updates both logical sizes.
  addEventListener('resize',resize);
  function apply(state){
    scale=state.scale;
    resize();
    if(GS.fxaaPass)GS.fxaaPass.enabled=state.fxaa;
  }
  function frame(dt){
    // Read the previous full frame, including shadows and the wet mirror,
    // before Three's per-pass counters are reset. Exclude the lobby thumbnails.
    if(started&&dt>0&&!document.hidden&&!panel.hidden){
      seconds+=dt;frames++;
      if(seconds>=.5){
        const {triangles,calls}=info.render;
        const fps=frames/seconds;
        stats.textContent=(fps<10?fps.toFixed(1):Math.round(fps))+' FPS  ·  '+(triangles/1000).toFixed(1)+'k tris  ·  '+calls+' draws';
        seconds=frames=0;
      }
    }
    started=!panel.hidden;
    info.reset();
  }
  document.addEventListener('visibilitychange',()=>{seconds=frames=0;started=false;});
  return {frame,apply};
}
