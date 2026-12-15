import {T,box,cyl,mesh,group,beam,tau} from '../../car-proto-next/dev/lab4/kit.js';
import {GS} from '../../car-proto-next/src/game/state.ts';
import {marks} from './film/print.js';
import {littleAngel} from './little-angel.js';
import {model} from './models.js';
import atlas from './road-god.webp?inline';

const ink=0x211c32, brass=0xf7a02b, red=0xc83321, steel=0x485367;
const sockets=Array.from({length:5},(_,i)=>(i-2)*.34);
function engine(p){
  // Scalloped flywheel, lacquered plinth, five recessed headlights.
  cyl(p,ink,4.05,.43,0,.24,0,20,4.3);
  cyl(p,brass,4.02,.16,0,.51,0,20);
  cyl(p,red,3.54,.74,0,.93,0,20,4);
  cyl(p,ink,3.65,.18,0,1.34,0,20);
  cyl(p,steel,3.19,.15,0,1.47,0,20);
  cyl(p,ink,2.77,.25,0,1.61,0,16);
  for(let i=0;i<20;i++){
    const a=tau*(i+.5)/20;
    const g=group(p,4.02*Math.sin(a),.34,4.02*Math.cos(a));
    g.rotation.y=a;
    box(g,ink,.74,.58,.75);
    box(g,steel,.49,.11,.44,0,.31,0);
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const x=s*(2.5+i*.62),z=-1.42+i*.48,y=5.1-i*1.12;
      beam(p,ink,[x*.8,.7,z],[x,y,z],.41);
      beam(p,brass,[x*.98,y-.53,z],[x,y-.25,z],.44);
      cyl(p,ink,.48,.21,x,y,z,8);
      cyl(p,red,.29,.03,x,y+.11,z,8);
    }
    box(p,red,1.54,1.32,1.88,s*3.13,1.31,0).rotation.z=s*.28;
    for(let j=0;j<3;j++)box(p,brass,.16,.13,1.35,s*(2.72+j*.33),1.92+j*.1,0);
  }
  for(const a of sockets){
    const g=group(p,3.57*Math.sin(a),1.25,3.57*Math.cos(a));
    g.rotation.order='YXZ';g.rotation.y=a;g.rotation.x=.96;
    cyl(g,ink,.615,.54,0,0,0,10);
    cyl(g,brass,.49,.06,0,.28,0,10);
    cyl(g,ink,.42,.06,0,.33,0,10);
  }
}
const image=new Image();
image.src=atlas;
await image.decode();
function faces(){
  const sheet=new T.Texture(image);sheet.colorSpace=T.SRGBColorSpace;
  const maps=Array.from({length:4},(_,i)=>{
    const t=sheet.clone();
    t.repeat.set(.5,.5);t.offset.set((i%2)*.5,i<2?.5:0);
    return t;
  });
  maps.forEach(t=>t.needsUpdate=true);
  return maps;
}
export function installShrines(G){
  const maps=faces(), base=model(engine);
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,flatShading:true});
  const lens=new T.CylinderGeometry(.358,.36,.15,10);
  const lights=[0x243347,0x52eeff,0xffbb29].map(color=>new T.MeshBasicMaterial({color}));
  const circle=new T.PlaneGeometry(21,21);
  const chalk=new T.MeshBasicMaterial({map:marks.circle(),color:0xdadada,transparent:true,opacity:.62,depthWrite:false,alphaTest:.1});
  const idols=G.altars.map(A=>{
    if(GS.rehearsal && A===G.altars[2] && new URLSearchParams(location.search).get('idol')!=='hotrod'){
      return littleAngel(G,A);
    }
    // Keep the original game and network references to the runes and crystal.
    for(const obj of A.g.children)obj.visible=obj===A.beam;
    const p=group(A.g,0,0,0);p.rotation.y=Math.PI/4;
    const seal=mesh(p,circle,chalk,0,.085,0);
    seal.rotation.x=-Math.PI/2;seal.castShadow=false;
    mesh(p,base,metal);
    const bulbs=sockets.map(a=>{
      const g=group(p,3.57*Math.sin(a),1.25,3.57*Math.cos(a));
      g.rotation.set(.96,a,0,'YXZ');
      return mesh(g,lens,lights[0],0,.43,0);
    });
    const face=new T.Sprite(new T.SpriteMaterial({map:maps[0],alphaTest:.08,depthWrite:false}));
    face.material.color.setScalar(.68);
    face.renderOrder=2;face.name='Road God';
    p.add(face);
    let last=A.n, chew=0;
    return dt=>{
      A.bar.visible=false;
      if(!A.g.visible)return;
      if(A.n>last)chew=A.done ? .47 : .17;
      last=A.n;chew=Math.max(0,chew-dt);
      const dx=G.car.pos.x-A.x,dz=G.car.pos.z-A.z;
      const near=Math.hypot(dx,dz)<17;
      // Let a car passing behind the billboard remain visible.
      const behind=Math.abs(dx-dz)<7 && dx+dz<0 && dx+dz>-23;
      face.material.opacity+=((behind ? .28 : 1)-face.material.opacity)*Math.min(1,dt*15);
      const hungry=A.pending || (near && G.cart.riders.length && G.PH.i>=1);
      const pose=chew?2:A.done?3:hungry?1:0;
      face.material.map=maps[pose];face.userData.pose=pose;
      const beat=GS.elapsed*2.35+A.x, bite=chew?Math.sin(chew*18):0;
      const size=9.45+.13*Math.sin(beat)+(pose===1 ? .37 : 0);
      face.position.set(0,5.63+.14*Math.sin(beat)+.19*bite,-.05);
      face.scale.set(size*(1+.07*bite),size*(1-.09*bite),1);
      face.material.rotation=.023*Math.sin(beat*.65)+.08*bite;
      A.beam.material.opacity=A.done ? .18 : .085;
      for(let i=0;i<bulbs.length;i++)bulbs[i].material=lights[A.done?2:i<A.n?1:0];
    };
  });
  return dt=>{for(const tick of idols)tick(dt)};
}
