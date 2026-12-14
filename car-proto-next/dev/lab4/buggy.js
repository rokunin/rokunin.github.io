import {T,box,mesh,group,cyl,clamp,tau,rng,rock,track,slope,ramp,batch} from './kit.js';
import { createCarModel } from '../../src/rides/car.ts';

export const travel=9, speed=8, contact=29;
const crest=11, land=20;
export function motion(t) {
  const x=speed*t-32, z=track(x), u=(x-crest)/(land-crest);
  const heading=Math.atan2(1,slope(x))-.24*Math.sin(.28*x+.7);
  const j=clamp(u), y=x<crest?ramp(x):1.55*(1-j)+6.25*j*(1-j);
  const down=Math.max(0,(x-land)/speed);
  const compression=down>0?Math.exp(-8*down)*Math.sin(23*down):0;
  const forward=x<crest?Math.atan(.48*clamp((x-6)/5)**.55):u<1?Math.atan((4.7-12.5*j)/9):-.34*Math.exp(-10*down);
  return {x,z,y,heading,compression,forward,air:u>0&&u<1};
}
export function buggy(game) {
  const car=createCarModel({...game,glow(m,k){m.color.multiplyScalar(k);return m;}});
  const {carGroup,body,drill,mast,arm,wheels,metal,dark,paint,paint2,glass,tyreMat}=car;
  drill.visible=mast.visible=arm.visible=false;
  const finishes=[
    [paint,0x184758,.46,.29],[paint2,0xff5609,.32,.19],[metal,0xc0e2e1,.28,.52],
    [glass,0x0cabc4,.18,.38],[dark,0x211c33,.69,.14],[tyreMat,0x141428,.87,0],
  ].map(([m,c,r,k])=>({m,c,r,k,old:m.color.clone(),rough:m.roughness,metal:m.metalness}));
  const details=group(body);
  const white=0xffefb8,orange=0xff5711,blue=0x13d5cf;
  // Ceramic stripe around the scoop and two-tone armour, no silhouette swap.
  for(const s of [-1,1]){
    box(details,white,.16,.03,.82,s*.56,1.176,1.46).rotation.x=.188;
    box(details,orange,.078,.42,.90,s*1.04,1.42,-.07);
    for(let i=0;i<2;i++)box(details,white,.046,.33,.109,s*1.09,1.42,-.28+i*.19).rotation.x=-.25;
    box(details,blue,.12,.19,.3,s*1.06,1.5,-.88);
    box(details,white,.39,.076,.126,s*.68,.95,2.1);
    box(details,0xf5c354,.08,.28,.09,s*.99,1.59,.66);
  }
  batch(details);
  const extras=[details],spin=[];
  for(const w of wheels){
    const mount=group(w.mesh), side=Math.sign(w.pivot.position.x);
    extras.push(mount);
    for(let i=0;i<16;i++){
      const a=i/16*tau;
      box(mount,0x222033,.476,.089,.129,0,.49*Math.cos(a),.49*Math.sin(a)).rotation.x=a;
    }
    const ring=mesh(mount,new T.TorusGeometry(.307,.045,5,16),orange,side*.23,0,0);
    ring.rotation.y=Math.PI/2;
    cyl(mount,blue,.188,.052,side*.254,0,0).rotation.z=Math.PI/2;
    for(let i=0;i<6;i++) {
      const a=i*tau/6;
      cyl(mount,white,.026,.07,side*.256,.17*Math.cos(a),.17*Math.sin(a),6).rotation.z=Math.PI/2;
    }
    batch(mount);spin.push({w,base:w.mesh.scale.x,height:w.pivot.position.y});
  }
  let applied=null;
  function style(on){
    if(applied===on)return;
    for(const f of finishes){
      if(on) f.m.color.setHex(f.c);else f.m.color.copy(f.old);
      f.m.roughness=on?f.r:f.rough;f.m.metalness=on?f.k:f.metal;
    }
    if(on)paint2.emissive.copy(paint2.color).multiplyScalar(.28);
    else paint2.emissive.setHex(0);
    for(const x of extras)x.visible=on;
    for(const {w,base,height} of spin) {
      w.mesh.scale.setScalar(base*(on?1.09:1));
      w.pivot.position.y=height*(on?1.13:1);
    }
    applied=on;
  }
  function update(p,t,suspension) {
    const k=suspension?1:0, {x,y,z,heading,compression,forward}=p;
    const kick=clamp((x-contact+.04)/1.8);
    carGroup.position.set(x,y+.045,z);carGroup.rotation.set(0,heading,0);
    carGroup.rotateX(-forward*.8);
    body.rotation.x=k*(.013*Math.sin(t*37)+.19*compression-.11*Math.sin(kick*Math.PI));
    body.rotation.z=k*(.094*Math.cos(.32*x)+.021*Math.sin(t*22));
    body.position.y=.12+k*(.026*Math.sin(t*35)-.24*compression+.12*Math.sin(kick*Math.PI));
    for (const {w,base} of spin) {
      w.mesh.rotation.x=x/(.5*base);
      w.pivot.rotation.y=w.front?-.31*Math.sin(.31*x-.3):0;
      w.mesh.position.y=-.046*compression+.015*k*Math.sin(t*31+base*5);
    }
  }
  return {update,style};
}

