// Lab 03 wet film, projected onto the game's tiled ground. No simulation RNG.
import { THREE as T } from '../three.js';
import { GS } from '../game/state.ts';
import type { Video } from './videoSettings.ts';

export function wetRoad(game, ground) {
  const { camera, renderer, scene, car, carGroup, camFocus } = game;
  const original = ground.material, floor = original.clone();
  const rain = makeRain();
  rain.visible = false;
  scene.add(rain);
  const mirror = camera.clone(), dir = new T.Vector3(), sky = new T.Color(0x102039);
  const rt = new T.WebGLRenderTarget(4, 4, { type: GS.composer.renderTarget1.texture.type });
  const U = {
    uWet: { value: 0 }, uReflect: { value: 0 }, uCarAt: { value: new T.Vector3() },
    uVP: { value: new T.Matrix4() }, uRef: { value: rt.texture }, uFocus: { value: 0 },
    uClock: { value: 0 }, uRain: { value: 0 }, uScale: { value: new T.Vector2() },
    uContact: { value: 0 }, uTail: { value: 0 },
  };
  const noise=`
  float hash3(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}
  float n3(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);return mix(mix(hash3(i),hash3(i+vec2(1,0)),f.x),mix(hash3(i+vec2(0,1)),hash3(i+1.),f.x),f.y);}
  `;
  floor.envMapIntensity=.38;
  floor.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,U);
    sh.vertexShader='varying vec3 vRoad;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      vRoad=(modelMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>`);
    sh.fragmentShader=`varying vec3 vRoad;
      uniform float uTail,uWet,uReflect,uClock,uRain,uFocus,uContact;
      uniform vec3 uCarAt; uniform mat4 uVP; uniform sampler2D uRef; uniform vec2 uScale;
    `+noise+sh.fragmentShader.replace('#include <roughnessmap_fragment>',`
      vec2 p=vRoad.xz, q=mod(p+24.,48.)-24.;
      float dust=n3(p*2.7)*.55+n3(p*11.7)*.28+n3(p*35.4)*.17;
      float cloud=.61*n3(p*.135)+.26*n3(p*.49)+.13*dust;
      vec2 wuv=mat2(.8,-.6,.6,.8)*(vRoughnessMapUv*.293)+vec2(.37,.11);
      float lakes=texture2D(roughnessMap,wuv).b;
      float field=mix(lakes,cloud,.51)+.018*(dust-.5);
      float pooled=smoothstep(.745,.806,field+.29*uWet)*smoothstep(0.,.35,uWet);
      float damp=smoothstep(.52,.79,field+.29*uWet)*uWet;
      vec2 slab=abs(fract(p*.25+.5)-.5)*4.;
      float margin=min(slab.x,slab.y)+.04*(dust-.5);
      float joint=1.-smoothstep(.028,.092,margin);
      pooled*=1.-joint*.55;
      vec3 base=diffuseColor.rgb;
      float stone=dot(base,vec3(.24,.62,.14));
      base=mix(base,stone*vec3(.48,.75,.98),.82)*(.58+.65*cloud);
      base*=mix(.9,.38,damp);
      // Paint is chipped through to the same slab surface, never placed over water.
      vec2 lane=vec2(p.x,q.y);
      float side=abs(lane.y-.34);
      float lines=1.-smoothstep(.073,.104,abs(side-3.13));
      lines+=.6*(1.-smoothstep(.022,.048,abs(side-3.38)));
      float fleck=smoothstep(.27,.58,dust+.5*(n3(p*.85)-.5));
      float hatch=step(.51,fract((lane.x+side)*.88))*smoothstep(3.43,3.47,side)*(1.-smoothstep(4.09,4.14,side));
      float mark=clamp(lines+hatch,0.,1.)*fleck*(1.-joint);
      base=mix(base,vec3(.62,.27,.028),mark*.84);
      float marks=abs(abs(lane.y+sin(p.x*.45)*.53)-1.21);
      base*=1.-.45*(1.-smoothstep(.12,.25,marks))*(.3+.7*n3(vec2(p.x*.26,p.y*.19)));
      diffuseColor.rgb=base;
      float roughnessFactor=mix(.85,.38,damp)-.18*pooled+.075*(dust-.5);
    `).replace('#include <metalnessmap_fragment>','float metalnessFactor=.06;')
      .replace('#include <normal_fragment_maps>',`vec3 roadN=normal;
        #include <normal_fragment_maps>
        normal=normalize(mix(roadN,normal,.55-.43*pooled));`)
      .replace('#include <opaque_fragment>',`
        vec4 mirrorCoord=uVP*vec4(vRoad,1.);
        vec2 uvR=mirrorCoord.xy/mirrorCoord.w*.5+.5;
        vec2 cell=p*1.12;vec2 ip=floor(cell);
        float seed=hash3(ip+vec2(53,21));
        vec2 rd=fract(cell)-.5+(vec2(hash3(ip),hash3(ip-2.))-.5)*.4;
        float age=fract(uClock*.87+seed*3.);
        float drop=length(rd)-age*.29;
        float ring=exp(-abs(drop)*66.)*(1.-age)*smoothstep(.05,.18,age)*step(seed,uRain*.57)*pooled;
        if (uReflect>0. && pooled+damp>.001) {
        vec2 ripple=vec2(n3(p*3.+vec2(0.,uClock*.12)),n3(p*4.3+2.6))-.5;
        uvR+=uScale*(ripple*.085+(dust-.5)*vec2(.085,.24)+rd*ring*1.7);
        vec2 taper=smoothstep(vec2(0.),vec2(.025),min(uvR,1.-uvR));
        vec2 blur=uScale*vec2(.032,.21)*(1.12-.93*pooled);
        vec3 refl=texture2D(uRef,uvR).rgb*.4;
        refl+=.2*(texture2D(uRef,uvR+blur).rgb+texture2D(uRef,uvR-blur).rgb);
        refl+=.1*(texture2D(uRef,uvR+2.8*blur).rgb+texture2D(uRef,uvR-2.8*blur).rgb);
        vec3 skySpec=mix(vec3(.045,.126,.22),vec3(.12,.046,.15),cloud);
        float k=uReflect*(.21*damp+.65*pooled);
        outgoingLight=outgoingLight*(1.-.34*k)+k*((refl/(1.+max(refl.r,max(refl.g,refl.b))*1.45))*taper.x*taper.y+skySpec*.28);
        }
        outgoingLight+=ring*vec3(.07,.135,.16);
        // Soft tyre contact and rain-darkened pad beneath the buggy.
        vec2 local=mat2(cos(uFocus),sin(uFocus),-sin(uFocus),cos(uFocus))*(p-uCarAt.xz);
        outgoingLight*=1.-.7*uContact*exp(-dot(local*vec2(.79,.48),local*vec2(.79,.48)));
        // Two red pools under the tail lamps. Fade out when airborne.
        vec2 tail=vec2(abs(local.x)-.68,local.y+2.55);
        outgoingLight+=vec3(.3,.009,.002)*exp(-dot(tail,tail)*2.)*uTail*damp;
        // A small number of coloured glints in the aggregate.
        outgoingLight+=pow(max(0.,dust-.48)*1.8,6.)*damp*vec3(.04,.08,.095);
        #include <opaque_fragment>`);
  };
  floor.customProgramCacheKey=()=>'chubz-live-3';

  // Mirror the actual view (including look-ahead, jump shake and zoom). Project
  // with the last *captured* matrix, so a skipped frame doesn't slide the floor.
  let last = -Infinity;
  function reflect() {
    const src = GS.composer.renderTarget1;
    const k = Math.min(.42, 800 / Math.max(src.width, src.height));
    rt.setSize(Math.max(1, Math.floor(src.width*k)), Math.max(1, Math.floor(src.height*k)));
    mirror.copy(camera, false);
    mirror.position.y *= -1;
    camera.getWorldDirection(dir);
    dir.y *= -1;
    mirror.lookAt(dir.add(mirror.position));
    mirror.updateMatrixWorld(true);
    U.uVP.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    const saved = renderer.getRenderTarget(), bg = scene.background, show = rain.visible;
    const shadow = renderer.shadowMap.needsUpdate;
    try {
      renderer.shadowMap.needsUpdate = false;
      ground.visible = rain.visible = false;
      scene.background = sky;
      renderer.setRenderTarget(rt);
      renderer.render(scene, mirror);
    } finally {
      renderer.setRenderTarget(saved);
      renderer.shadowMap.needsUpdate = shadow;
      scene.background = bg;
      ground.visible = true;
      rain.visible = show;
    }
  }
  function apply(v: Video) {
    ground.material = v.enabled ? floor : original;
    rain.visible = v.enabled && v.rain;
    U.uWet.value = v.wet ? .85 : 0;
    U.uRain.value = v.rain ? .53 : 0;
    U.uReflect.value = 0;
    last = -Infinity;
    if (!v.enabled || !v.wet || !v.mirror) rt.setSize(4, 4);
  }
  function update(v: Video) {
    const t = GS.elapsed;
    U.uClock.value = rain.material.uniforms.t.value = t;
    rain.material.uniforms.amount.value = .72;
    rain.material.uniforms.centre.value.copy(camFocus);
    U.uScale.value.set(camera.zoom / (camera.right-camera.left), camera.zoom / (camera.top-camera.bottom));
    U.uFocus.value = car.heading;
    U.uCarAt.value.copy(carGroup.position);
    U.uContact.value = car.alive ? Math.max(0, 1 - car.depth - car.y * .38) : 0;
    U.uTail.value = GS.ride === 'buggy' ? U.uContact.value : 0;
    if (v.wet && v.mirror && ground.visible && game.sun.shadow.map && t-last >= 1/24) {
      reflect();
      last = t;
      U.uReflect.value = .86;
    }
  }
  return { apply, update };
}

