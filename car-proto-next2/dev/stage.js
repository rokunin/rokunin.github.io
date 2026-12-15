// A solo rehearsal on the live map. The driver knows the route, never the camera.
import {T,cyl,mesh,group,beam,clamp} from '../../car-proto-next/dev/lab4/kit.js';
import {GS} from '../../car-proto-next/src/game/state.ts';
import {imprint,cloth,marks} from './film/print.js';
export {installShrines} from './shrine.js';

// Stencils bake their text once. Wait for the game's embedded typefaces.
GS.rehearsal=new URLSearchParams(location.search).get('scene')==='altar';
if(GS.rehearsal){
  await Promise.allSettled(['Londrina','Caveat'].map(f=>document.fonts.load('200px '+f)));
}
const yaw=Math.PI/4,q=Math.SQRT1_2,metal=0x455362,dark=0x22192b;
const basic=(color,opts)=>new T.MeshBasicMaterial({color,...opts});
function paint(scene,pos,map,w,h){
  const m=mesh(scene,new T.PlaneGeometry(w,h),basic(0xdadada,{map,transparent:true,alphaTest:.1,depthWrite:false}),pos.x,.085,pos.z);
  m.rotation.set(-Math.PI/2,yaw,0,'YXZ');
  m.castShadow=false;
  return m;
}
function banner(scene,x,z,y,w,h,kind){
  const g=group(scene,x,0,z);
  for(const s of [-1,1]){
    const u=s*(w/2+.38);
    cyl(g,metal,.155,y+h*.63+.3,u,(y+h*.63+.3)/2,0,8,.21);
    for(const t of [-1,1]){
      const v=y+t*h*.355;
      cyl(g,dark,.24,.34,u,v,0);
      beam(g,0x38212a,[u,v,0],[s*w*.429,v,.12],.06)
    }
    for(let i=0;i<3;i++)cyl(g,i===1?0xf9aa25:dark,.36,.33,u,i*.33,0);
    beam(g,metal,[u,0,1.4],[u,2,0],.115);
    beam(g,dark,[u,0,-1.7],[u,2.4,0],.08)
  }
  g.rotation.y=yaw+(kind?-.065:.08);
  const geo=new T.PlaneGeometry(w,h,54,10);
  const m=mesh(g,geo,basic(0xdadada,{map:cloth(kind),side:T.DoubleSide,transparent:true,alphaTest:.16}),0,y,.19);
  m.rotation.x=-.26;m.renderOrder=1;
  const a=geo.attributes.position,arr=a.array.slice();
  return time=>{
    for(let i=0;i<a.count;i++){
      const u=arr[i*3],v=arr[i*3+1],k=1-(u*2/w)**2;
      a.setXYZ(i,u,v-.42*k+.085*k*Math.cos(2.4*u-4*time),k*(.33*Math.sin(1.38*u+time*3+v*.6)+.16*Math.sin(u*2.9+time*4)))
    }
    a.needsUpdate=true
  }
}
function press(G,pos){
  // One circular die, in world metres. Its ground trace and ink use the
  // same axes, radius and origin. Only the handle and glove compress.
  const die=group(G.scene,pos.x,0,pos.z);
  const plate=group(die,0,0,0),radius=8.65;
  const glove=G.makeHand2D(1.19);
  const handle=group(plate,0,1.68,0);
  handle.add(glove);
  const step=(r,y,h,col,bottom=r)=>cyl(plate,col,r,h,0,y+h/2,0,40,bottom);
  step(radius,0,.47,dark);
  step(radius+.11,.47,.23,0xbf3927);
  step(radius+.20,.7,.78,0xb85b23);
  step(radius-.17,1.48,.29,0xffbb52,radius+.2);
  step(radius-.18,1.77,.08,0xffcc66);
  for(const r of [radius-.55,radius-1.0]){
    const edge=mesh(plate,new T.TorusGeometry(r,.08,5,40),0x91401a,0,1.87,0);
    edge.rotation.x=Math.PI/2;
  }
  // Turned lacquered wood, narrow waist and an oversized round grip.
  const profile=[[0,0],[4,0],[4,.45],[3.77,.75],[2.5,1.17],[1.37,2],[1,3.8],
    [1.08,4.48],[1.9,5.25],[2.37,6.1],[2.48,6.85],[2.24,7.65],[1.6,8.24],[.8,8.55],[0,8.61]];
  mesh(handle,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),28),
    new T.MeshStandardMaterial({color:0xe32d1d,roughness:.31,metalness:.1}));
  for(const [r,y,h,color] of [[4.13,.37,.31,dark],[3.96,.68,.22,0xffaf39],[1.36,4.45,.41,0x632128],[1.42,4.57,.16,0xffbd3e]]){
    cyl(handle,color,r,h,0,y,0,28);
  }
  glove.position.set(-.37,5.65,0);
  die.rotation.y=yaw+.25;
  const mark=paint(G.scene,pos,imprint(),2*radius,2*radius);
  mark.rotation.y=die.rotation.y;
  mark.name='Seal print';plate.name='Rubber stamp';
  mark.material.color.setScalar(.83);
  mark.visible=plate.visible=false;
  const hit=5.87;
  return t=>{
    const f=t-hit;
    plate.visible=f>-1.46&&f<1.17;
    if(plate.visible){
      // Show the stamp side-on, square the plate to the tiles, hit, then lift.
      const enter=clamp((f+1.46)/.62),down=clamp((f+.43)/.43),up=clamp((f-.17)/.94);
      const squash=f<0?0:Math.sin(Math.PI*clamp(f/.20));
      plate.position.y=9.8+24*(1-enter)**2-9.8*down**3+35*up*up;
      plate.rotation.x=-.48*(1-down)+.24*up;
      plate.rotation.z=.16*(1-down);
      handle.scale.y=1-.19*squash;
      G.handPose(glove,.5,0,-.14+.09*down,'half');
    }
    if(!mark.visible&&f>=0){
      mark.visible=true;GS.shake=.78;
      G.SFX.play('tent_slam',pos);
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5,v=pos.clone();
        v.x+=radius*Math.cos(a);v.z+=radius*Math.sin(a);
        G.burst(v,0xdfaa69,4,1.65,5,.34);
      }
    }
  };
}
function controls(G,stage){
  const canvas=G.renderer.domElement;
  canvas.classList.add('road-view');
  const css=document.createElement('style');
  css.textContent=`
    body > :not(.road-view,#unload,#road-controls){display:none!important}
    body #unload{pointer-events:none;background:transparent!important;box-shadow:none!important;border:none!important;padding:0!important}
    #unload canvas{display:block;width:48px;height:48px}
    #road-controls{position:fixed;bottom:max(14px,env(safe-area-inset-bottom));right:16px;display:flex;gap:6px;z-index:90}
    #road-controls button,#road-controls a{font: bold 16px system-ui;cursor:pointer;background:#201b2aeb;border:2px solid #ffe4a3;border-radius:8px;color:#ffe4a3;text-decoration:none;min-width:40px;height:40px;box-sizing:border-box;display:grid;place-items:center}
    #road-controls button:hover,#road-controls a:hover{color:#60edff;border-color:#60edff}
  `;
  document.head.append(css);
  document.getElementById('unload').replaceChildren(marks.key().image);
  const ui=document.createElement('div');ui.id='road-controls';
  ui.innerHTML='<button title="Pause (Space)">Ⅱ</button><button title="Replay (R)">↻</button><a title="Back to game (Esc)" href="./">×</a>';
  document.body.append(ui);
  const [toggle,replay]=ui.children;
  function pause(){
    if(stage.finished){location.reload();return}
    stage.paused=!stage.paused;
    const ctx=G.SFX.ctx;
    if(ctx)(stage.paused?ctx.suspend():ctx.resume()).catch(()=>{});
    toggle.textContent=stage.paused?'▶':'Ⅱ';
    toggle.title=stage.paused?'Play (Space)':'Pause (Space)';
  }
  toggle.onclick=pause;
  replay.onclick=()=>location.reload();
  stage.end=()=>{pause();stage.finished=true;toggle.hidden=true;toggle.style.display='none'};
  addEventListener('keydown',e=>{
    if(e.code==='Escape')location.assign('./');
    if(e.code==='KeyR')location.reload();
    if(e.code==='Space'&&!e.repeat)pause();
    e.stopImmediatePropagation();e.preventDefault();
  },true);
  for(const ev of ['pointerdown','mousedown','touchstart','click'])addEventListener(ev,e=>{
    if(e.target.closest('#road-controls'))return;
    if(ev==='pointerdown'){G.SFX.init();pause()}
    e.stopImmediatePropagation();
  },true);
}
export function startStage(G){
  if(!GS.rehearsal){
    const a=document.createElement('a');
    a.textContent='▶  BOMB VOYAGE!';a.href='?scene=altar&v=162';
    a.style.cssText='font:20px Londrina,system-ui;color:#ffc857;text-decoration:none;letter-spacing:1px';
    document.querySelector('#lobbyStep').append(a);
    return;
  }
  const stage=GS.stage={paused:false,drive};
  G.setRide('buggy');G.startEl.remove();
  G.PH.i=2;G.PH.brk=9999;
  GS.chubInit=true;GS.chubSpawnT=Infinity;GS.raidSent=true;
  const A=G.altars[2],car=G.car;
  // On narrow screens the road runs up the map instead of across it.
  const narrow=innerWidth/innerHeight<1.23;
  const turn=narrow?Math.min(1.28,Math.acos(Math.min(.75,innerWidth/innerHeight*.66))):0,cs=Math.cos(turn),sn=Math.sin(turn);
  const local=(origin,h,v)=>new T.Vector3(origin.x+(h+v)*q,0,origin.z+(v-h)*q);
  const at=(u,v=0)=>local(A,u*cs+v*sn,v*cs-u*sn);
  car.pos.copy(at(-145));car.heading=3*yaw+turn;G.cartReset();
  G.worldWake();G.updateRising(3);
  A.n=3;G.altarApply(A);
  const nest=G.rocks[0];
  // Reserve the demo lane before the raid. Leave the regular random map untouched.
  for(const o of G.obstacles){
    const x=o.mesh.position.x-A.x,z=o.mesh.position.z-A.z;
    const h=q*(x-z),d=q*(x+z),u=h*cs-d*sn,v=h*sn+d*cs;
    if(u>-165&&u<14&&v>-18&&v<25&&!o.wall)o.mesh.visible=false;
  }
  const ledge=at(-110,-10);
  nest.mesh.visible=true;nest.mesh.position.set(ledge.x,nest.h/2,ledge.z);
  for(let i=0;i<6;i++)G.spawnChub(nest,true).calm=-6;
  const flags=[local(at(-145),narrow?0:4,narrow?20:-10),local(A,narrow?0:-14,narrow?-21.25:-10)].map((p,k)=>{
    return banner(G.scene,p.x,p.z,5.35,15,6.3,k);
  });
  const dir=marks.direction();
  for(const u of [-133,-79,-60,-41,-26]){
    if(narrow && u===-133)continue;  // keep the seal clear on a vertical approach
    const arrow=paint(G.scene,at(u,2),dir,7,5);
    arrow.rotation.y+=turn;
  }
  paint(G.scene,at(-94,9),marks.folk(),9,7).rotation.y+=turn;
  const reticle=new T.Sprite(new T.SpriteMaterial({map:marks.target(),depthTest:false,depthWrite:false}));
  reticle.visible=false;reticle.renderOrder=10;G.scene.add(reticle);
  const stop=narrow?-122:-123;
  const stampOffset=narrow?0:Math.max(-8.5,17-16*innerWidth/innerHeight);
  const slam=press(G,local(at(stop),stampOffset,14));
  G.scene.getObjectByName('aim-reticle').visible=false;
  controls(G,stage);
  let t=0,rig,bomb,thrown=false,offered=false,prev=car.pos.clone();
  const ease=(a,b)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
  function drive(dt){
    t+=dt;
    for(const wave of flags)wave(t);
    slam(t);
    // Pause beside the nest. A hit flings the actual captives towards the buggy.
    const u=-145+(145+stop)*ease(.55,3.65)+(-111-stop)*ease(8.9,10.55)+104*ease(14.55,22.3);
    const v=8.5*ease(14.55,16.3)-6*ease(16.45,19.65);
    car.pos.copy(at(u,v));car.vel.subVectors(car.pos,prev).multiplyScalar(1/Math.max(.0001,dt));
    prev.copy(car.pos);car.speed=car.vel.length();
    if(car.speed>.01)car.heading=Math.atan2(car.vel.x,car.vel.z);
    car.steer=0;
    if(!rig&&t>=3.29){
      const p=at(-102);
      rig=G.makeRig(G.spawnCritter('gremlin',p.x,p.z));
      rig.rig.post=-1-G.obstacles.indexOf(nest);rig.rig.hitCd=Infinity;
    }
    if(!bomb&&t>=7.32){
      const p=at(-117);
      bomb=G.addBomb(401,p.x,p.z,true);bomb.drop.local=false;
    }
    reticle.visible=!!GS.myTow;
    if(reticle.visible){
      reticle.position.copy(rig.pos);reticle.position.y=6.7;
      reticle.scale.setScalar(5.8+.28*Math.sin(12*t));
    }
    if(!thrown&&t>=11.28&&GS.myTow){G.jump();thrown=true}
    if(!offered&&t>=23.15&&GS.unloadAltar===A){G.doUnload();offered=true}
    if(t>=29.75)stage.end();
  }
}
