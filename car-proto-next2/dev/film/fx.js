import {T,rng,tau,clamp} from '../../../car-proto-next/dev/lab4/kit.js';
import {art} from './print.js';
import {basic} from './world.js';
const {sin,cos,abs}=Math;
export function effects(scene,shadow){
  const rand=rng(43),pulse=art(256,256,c=>{
    const f=c.createRadialGradient(128,128,4,128,128,128);
    f.addColorStop(0,'#ffec93');f.addColorStop(.21,'#ff9b36b0');f.addColorStop(.65,'#fb4a213f');f.addColorStop(1,'#ff550000');
    c.fillStyle=f;c.fillRect(0,0,256,256)
  });
  const lamp=new T.Sprite(new T.SpriteMaterial({map:pulse,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
  lamp.renderOrder=9;scene.add(lamp);
  const flash=lamp.clone();scene.add(flash);
  const dustTex=art(128,128,c=>{
    const f=c.createRadialGradient(64,64,5,64,64,64);
    f.addColorStop(0,'#ffcf91');f.addColorStop(.58,'#ffa04fae');f.addColorStop(1,'#ff9d4800');c.fillStyle=f;c.fillRect(0,0,128,128)
  });
  const trail=Array.from({length:18},()=>{
    const s=new T.Sprite(new T.SpriteMaterial({map:dustTex,depthWrite:false,transparent:true}));
    scene.add(s);return s
  });
  const stars=art(128,128,c=>{
    c.fillStyle='#fffbbe';c.beginPath();
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,r=i%2?14:64;
      c.lineTo(64+cos(a)*r,64+sin(a)*r)
    }
    c.fill()
  });
  const cube=new T.BoxGeometry(),oct=new T.OctahedronGeometry(.66),gems=[0x4af0ff,0xffdb29,0x52fff7,0xfef5aa];
  const dust=new T.DodecahedronGeometry(.52);
  const parts=[];
  for(const [time,x,y,z,n,range,life,kind] of [
    [4.66,8,.35,-1,62,7.2,.82,0],[7.63,-13,.25,-1.7,83,3.8,.74,1],
    [10.82,-17,.2,4.4,22,2.1,.38,0],[14.04,-13,0,3.7,26,2.8,.5,0],
    [15.35,-1.9,0,3,33,3.3,.57,0],[15.78,8,6,-.6,94,6.6,.89,2],
    [17.42,-2,2,3,18,2.7,.54,3],[17.62,-2,2,3,13,2.7,.54,3],
    [24.22,101.4,2.8,2,16,2.6,.4,3],[24.91,101.4,2.8,2,16,2.6,.4,3],
    [25.2,102,4.6,0,60,6.9,1.35,4]
  ])for(let i=0;i<n;i++){
    const a=rand(0,tau),r=range*rand(.52,1.12),stone=i%4===0;
    let color=kind===2?[0xffcd32,0xfff0af,0xe93117,0x5c2434][i%4]:kind>=3?gems[i%4]:stone?0x94372a:[0xf99555,0xfcbb72,0xdf703c][i%3];
    let o;
    if(kind===3||kind===4&&i%3===0)o=new T.Sprite(new T.SpriteMaterial({map:stars,transparent:true,depthWrite:false}));
    else o=new T.Mesh(kind===4?oct:stone||kind===2?cube:dust,basic(color,{transparent:kind<2,depthWrite:kind>=2}));
    o.renderOrder=5;scene.add(o);
    const edge=kind===1?1/Math.max(abs(cos(a))/7.8,abs(sin(a))/4):0;
    parts.push({o,kind,stone,x:x+edge*cos(a),y,z:z+edge*sin(a),start:time+rand(0,.1),life:life*rand(.54,1.2),dx:cos(a)*r,dz:sin(a)*r,dy:rand(.9,kind===4?5:kind===2?3.5:2),
      scale:rand(.28,.92)*(kind<2&&!stone?2.36:kind===2?.94:.75),speed:rand(-11,11)})
  }
  const rings=[4.66,7.63,15.78,25.2].map((t,i)=>{
    const g=new T.RingGeometry(.939,1,50);
    const a=new T.Mesh(g,basic(i===2?0xffbe30:0xffe299,{transparent:true,side:T.DoubleSide,depthWrite:false}));
    a.position.set([8,-13,8,102][i],i===2?6.6:.133,[-1,-1.7,1,0][i]);a.rotation.x=i===2?-.49:-Math.PI/2;
    a.renderOrder=4;scene.add(a);return a
  });
  // An ellipse stays under the log when the projection is viewed from above.
  const logShade=shadow(8,-1,39,2.8,.45);
  return (t,{x,y,z,bx,by,bz,bomb})=>{
    const p=(a,d)=>clamp((t-a)/d);
    logShade.visible=t>=4.66;
    lamp.visible=bomb;lamp.position.set(bx+.32,by+3.1,bz+.48);lamp.scale.setScalar(3.2+.63*sin(t*24));
    const burst=t<20?15.78:25.2;
    flash.visible=t>=burst&&t<burst+.46;
    flash.position.set(t<20?8:102,t<20?6.9:4,t<20?1:1.55);
    flash.scale.setScalar(16*(1-p(burst,.46)**1.4));
    for(let i=0;i<4;i++){
      const u=p([4.66,7.63,15.78,25.2][i],.52),a=rings[i];a.visible=u>0&&u<1;
      a.scale.set((i===1?9.5:2)+u*7.7,(i===1?5:2)+u*7.7,1);a.material.opacity=(1-u)**1.7
    }
    let speed=t<4?1-p(2,1.8):t<18?p(11.9,1)*(1-p(15.53,1.2)):t<24?p(18,1)*(1-p(20.3,2.5)):p(25.95,1);
    for(let i=0;i<trail.length;i++){
      const a=trail[i],f=(t*1.72+i*.417)%1;
      a.visible=speed>.05&&y<.36;
      if(!a.visible)continue;
      a.position.set(x-1.6-f*speed*6,.34+f*.79,z+(i%2?1:-1)*(1.12+f)+.29*sin(15*i));
      a.scale.setScalar(1+3.3*f);a.material.opacity=(1-f)*.65*speed
    }
    for(const a of parts){
      const o=a.o,f=(t-a.start)/a.life;o.visible=f>=0&&f<1;
      if(!o.visible)continue;
      const k=1-(1-f)**2,size=a.scale*(1-f**2);
      o.position.set(a.x+a.dx*k,Math.max(.14,a.y+a.dy*4*f*(1-f)-(a.kind>=2?a.y*.95*f*f:0)),a.z+a.dz*k);
      o.rotation.set(3*f,a.speed*f,.7+a.speed*f);
      if(a.kind<2)o.material.opacity=(1-f)*(a.stone?1:.73);
      o.scale.set(size,a.kind===2?size*1.72:size,size)
    }
    return logShade
  }
}
