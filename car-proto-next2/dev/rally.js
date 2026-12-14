import {T,box,cyl,mesh,tau,clamp,rng} from '../../car-proto-next/dev/lab4/kit.js';
import {GS} from '../../car-proto-next/src/game/state.ts';
import {model} from './models.js';

export function rally(game,{paint,paint2,metal,glass}){
  const finishes=[
    [paint,0x184758,.46,.29],[paint2,0xff5609,.32,.19],[metal,0xc0e2e1,.28,.52],
    [glass,0x0cabc4,.18,.38],[game.dark,0x211c33,.69,.14],[game.tyreMat,0x141428,.87,0],
  ].map(([m,c,r,k])=>({m,c,r,k,old:m.color.clone(),rough:m.roughness,metal:m.metalness}));
  const rust=paint2.emissive.clone();
  const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,flatShading:true});
  const white=0xffefb8,orange=0xff5711,blue=0x13d5cf;
  const stripe=model(g=>{
    for(const s of [-1,1]){
      box(g,white,.16,.03,.82,s*.56,1.176,1.46).rotation.x=.188;
      box(g,orange,.078,.42,.90,s*1.04,1.42,-.07);
      for(let i=0;i<2;i++)box(g,white,.046,.33,.109,s*1.09,1.42,-.28+i*.19).rotation.x=-.25;
      box(g,blue,.12,.19,.3,s*1.06,1.5,-.88);
      box(g,white,.39,.076,.126,s*.68,.95,2.1);
      box(g,0xf5c354,.08,.28,.09,s*.99,1.59,.66);
    }
  });
  // Attach to the buggy hull, which the ride selector hides and clones.
  // Never attach to the shared body or the other rides would inherit it.
  mesh(game.body.children[0],stripe,enamel);
  const hub=model(g=>{
    for(let i=0;i<16;i++){
      const a=i/16*tau;
      box(g,0x222033,.476,.084,.129,0,.49*Math.cos(a),.49*Math.sin(a)).rotation.x=a;
    }
    mesh(g,new T.TorusGeometry(.307,.045,5,16),orange,.236,0,0).rotation.y=Math.PI/2;
    cyl(g,blue,.232,.065,.258,0,0).rotation.z=Math.PI/2;
    for(let i=0;i<6;i++)cyl(g,white,.026,.07,.274,.17*Math.cos(i*tau/6),.17*Math.sin(i*tau/6),6).rotation.z=Math.PI/2;
  });
  for(const w of game.wheels){
    const part=mesh(w.mesh,hub,enamel);
    if(w.pivot.position.x<0)part.rotation.y=Math.PI;
  }
  return on=>{
    enamel.visible=on;
    for(const f of finishes){
      if(on)f.m.color.setHex(f.c);else f.m.color.copy(f.old);
      f.m.roughness=on?f.r:f.rough;f.m.metalness=on?f.k:f.metal;
    }
    if(on)paint2.emissive.copy(paint2.color).multiplyScalar(.32);
    else paint2.emissive.copy(rust);
  };
}