function makeRain() {
  const n=3000, g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3));g.setIndex([0,1,2,2,1,3]);
  const seed=new Float32Array(4*n);
  for(let i=0;i<seed.length;i++){const f=Math.sin(132.51*i+12.1)*17559.45;seed[i]=f-Math.floor(f);}
  g.setAttribute('aSeed',new T.InstancedBufferAttribute(seed,4));g.instanceCount=n;
  const m=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,uniforms:{centre:{value:new T.Vector3()},t:{value:0},amount:{value:0}},
    vertexShader:`attribute vec4 aSeed; uniform float t,amount; uniform vec3 centre; varying float alpha;varying float side;
      void main(){
        float q=fract(aSeed.z-t*(.65+.37*aSeed.w));
        vec2 at=mod(aSeed.xy*88.+vec2(q*1.5,0.)-centre.xz+44.,88.)-44.;
        vec3 p=vec3(at.x+centre.x,q*14.,at.y+centre.z);
        vec4 v=modelViewMatrix*vec4(p,1.);
        side=position.y;
        v.xy+=vec2(position.x*.038,0.)+position.y*vec2(.115,.57)*(.55+aSeed.w);
        gl_Position=projectionMatrix*v;
        float d=length(at);
        alpha=step(aSeed.w,amount)*(.15+.18*exp(-.019*d*d))*(1.-smoothstep(37.,44.,d))*smoothstep(0.,.12,q)*(1.-smoothstep(.73,1.,q));
      }`,
    fragmentShader:`varying float alpha,side;void main(){gl_FragColor=vec4(.59,.82,1.,alpha*(1.-side));}`});
  const o=new T.Mesh(g,m);m.forceSinglePass=true;o.frustumCulled=false;o.renderOrder=5;return o;
}
