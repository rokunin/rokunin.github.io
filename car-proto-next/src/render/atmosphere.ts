// Contact shading adapted from Cinderwatch via Lab 02.
// The full license ships in src/index.html and the standalone build.
import { THREE as T } from '../three.js';
import { GS } from '../game/state.ts';
import { floodlights, maxLights } from './floodlights.ts';
import type { Video } from './videoSettings.ts';

const fragment = `
varying vec2 vUv;
uniform sampler2D tDiffuse,tDepth;
uniform mat4 uInvVP;
uniform vec3 uCamDir,uWarm,uCool,uCar;
uniform vec2 uPx,uAOuv;
uniform vec4 uLight[$MAX],uAim;
uniform int uCount;
uniform float uAO,uInk,uAir,uRange;

vec3 wpos(vec2 uv,float z){
  vec4 p=uInvVP*vec4(uv*2.-1.,z*2.-1.,1.);
  return p.xyz/p.w;
}

// Distance of a view ray from the axis of a finite cone. Clip against the
// visible surface so a foreground object can hide the shaft and the emitter.
float shaft(vec3 p, vec3 axis, float spread, float len) {
  float a=dot(axis,uCamDir);
  float t=clamp((dot(p,axis)-a*dot(p,uCamDir))/max(.05,1.-a*a),0.,len);
  vec3 delta=p-axis*t;
  float s=dot(delta,uCamDir);
  delta-=uCamDir*max(0.,s);
  float width=.14+spread*t;
  return exp(-dot(delta,delta)/(width*width))*smoothstep(-width,width,s)
    *smoothstep(.0,.32,t)*(1.-smoothstep(.12*len,len,t));
}

void main(){
  vec3 col=texture2D(tDiffuse,vUv).rgb;
  float z=texture2D(tDepth,vUv).x;
  if(z<.9999){
    vec3 P=wpos(vUv,z);
    if(uAO+uInk>0.){
      float zr=texture2D(tDepth,vUv+vec2(uPx.x,0)).x,zl=texture2D(tDepth,vUv-vec2(uPx.x,0)).x;
      float zu=texture2D(tDepth,vUv+vec2(0,uPx.y)).x,zd=texture2D(tDepth,vUv-vec2(0,uPx.y)).x;
      float gap=(z-min(min(zr,zl),min(zu,zd)))*uRange;
      col*=1.-smoothstep(.23,1.2,gap)*uInk;
      if(uAO>0.){
        vec3 dx=abs(zr-z)<abs(z-zl)?wpos(vUv+vec2(uPx.x,0),zr)-P:P-wpos(vUv-vec2(uPx.x,0),zl);
        vec3 dy=abs(zu-z)<abs(z-zd)?wpos(vUv+vec2(0,uPx.y),zu)-P:P-wpos(vUv-vec2(0,uPx.y),zd);
        vec3 N=normalize(cross(dx,dy));if(dot(N,uCamDir)>0.0)N=-N;
        float occ=0.0,r2=1.04*1.04;
        float ang=mod(floor(gl_FragCoord.x)+2.0*floor(gl_FragCoord.y),4.0)*1.5708;
        for(int i=0;i<8;i++){
         float fi=(float(i)+0.5)/8.0,a=ang+float(i)*2.39996;
         vec2 suv=vUv+vec2(cos(a),sin(a))*sqrt(fi)*uAOuv;
         if(suv.x<0.0||suv.x>1.0||suv.y<0.0||suv.y>1.0)continue;
         float sz=texture2D(tDepth,suv).x;if(sz>=0.9999)continue;
         vec3 V=wpos(suv,sz)-P;float vv=dot(V,V);
         occ+=max(0.0,dot(V,N)-0.035)/(vv+0.03)*step(vv,r2);
        }
        float ao=clamp(1.0-occ*2.5/8.0,0.12,1.0);
        ao=mix(ao,1.0,smoothstep(1.0,2.5,max(col.r,max(col.g,col.b))));
        col*=mix(vec3(.07,.12,.19),vec3(1.),ao);
      }
    }
    for (int i=0;i<$MAX;i++) {
      if(i>=uCount)break;
      vec3 q=P-uLight[i].xyz;
      vec3 c=mix(uWarm,uCool,uLight[i].w);
      vec3 axis=normalize(vec3(0.,-1.,1.));
      float dist=length(q);
      float lit=smoothstep(.55,.91,dot(q,axis)/max(.01,dist))*(1.-smoothstep(.5,11.,dist));
      col+=c*lit*(col*2.7+.17);
      if(uAir>0.){
        float s=dot(q,uCamDir);
        vec3 halo=q-uCamDir*max(0.,s);
        float r2=dot(halo,halo);
        col+=c*(.32*shaft(q,axis,.34,9.)+(.64*exp(-r2*2.)+.07*exp(-r2*.25))*smoothstep(-.4,.4,s));
      }
    }
    if(uAir>0.) {
      vec3 q=P-uCar;
      if(uAim.z>.5) {
        vec3 fw=vec3(uAim.x,0.,uAim.y),sd=vec3(fw.z,0.,-fw.x);
        vec3 hd=q-fw*2.2-vec3(0.,.85,0.), aim=normalize(fw-vec3(0.,.094,0.));
        col+=vec3(.24,.17,.085)*(shaft(hd-.68*sd,aim,.143,8.)+shaft(hd+.68*sd,aim,.143,8.));
      }
      float dist=dot(q,uCamDir);
      col+=mix(vec3(.032,.068,.14),uCool*.19,.28)*smoothstep(3.,29.,dist)*.46;
    }
    float edge=smoothstep(.25,.78,length((vUv-.5)*vec2(.98,1.08)));
    col*=mix(vec3(1.),vec3(.59,.65,.76),edge);
  }
  gl_FragColor=vec4(col,1.);
}`.replaceAll('$MAX', String(maxLights));

