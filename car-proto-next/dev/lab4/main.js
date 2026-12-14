import {T,clamp} from './kit.js';
import {createLights} from '../../src/render/lights.ts';
import {createRenderer} from '../../src/render/renderer.ts';
import {createCamera} from '../../src/render/camera.ts';
import {makePrint} from './print.js';
import {terrain} from './terrain.js';
import {badlands} from './mesa.js';
import {outpost,smash} from './stop.js';
import {buggy,wake,motion,travel} from './buggy.js';
import {controls} from './ui.js';

const initial={time:4,view:7.7,look:'ink',cut:.5,toon:true,print:true,ink:true,sunset:false,props:true,plants:true,dust:true,suspension:true};
function init() {
  const state={...initial};
  const game=createRenderer({});
  const {scene,renderer}=game;
  const {camera,ISO_OFFSET,camFocus}=createCamera(game);
  // Rotate the whole shot about the vertical. Keep the same orthographic
  // elevation as CHUBZ, with the dry wash running left to right on screen.
  ISO_OFFSET.applyAxisAngle(new T.Vector3(0,1,0),-Math.PI/4);
  const lights=createLights(game);
  renderer.domElement.id='viewport';
  scene.fog=new T.Fog(0xf8a862,70,126);
  const print=makePrint(renderer,scene,camera,lights);
  const dirt=terrain(scene);
  const world=badlands(scene,dirt.shade);
  const set=outpost(scene,world,dirt.shade,dirt.mat), impact=smash(scene);
  world.finish();
  const car=buggy(game), dust=wake(scene);
  print.prepare(scene);
  function paint() {
    const t=state.time,p=motion(t), a=innerWidth/innerHeight;
    const widthFloor=state.view<7.7?state.view:7.7+(state.view-7.7)*3.3/10.3;
    const half=Math.max(state.view, widthFloor/a);
    camera.top=half;camera.bottom=-half;camera.left=-a*half;camera.right=a*half;camera.updateProjectionMatrix();
    camFocus.set(p.x+.37,p.y*.46+.76,p.z);
    camera.position.copy(camFocus).add(ISO_OFFSET);
    camera.lookAt(camFocus);camera.updateMatrixWorld(true);
    dirt.update(p,state);
    world.plants.visible=state.plants;
    set(t,state.props);
    impact(p.x,true);
    car.update(p,t,state.suspension);
    dust(t,state.dust);
    print.draw(state,camFocus,car.style);
  }
  function apply(values) {
    for(const [k,v] of Object.entries(initial)){
      const q=values?.[k];
      if(typeof q!==typeof v) continue;
      if(typeof q==='boolean') state[k]=q;
      else if(k==='look'&&['base','ink','split'].includes(q))state.look=q;
      else if(Number.isFinite(q)){
        if(k==='time')state.time=clamp(q,0,travel);
        if(k==='view')state.view=clamp(q,4.7,18);
        if(k==='cut')state.cut=clamp(q,.025,.975);
      }
    }
  }
  try{apply(JSON.parse(decodeURIComponent(location.hash.slice(1))));}catch{}
  print.size();
  const lab={version:4,state,initial,paint,apply,travel,compose:print.compose,ready:false};
  const sync=controls(lab);
  paint();
  let dirty=false;
  addEventListener('resize',()=>{
    if(dirty)return;dirty=true;
    requestAnimationFrame(()=>{dirty=false;print.size();paint();sync();});
  });
  document.getElementById('boot').remove();
  lab.ready=true;
  window.__lab=lab;
}
try{init();}catch(e){window.labFail(e.message);console.error(e);}