// A bounded ring of stamps, one instanced draw each for tracks and dust.
// Leave the game's skid sound, jump physics, and collisions untouched.
function stamps(scene,n,dust){
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,-.5,.5,0,.5,.5,0],3));
  geo.setIndex([0,1,2,2,1,3]);
  const start=new T.InstancedBufferAttribute(new Float32Array(n*4),4);
  const params=new T.InstancedBufferAttribute(new Float32Array(n*4),4);
  geo.setAttribute('start',start);geo.setAttribute('params',params);
  geo.instanceCount=0;
  const time={value:0};
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time},
    vertexShader:`attribute vec4 start,params;
      uniform float time;
      varying vec2 p;
      varying float fade,seed;
      void main(){
        float t=clamp((time-start.z)/start.w,0.,1.);
        seed=params.w;
        vec3 world=vec3(start.x,.018,start.y);
        p=position.xy;
        if(t>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
        #ifdef CLOUD
          world.xz+=params.xy*t;
          world.y+=.21+1.01*t*params.z;
          vec4 v=modelViewMatrix*vec4(world,1.);
          v.xy+=position.xy*vec2(1.48,1.)*params.z*(.44+2.55*t);
          gl_Position=projectionMatrix*v;
          fade=smoothstep(0.,.07,t)*pow(1.-t,1.56)*.89;
        #else
          vec2 offset=vec2(p.x*.435,p.y*params.z);
          world.xz+=mat2(params.y,-params.x,-params.x,-params.y)*offset;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
          fade=.33*(1.-smoothstep(.2,1.,t));
        #endif
      }`,
    fragmentShader:`varying vec2 p;varying float fade,seed;
      void main(){
        #ifdef CLOUD
          vec2 uv=p*2.35;
          float a=atan(uv.y,uv.x);
          float r=length(uv)+.072*sin(5.*a+seed)+.04*sin(8.*a+seed*3.);
          float k=r+.29*uv.y-.08*sin(4.*a+seed*3.);
          float edge=smoothstep(.88,.9,r)*(1.-smoothstep(.93,.98,r));
          vec3 col=mix(vec3(.94,.48,.156),vec3(.59,.192,.078),smoothstep(.46,.51,r-.34*uv.y));
          col=mix(col,vec3(1.35,.86,.37),smoothstep(.78,.84,k));
          col=mix(col,vec3(.28,.071,.04),edge*.6);
          gl_FragColor=vec4(col,fade*(1.-smoothstep(.91,1.,r)));
        #else
          float teeth=step(.49,fract(p.y*2.+abs(p.x)*.9));
          gl_FragColor=vec4(.118,.035,.02,fade*(.65+.35*teeth)*(1.-smoothstep(.35,.5,abs(p.x))));
        #endif
      }`,defines:dust?{CLOUD:1}:{}});
  const m=new T.Mesh(geo,mat);
  m.name=dust?'Rally dust':'Rally tracks';
  m.frustumCulled=false;m.renderOrder=dust?2:-2;scene.add(m);
  let head=0;
  return {m,time,add(x,z,life,a,b,c,k){
    start.setXYZW(head,x,z,time.value,life);params.setXYZW(head,a,b,c,k);
    start.needsUpdate=params.needsUpdate=true;
    geo.instanceCount=Math.min(n,geo.instanceCount+1);head=(head+1)%n;
  }};
}

export function tyreWake(game){
  const dust=stamps(game.scene,64,true), tracks=stamps(game.scene,400,false);
  const rand=rng(405),rear=game.wheels.slice(2).map(w=>({pivot:w.pivot,prev:new T.Vector3(),pos:new T.Vector3()}));
  let last=-1,cloud=-1,grounded=false;
  function apply(on,v){
    dust.m.visible=on&&v.dust;tracks.m.visible=on&&v.trail;
    if(!on){grounded=false;dust.m.geometry.instanceCount=tracks.m.geometry.instanceCount=0;}
  }
  function update(){
    const t=GS.elapsed,c=game.car, speed=Math.hypot(c.vel.x,c.vel.z);
    tracks.time.value=dust.time.value=t;
    if(!c.alive||c.airborne||c.depth>0||c.y>.12||speed<2||GS.ride!=='buggy'){
      grounded=false;return;
    }
    if(t-last>.18)grounded=false;
    last=t;
    const kick=clamp(speed/18),emit=dust.m.visible&&t-cloud>.043&&speed>4;
    for(const {pivot,pos,prev} of rear){
      pivot.getWorldPosition(pos);
      const dx=pos.x-prev.x,dz=pos.z-prev.z,span=Math.hypot(dx,dz);
      if(!grounded||span>3)prev.copy(pos);
      else if(span>.39){
        if(tracks.m.visible)tracks.add((pos.x+prev.x)*.5,(pos.z+prev.z)*.5,6.8,dx/span,dz/span,span+.025,0);
        prev.copy(pos);
      }
      if(emit)dust.add(pos.x,pos.z,rand(.61,1.08),rand(-.48,.48)-c.vel.x*.063,
        rand(-.48,.48)-c.vel.z*.063,rand(.71,1.33)*kick,rand(0,tau));
    }
    if(emit)cloud=t;
    grounded=true;
  }
  return {apply,update};
}