export function atmosphere(game) {
  const { camera, car, carGroup } = game;
  const lights = floodlights(game), composer = GS.composer;
  const pass = new T.ShaderPass({
    uniforms: {
      tDiffuse: { value: null }, tDepth: { value: null }, uInvVP: { value: new T.Matrix4() },
      uCamDir: { value: new T.Vector3() }, uPx: { value: new T.Vector2() }, uAOuv: { value: new T.Vector2() },
      uWarm: { value: new T.Color() }, uCool: { value: new T.Color() }, uCar: { value: new T.Vector3() },
      uAim: { value: new T.Vector4() }, uCount: { value: 0 }, uLight: { value: lights.sources },
      uAO: { value: 0 }, uAir: { value: 0 }, uInk: { value: 0 }, uRange: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: fragment,
  });
  const u = pass.uniforms;
  u.uLight.value = lights.sources;
  // The added pass swaps buffers. Sample the RenderPass depth from whichever
  // buffer received this frame, including after a resize or an FXAA change.
  const draw = pass.render.bind(pass);
  pass.render = (renderer, write, read, dt, mask) => {
    u.tDepth.value = read.depthTexture;
    u.uPx.value.set(1/read.width, 1/read.height);
    draw(renderer, write, read, dt, mask);
  };
  composer.insertPass(pass, 1);
  function apply(v: Video, warm: number, cool: number) {
    pass.enabled = v.enabled && (v.ao || v.ink || v.lamps || v.beams);
    for (const rt of [composer.renderTarget1, composer.renderTarget2]) {
      if (pass.enabled !== !!rt.depthTexture) {
        rt.dispose();
        rt.depthTexture = pass.enabled ? new T.DepthTexture(rt.width, rt.height, T.UnsignedIntType) : null;
      }
    }
    lights.apply(v.enabled && v.lamps, warm, cool);
    u.uWarm.value.setHex(warm);
    u.uCool.value.setHex(cool);
    u.uAO.value = v.ao ? 1 : 0;
    u.uInk.value = v.ink ? .45 : 0;
    u.uAir.value = v.beams ? 1 : 0;
  }
  function update(v: Video) {
    if (!pass.enabled) return;
    camera.updateMatrixWorld(true);
    u.uInvVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    camera.getWorldDirection(u.uCamDir.value);
    u.uAOuv.value.set(1.04*camera.zoom/(camera.right-camera.left), 1.04*camera.zoom/(camera.top-camera.bottom));
    u.uRange.value = camera.far - camera.near;
    u.uCar.value.copy(carGroup.position);
    u.uAim.value.set(Math.sin(car.heading), Math.cos(car.heading),
      GS.ride === 'buggy' && car.alive && car.depth < .5 ? 1 : 0, 0);
    u.uCount.value = v.lamps ? lights.update() : 0;
  }
  return { apply, update };
}
