import {T,box,cyl,mesh,group,clamp,tau} from '../../../car-proto-next/dev/lab4/kit.js';
import {GS} from '../../../car-proto-next/src/game/state.ts';
import {createCarModel} from '../../../car-proto-next/src/rides/car.ts';
import {createChubziks} from '../../../car-proto-next/src/world/chubziks.ts';
import {filmParts} from '../../../car-proto-next/src/enemies/swarm.ts';
import {rally} from '../rally.js';
import {mkCanvas,srgbTex,tutorial,marks} from './print.js';
import {landscape,shade,decal,basic} from './world.js';
import {effects} from './fx.js';
export const duration=29;
const pi=Math.PI,sin=Math.sin,cos=Math.cos,abs=Math.abs;
const pct=(t,a,b)=>clamp((t-a)/(b-a)),smooth=t=>t*t*(3-2*t);
const ease=(t,a,b)=>smooth(pct(t,a,b)),lerp=(a,b,k)=>a+(b-a)*k;
function sprite(parent,map,w,h=w){
  const m=new T.Sprite(new T.SpriteMaterial({map,transparent:true,alphaTest:.1,depthWrite:false}));
  m.renderOrder=5;m.scale.set(w,h,1);parent.add(m);return m
}
export async function shoot(canvas,W,H){
  await Promise.all(['Londrina','Caveat'].map(f=>document.fonts.load('200px '+f)));
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
  renderer.setSize(W,H,false);
  renderer.shadowMap.enabled=!location.search.includes("bake");renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-16,16,9,-9,.1,180);
  scene.background=new T.Color(0xbf6541);
  scene.add(new T.HemisphereLight(0xffefd9,0xcda0d3,1.63));
  const sun=new T.DirectionalLight(0xffe6c6,2.52);
  scene.add(sun,sun.target);sun.castShadow=true;
  const sh=sun.shadow;sh.mapSize.set(1536,1536);sh.bias=-.00045;sh.normalBias=.023;sh.radius=1.6;
  Object.assign(sh.camera,{left:-24,right:24,top:21,bottom:-21,near:1,far:90});sh.camera.updateProjectionMatrix();
  const rim=new T.DirectionalLight(0x9bdcff,1.65);rim.position.set(6,4,-8);scene.add(rim);
  const shadow=shade(scene);
  const game={scene,mkCanvas,srgbTex,glow:m=>m};
  GS.ENV=null;
  Object.assign(game,createCarModel(game));
  const {carGroup:car,body,wheels}=game;
  rally(game,game)(true);
  game.drill.visible=game.mast.visible=game.arm.visible=false;
  const {cartG:cart,chubMats,altars}=createChubziks(game);
  const {makeRig,makeHand2D,handPose,bombModel,ART}=filmParts(game);
  const {rig}=makeRig({K:{},pos:new T.Vector3(8,0,-1),shadow:new T.Group()});
  rig.hp.visible=false;
  const glove=makeHand2D(1.3);scene.add(glove);
  const bomb=bombModel();scene.add(bomb);
  bomb.spark.material.map=ART.spark.tex;bomb.spark.material.color.setScalar(1.35);
  const landscapeAt=landscape(scene,renderer,shadow);
  const carShade=shadow(0,0,6.6,3.8),cartShade=shadow(0,0,3.6,3.1),bombShade=shadow(0,0,3.6,3.2);
  const rigShade=shadow(8,-1,7,5.6);
  cart.visible=true;
  const banner=decal(scene,tutorial(),-13,-1.7,17,10,-.04,.98);
  const stamp=group(scene,-13,0,-1.7);
  box(stamp,0x331d24,16,.47,8.52,0,.24,0);
  box(stamp,0xbd301a,15.9,.7,8.44,0,.8,0);
  box(stamp,0xffab29,15.9,.14,8.5,0,.76,0);
  cyl(stamp,0x461e2b,1.25,1.3,0,1.67,0,16,3.2);
  cyl(stamp,0xd13620,.63,2.6,0,3.22,0,16,1.08);
  cyl(stamp,0x491e26,1.6,.6,0,4.62,0,16,1.24);
  for(const s of [-1,1])for(const a of [-1,1])cyl(stamp,0xffdc9e,.28,.18,s*7.2,1.16,a*3.4);
  const target=sprite(scene,marks.target(),5.3);
  const cage=group(rig.g,0,8.58,0);
  for(const y of [-.79,.79]){
    box(cage,0x272132,7.53,.21,1.75,0,y,0);
    for(let i=0;i<14;i++)box(cage,0xffaf26,.28,.21,.03,(i-6.5)*.51,y,.89).rotation.z=.43;
  }
  for(const side of [-1,1])box(cage,0x742735,.2,1.8,1.65,side*3.67,0,0);
  for(let i=0;i<7;i++)box(cage,0x26192a,.105,1.6,.12,(i-3)*1.21,0,.79);
  const chubs=Array.from({length:6},()=>{
    const m=sprite(scene,chubMats[0][0].map,1.7);m.material.depthTest=true;
    return {m,shade:shadow(0,0,1.6,.87)}
  });
  const a=altars[0];for(const k of altars){k.g.visible=false;k.zone.visible=k.bar.visible=false}
  a.g.position.set(102,0,0);a.g.visible=true;a.beam.visible=false;
  a.crystal.material.color.setHex(0xff498f);
  const ritual=decal(scene,marks.circle(),102,0,18,18,0,.93);
  shadow(102,0,12,10);
  const key=sprite(scene,marks.key(),1.85);
  const face=group(a.g,0,2.25,1.78);
  const mouth=mesh(face,new T.SphereGeometry(1,28,12),basic(0x2a0a23),0,0,0);
  mouth.scale.set(1.97,.2,.77);
  const lip=mesh(face,new T.TorusGeometry(1,.13,7,36),0xf23355,0,0,.44);
  lip.scale.set(2,.25,1);
  const teeth=[];
  for(const v of [-1,1])for(let i=-2;i<=2;i++){
    const m=mesh(face,new T.ConeGeometry(.21,.5,4),basic(0xffedb6),i*.60,0,.78);
    m.rotation.z=v===1?pi:0;teeth.push({m,v,i})
  }
  for(const u of [-1,1]){
    const eye=mesh(face,new T.SphereGeometry(.55,18,14),basic(0xfff0cc),.74*u,1.15,.28);
    mesh(eye,new T.SphereGeometry(.28,14,12),basic(0x21142b),-.14,0,.41)
  }
  face.rotation.x=-.57;face.rotation.y=-.3;
  const runes=a.runes.map((r,i)=>{
    const ball=mesh(a.g,new T.OctahedronGeometry(.43),basic(0xffe85b),r.position.x,2,r.position.z);
    const spot=mesh(scene,new T.RingGeometry(.99,1.13,32),basic(0xffec6c),102-5.9*sin(i*tau/5),.09,5.9*cos(i*tau/5));
    spot.rotation.x=-pi/2;
    return {ball,spot,r}
  });
  decal(scene,marks.logo(),123,-1.4,18,9.3,.025);
  const fx=effects(scene,shadow);
  await Promise.all(Object.values(ART).map(a=>a.tex.image.decode()));
  function frame(t){
    landscapeAt(t);
    const q=(a,b)=>pct(t,a,b),s=(a,b)=>ease(t,a,b);
    let cx,cy,cz,w,yaw,angle;
    function shot(x,y,z,width,pitch,az){cx=x;cy=y;cz=z;w=width;angle=pitch*pi/180;yaw=az*pi/180}
    // Travel and the short match cut along the 100 m road to the altar.
    const arrival=q(0,3.9),run=q(11.9,16.75),depart=q(18.05,19.65),approach=q(19.65,22.95);
    let x=-56+33*(1-(1-arrival)**1.43)+26*smooth(run)+24*depart*depart;
    if(t>=19.65)x=76+20*(1-(1-approach)**2)+49*q(25.95,29)**1.56;
    const jump=4*q(14.03,15.35)*(1-q(14.03,15.35));
    const z=4.4-.8*sin(t*1.3)*sin(arrival*pi)-1.4*s(12.4,15.6)+1.4*s(17.9,19.3)-.3*s(20,22)+1.55*s(26.65,27.7);
    const y=jump*3.8;
    const heading=pi/2+.19*sin(4*t)*sin(pi*arrival)+.12*sin(pi*run)-.14*sin(pi*depart);
    const tx=x-5.12,tz=z-.6*cos(heading)*4;
    car.position.set(x,y,z);car.rotation.y=heading;body.rotation.x=-.34*sin(tau*q(14.03,15.35))+.021*sin(x*2);
    body.rotation.z=.05*sin(x*.93)+.16*jump;
    for(const o of wheels)o.mesh.rotation.x=x/.5;
    carShade.position.set(x,.05,z);carShade.material.opacity=.85-.4*jump;
    cart.position.set(tx,y*.79,tz);cart.rotation.y=heading;cart.rotation.z=.04*sin(x*1.5);
    cartShade.position.set(tx,.05,tz);
    const fall=clamp(1-q(3.92,4.66)**2),drop=15*fall+.6*abs(sin(pi*q(4.66,4.99)));
    rig.g.visible=t>3.9;rig.g.position.y=drop;
    rigShade.material.opacity=s(3.7,4.66);
    rig.sweep.rotation.y=1.46+(Math.min(15.78,t)-4.66)*.824+.27*s(15.78,16.3)-1.4*s(17.65,18.75);
    rig.booth.rotation.y=pi+.22*sin(t*4);
    rig.g.rotation.z=.07*sin((t-15.78)*28)*sin(pi*q(15.78,16.6));
    target.visible=t>13.64&&t<15.78;
    target.position.set(8,6.25,2);target.scale.setScalar(4.8+.25*sin(14*t));
    target.material.rotation=.5*(1-s(13.64,14));
    const hit=7.63,land=10.82;
    stamp.visible=t>6.56&&t<8.51;
    const fallStamp=18*(1-q(6.72,hit)**2)+18*q(7.84,8.51)**2;
    stamp.position.y=fallStamp;stamp.rotation.y=-.04;
    banner.visible=t>=hit;
    glove.visible=t>6.56&&t<11.95;
    const fly=q(14.35,15.78),load=s(12.65,13.16);
    const bx=lerp(lerp(-17,tx,load),8,fly)+6*(1-s(9.4,land)),
      by=17*(1-q(9.4,land)**2)+(.92+y*.79)*load*(1-fly)+3.6*sin(pi*load)+5.55*fly+23*fly*(1-fly),
      bz=lerp(lerp(4.4,tz,load),-1,fly);
    bomb.visible=t>9.39&&t<15.78;bomb.position.set(bx,by,bz);bomb.spark.scale.setScalar(1.68+.34*sin(36*t));
    bombShade.visible=bomb.visible;bombShade.position.set(bx,.05,bz);bombShade.material.opacity=.7/(1+.08*by);
    if(t<9)glove.position.set(-13,4.28+fallStamp,-1.7);
    else glove.position.set(-16.68+6*(1-s(9.4,land))+8*q(11.05,11.95)**2,3.1+by+15*q(11.05,11.95)**2,4.4);
    handPose(glove,s(10.94,11.22),sin(15*t),.052*sin(7*t));
    for(let i=0;i<6;i++){
      const {m,shade}=chubs[i],catchT=5.1+i*.15,steal=q(catchT,catchT+.69),bounce=abs(sin(10*t+i*3));
      const release=i<2?q(15.81+.14*i,17.42+.2*i):0;
      const feed=i<2?q(23.61+i*.69,24.22+i*.69):0;
      let px=lerp(-1.25+(i%3-1)*1.33,8+(i-2.5)*1.21,steal),
        py=lerp(2.4+.22*bounce,8.58+.04*bounce,steal)+1.62*sin(steal*pi),
        pz=lerp(-2.39+Math.floor(i/3)*1.65,-1,steal);
      if(release>0){
        px=lerp(lerp(px,tx+(i-.5)*1.33,release),101.5,feed);
        py=lerp(lerp(py,1.74+.13*bounce,release)+3.1*sin(release*pi),2.3,feed)+4.9*sin(feed*pi);
        pz=lerp(lerp(pz,tz,release),2,feed)
      }
      m.position.set(px,py,pz);m.visible=feed<1;m.material.map=chubMats[+(t>4&&t<17||t>22.97)][Math.floor(t*9+i)%4].map;
      m.scale.setScalar((1.68+.12*bounce+.56*sin(release*pi))*(1-smooth(pct(feed,.82,1))));
      shade.position.set(px,.054,pz);shade.visible=m.visible&&release<1;shade.material.opacity=.65/(1+.5*py)
    }
    const done=s(24.91,25.17),gulp=sin(pi*q(24.07,24.53))+sin(pi*q(24.76,25.23));
    const open=s(22.5,23.5)-done-.5*gulp;
    lip.scale.y=.23+.64*open;mouth.scale.y=lip.scale.y;
    for(const {m,v,i} of teeth){m.visible=open>.29;m.position.y=v*lip.scale.y*.78*(1-i*i*.064)}
    face.position.y=2.31+.075*sin(t*5)+.2*gulp;face.scale.setScalar(1+.135*gulp);
    a.crystal.position.y=4.48+.18*sin(3*t);a.crystal.rotation.y=t*1.9;
    a.crystal.material.color.setHex(done>.5?0xffd24b:0xff508b);
    key.position.set(99.3,5.1+.19*sin(6*t),1.2);key.visible=t>22.21&&t<23.61;
    for(let i=0;i<5;i++){
      const {ball,r,spot}=runes[i];const ok=i<3||t>=24.22+.69*(i-3);
      ball.visible=spot.visible=ok;ball.position.y=2+.24*sin(t*4+i);
      r.material.color.setHex(ok?0xffe565:0x331932)
    }
    ritual.material.opacity=.91+.065*sin(t*6);
    fx(t,{x,y,z,tx,tz,bx,by,bz,bomb:bomb.visible}).rotation.y=rig.sweep.rotation.y;
    // Each cut follows a physical action. Keep the driver's left-to-right motion.
    if(t<3.86)shot(-46+13*q(0,3.86),1.15,0,24.9+3*s(1.1,3.86),31+6*s(0,3.86),-12+22*q(0,3.86));
    else if(t<6.56)shot(2.6+1.93*s(4.43,6.56),4.25,-1,25-2*s(4.7,6.56),34-9*s(4.64,6.56),-15+17*q(3.86,6.56));
    else if(t<12.2)shot(-13.55-1.6*s(9,11.8),.75,0,26.8-3.7*s(7.75,8.98)+4.6*s(9,11.6),59-13*s(9.7,11.91),-4+7*q(6.56,12.2));
    else if(t<15.78)shot(lerp(x+3.8,3.6,s(13.65,15.78)),1.9+3.68*s(13.6,15.27),2.5,25.6+5*sin(pi*q(12.2,15.78)),33-9*s(13.7,15.78),8-23*q(12.2,15.78));
    else if(t<19.65)shot(lerp(6.93,2.85,s(15.78,17.84))+24*depart*depart,4.85-3.3*s(16.45,17.72),1.4,24.4-5*s(16.68,18.3)+6*depart,28+9*s(16.5,18.92),-13+31*q(15.78,19.65));
    else if(t<22.88)shot(84+8.65*q(19.65,22.88),2.62,.15,26.4-3*sin(pi*approach),26+6*approach,9-17*approach);
    else if(t<26.62)shot(97.1+2.6*s(23.68,26.36),1.44,.55,25.88-3.1*s(23.3,25.05)+3*s(25.06,26.6),41+11*s(23.37,26.62),-20+24*q(22.88,26.62));
    else shot(120+4*s(26.62,29),0,1,27.2-3*s(26.6,29),64+10*q(26.62,29),-5+8*q(26.62,29));
    for(const [at,power] of [[4.66,.35],[hit,.54],[10.82,.13],[15.78,.53],[24.91,.22]]){
      const shake=power*(1-q(at,at+.41))**2*(t>=at?1:0);
      cx+=shake*sin(137*t);cz+=shake*cos(113*t)
    }
    const focus=new T.Vector3(cx,cy,cz);
    camera.position.set(72*sin(yaw)*cos(angle),72*sin(angle),72*cos(yaw)*cos(angle)).add(focus);
    camera.lookAt(focus);camera.zoom=32/w;camera.updateProjectionMatrix();
    sun.target.position.set(Math.round(cx/16)*16,0,0);sun.position.copy(sun.target.position).add(new T.Vector3(-15,26,12));
    renderer.render(scene,camera)
  }
  return frame;
}
