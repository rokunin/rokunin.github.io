import {T,cyl,group} from '../../car-proto-next/dev/lab4/kit.js';
import {GS} from '../../car-proto-next/src/game/state.ts';
import {angelArt} from '../../car-proto-next/src/world/finale.ts';

// The little angel borrows its smile, wings, halo and eyes from the blue one.
function expression(G,pose){
  const cv=G.mkCanvas(256),c=cv.getContext('2d');
  c.fillStyle=c.strokeStyle='#111933';c.lineWidth=11;c.lineCap='round';
  for(const s of [-1,1]){
    const x=128+s*61;
    c.beginPath();
    if(pose===2){
      c.moveTo(x+s*15,74);c.lineTo(x-s*10,88);c.lineTo(x+s*15,102);
    }else c.ellipse(x,88,11,pose===1?22:14,0,0,Math.PI*2);
    if(pose===2)c.stroke();else c.fill();
  }
  c.beginPath();
  if(pose===1){
    c.ellipse(128,168,60,54,0,0,Math.PI*2);c.fill();
    c.fillStyle='#ff7776';c.beginPath();c.ellipse(128,198,33,14,0,0,Math.PI*2);c.fill();
  }else if(pose===2){
    c.moveTo(98,163);c.quadraticCurveTo(113,181,128,163);c.quadraticCurveTo(143,181,158,163);c.stroke();
  }else{
    c.moveTo(97,152);c.quadraticCurveTo(128,182,159,152);c.stroke();
  }
  return G.srgbTex(cv);
}
export function littleAngel(G,A){
  for(const obj of A.g.children)obj.visible=false;
  const pad=group(A.g,0,0,0);
  cyl(pad,0x272339,3.35,.47,0,.24,0,12,3.65);
  cyl(pad,0xfa7160,3.25,.12,0,.51,0,12);
  cyl(pad,0x392740,3.15,.17,0,.65,0,12);
  const g=group(A.g,0,4.7,0), angel={eyes:[],wings:[]};
  const {cube,face,halo}=angelArt(G,angel,g,8,0);
  cube.name='Little Angel';
  cube.material.color.setHex(0xff515b);
  cube.material.emissive.setHex(0x5a0815);
  const mouths=[0,1,2].map(p=>expression(G,p)).concat(face.material.map);
  halo.position.y=10.4;halo.scale.setScalar(.68);
  halo.material.color.setRGB(1,.67,.16);
  for(const {s,sd} of angel.wings){
    s.position.set(sd*3.1,-.4,-sd*3.1);
    s.scale.set(4.2,5.2,1);
  }
  // Five eyelids replace the five dashboard lights. No randomly scattered eyes.
  const eyes=[[-2.55,-1.7],[0,-1.7],[2.55,-1.7],[-1.4,1.8],[1.4,1.8]].map(([x,z])=>{
    const s=new T.Sprite(angel.eyeMats[1]);
    s.position.set(x,4.88,z);s.scale.set(2.35,2.35,1);cube.add(s);return s;
  });
  g.scale.setScalar(.5);
  let fed=null,chew=0;
  return dt=>{
    A.bar.visible=false;
    const t=GS.elapsed;
    if(fed!==null && A.n>fed)chew=A.done ? .48 : .17;
    fed=A.n;
    const close=Math.hypot(G.car.pos.x-A.x,G.car.pos.z-A.z)<17;
    const pose=chew>0?2:A.done?3:(A.pending || close&&G.cart.riders.length)?1:0;
    cube.userData.pose=pose;
    face.material.map=mouths[pose];
    const bite=Math.sin(chew*19)*.09;
    g.scale.set(.5+bite*.5,.5-bite,.5+bite*.5);
    cube.rotation.y=Math.PI/4-.22+.085*Math.sin(t*1.65);
    g.position.y=4.85+.16*Math.sin(t*2.4)+bite*2;
    for(const {s,sd} of angel.wings)s.material.rotation=sd*(.14+.24*Math.sin(t*5));
    eyes.forEach((s,i)=>{
      s.material=angel.eyeMats[i<A.n?0:1];
      const k=2.35+(i===fed-1?chew*1.7:0);
      s.scale.set(k,k,1);
    });
    chew=Math.max(0,chew-dt);
  };
}
