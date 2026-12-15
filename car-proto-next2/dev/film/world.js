import {T,box,cyl,mesh,group,rock,beam,rng} from '../../../car-proto-next/dev/lab4/kit.js';
import {model,plants,gravel,wreckage,mesa,drum,bones,station} from '../models.js';
import {paint} from '../sand.js';
import {cloth,marks,art} from './print.js';
export const basic=(color,props={})=>new T.MeshBasicMaterial({color,...props});
export function plane(parent,map,x,y,z,w,h,opacity=1){
  const m=mesh(parent,new T.PlaneGeometry(w,h),basic(0xffffff,{map,transparent:true,opacity,depthWrite:false}),x,y,z);
  m.castShadow=m.receiveShadow=false;m.renderOrder=1;return m
}
export function decal(parent,map,x,z,w,h,a=0,opacity=.87){
  const m=plane(parent,map,x,.035,z,w,h,opacity);
  m.rotation.order='YXZ';m.rotation.set(-Math.PI/2,a,0);return m
}
export function shade(parent){
  const tex=art(128,128,c=>{
    const f=c.createRadialGradient(64,64,2,64,64,64);
    f.addColorStop(0,'#1d0c24cd');f.addColorStop(.6,'#26112387');f.addColorStop(1,'#38101f00');
    c.fillStyle=f;c.fillRect(0,0,128,128)
  });
  return (x,z,w,h,alpha=.72)=>{
    const m=decal(parent,tex,x,z,w,h,0,alpha);m.position.y=.045;m.renderOrder=2;return m
  }
}
// Pre-bake the game's dry wash shader. This avoids repeating the noise
// and crack networks each frame under translucent roadside paint.
function floor(scene,renderer){
  const target=new T.WebGLRenderTarget(4096,1280,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  target.texture.anisotropy=4;
  const shader=new T.ShaderMaterial({
    vertexShader:'varying vec3 vDirt;void main(){vDirt=vec3(position.x*112.+29.,0.,-position.y*35.);gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:paint.split('  vec2 v=p-buggy.xy;')[0]+'return c;}void main(){vec3 c=sand(vDirt.xz);gl_FragColor=vec4(c*.77,1.);}'
  });
  const s=new T.Scene();s.add(new T.Mesh(new T.PlaneGeometry(2,2),shader));
  renderer.setRenderTarget(target);renderer.render(s,new T.OrthographicCamera(-1,1,1,-1,0,2));renderer.setRenderTarget(null);
  shader.dispose();
  const g=mesh(scene,new T.PlaneGeometry(224,70),new T.MeshLambertMaterial({map:target.texture}),29,0,0);
  g.rotation.x=-Math.PI/2;g.castShadow=false
}
const dark=0x291e32,metal=0x62403c;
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
  g.rotation.y=kind?-.065:.08;
  const geo=new T.PlaneGeometry(w,h,54,10);
  const m=mesh(g,geo,basic(0xffffff,{map:cloth(kind),side:T.DoubleSide,transparent:true,alphaTest:.16}),0,y,.19);
  m.rotation.x=-.26;
  const a=geo.attributes.position,arr=a.array.slice();
  return time=>{
    for(let i=0;i<a.count;i++){
      const u=arr[i*3],v=arr[i*3+1],k=1-(u*2/w)**2;
      a.setXYZ(i,u,v-.42*k+.085*k*Math.cos(2.4*u-4*time),k*(.33*Math.sin(1.38*u+time*3+v*.6)+.16*Math.sin(u*2.9+time*4)))
    }
    a.needsUpdate=true
  }
}
export function landscape(scene,renderer,shadow){
  floor(scene,renderer);
  const rand=rng(47625),mat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const shapes=[0,1,2,3].map(i=>model(g=>plants(g,i)));
  const props=[...shapes,model(gravel),model(bones),model(wreckage),model(station)];
  function place(geo,x,z,s=1,angle=0){
    const p=mesh(scene,geo,mat,x,0,z);p.scale.setScalar(s);p.rotation.y=angle;return p
  }
  const avoid=(x,z)=> (x>-22.6&&x<-3.5&&z>-7.1&&z<3.3)||(x>112&&x<136&&z>-9&&z<5)||(x>92&&x<112&&z>-9&&z<9);
  const geo=[mesa(3),mesa(32),mesa(532)];
  for(let i=0;i<70;i++){
    const x=rand(-69,126),z=rand(18,27)*(i%2?1:-1),r=rand(2,6);
    if(x>109&&z<0)continue;
    if(z>0&&x<25&&x>-18)continue;
    place(geo[i%3],x,z,1,i).scale.set(r,rand(1,8),r*.82);shadow(x,z,r*3,r*2.4)
  }
  for(const [x,z,r,h] of [[-60,-6,5,4],[-34,-6,3,3.8],[-27,-10,5,3],[-1,-1.5,2.8,1.7],[8,-13,4,3],[16,-6,3.3,4],[25,-9,3,2],[76,-7,4,4],[103,-11,5,5],[112,-6,4,6],[-34,14,3,2],[113,12,4,3],[76,12,5,3]]){
    place(geo[1],x,z).scale.set(r,h,r*.87);shadow(x,z,3.3*r,2.9*r);
  }
  for(let i=0;i<126;i++){
    const x=rand(-64,125),z=(i%2?1:-1)*rand(8.5,15);
    if(x>30&&x<65||z>0&&x>-26&&x<25||x>110&&z<0)continue;
    place(props[i%6],x,z,rand(.65,1.6),rand(-3,3));shadow(x,z,2.3,1.4)
  }
  for(let i=0;i<162;i++){
    const x=rand(-64,125),z=rand(-9,11);
    if(!avoid(x,z)&&(x<31||x>65))place(props[4],x,z,rand(.21,.6),rand(-3,3))
  }
  place(props[7],-57,-8,.89,.12);place(props[6],-28,-5,.9,.09);place(props[6],77,-3,.83,-.24);
  for(const [x,z] of [[-51,-2],[-38,-1],[-29,7.8],[-3,-7],[13,-6],[84,-2],[82,-4],[109,-7],[110,-7]]){
    drum(scene,x,z,rand()<.5?0xde4422:0x12858c);shadow(x,z,2.5,1.5)
  }
  const scatter=new T.Group();
  for(let i=0;i<750;i++){
    const x=rand(-65,125),z=rand(-12,13),s=rand(.03,.24);
    if(avoid(x,z)||x>35&&x<65)continue;
    rock(scatter,[0xa83f2d,0x723031,0xf38940,0xffac55][i%4],x,0,z,s*1.6,s*.58,s)
  }
  place(model(g=>g.add(scatter)),0,0);
  const folk=marks.folk(),dir=marks.direction();
  for(const x of [-55,-35,-28,20,73,81,112])decal(scene,x===-35||x===81?folk:dir,x,3.6,6.6,4.4,.03,.7);
  const road=art(1024,64,c=>{
    for(let x=0;x<1024;x+=12){c.fillStyle=x<532?'#ffe08e':'#ffb039';c.fillRect(x,rand(3,10),14,rand(36,52))}
  },840);
  for(let i=-16;i<31;i++){
    if(i>7&&i<16||i>=22&&i<28)continue;
    for(const s of [-1,1])decal(scene,road,i*4.4,3.5+s*3.1,3.5,.23,0,.4)
  }
  const a=banner(scene,-43,-2.8,4,13.4,5.6,0),b=banner(scene,89,-3.6,4.65,14.4,6.1,1);
  return t=>{a(t);b(t)}
}