// Dust is a camera-facing, scalloped, three-tone sheet. Depth test against
// the car, but leave the depth buffer alone so it doesn't get a rock outline.
const puffFS=`
  varying vec2 p;
  uniform float fade;
  uniform float seed;
  void main(){
    float a=atan(p.y,p.x);
    float r=length(p)+.072*sin(5.*a+seed)+.04*sin(8.*a+seed*3.);
    float k=r+.29*p.y-.08*sin(4.*a+seed*3.);
    float edge=smoothstep(.88,.9,r)*(1.-smoothstep(.93,.98,r));
    vec3 col=mix(vec3(.94,.48,.156),vec3(.59,.192,.078),smoothstep(.46,.51,r-.34*p.y));
    col=mix(col,vec3(1.35,.86,.37),smoothstep(.78,.84,k));
    col=mix(col,vec3(.28,.071,.04),edge*.6);
    float opacity=fade*(1.-smoothstep(.91,1.,r));
    gl_FragColor=vec4(col,opacity);
  }`;
export function wake(scene) {
  const random=rng(42), cloud=group(scene), parts=[];
  const billboard=new T.PlaneGeometry(1,1);
  for(let i=0;i<78;i++){
    const isDust=i<46;
    let o;
    if(isDust){
      const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
        uniforms:{fade:{value:0},seed:{value:random(0,tau)}},
        vertexShader:`varying vec2 p;void main(){
          p=position.xy*2.35;
          vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);
          v.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
          gl_Position=projectionMatrix*v;
        }`,fragmentShader:puffFS});
      o=mesh(cloud,billboard,m);o.castShadow=o.receiveShadow=false;
    }else o=rock(cloud,i%3?0x7d3931:0xfbbf5e,0,0,0,1,1,1);
    parts.push({o,i,isDust,life:random(.6,1.22),start:random(),height:random(.55,1.78),push:random(.7,2.1),wide:random(.32,1.33),r:random(.65,1.32)});
  }
  return (t,on)=>{
    cloud.visible=on;
    if(!on)return;
    for(const a of parts) {
      const f=(t/a.life+a.start)%1, age=f*a.life, p=motion(t-age), o=a.o;
      o.visible=!p.air&&p.x>-40;
      if(!o.visible)continue;
      const s=a.i%2?1:-1, burst=1+.8*clamp(1-Math.abs(p.x-land)/2);
      const size=Math.pow(Math.sin(Math.PI*f),.62)*a.r*burst;
      const x=p.x-1.87-a.push*age, z=p.z+s*(1+a.wide*age)-slope(p.x)*1.45;
      o.position.set(x,p.y+(a.isDust?.15+a.height*.88*f:4*f*(1-f)*a.height),z);
      if(a.isDust){
        const scale=a.r*burst*(.45+f*2.7);
        o.scale.set(scale*1.56,scale,1);
        o.material.uniforms.fade.value=clamp(10*f)*Math.pow(1-f,1.47)*.98;
      }else{
        o.rotation.set(3*a.start+age,age*4,a.push+age*2);
        o.scale.set(.15*size,.053*size,.062*size);
      }
    }
  };
}
