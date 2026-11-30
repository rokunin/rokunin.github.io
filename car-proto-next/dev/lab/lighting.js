// Lab-only lighting study, 30.11.2026. No hooks or effects are shipped in src/.
// Spatially lit mist/particles and depth AO are adapted from Cinderwatch (MIT).
// See THIRD_PARTY_NOTICES.md. This is an artistic approximation, not volumetric GI.
function createLabLighting(d) {
  const T = d.THREE, scene = d.scene, N = 6;
  const origin = new T.Vector3(), rig = new T.Group();
  rig.name = 'lab-light-rig'; scene.add(rig);
  const originalLights = [];
  scene.traverse(o => { if (o.isDirectionalLight || o.isHemisphereLight) originalLights.push([o, o.intensity]); });
  const state = {
    enhanced: true, local: true, localPower: 1, shadows: true, ambient: 0.45,
    ao: true, aoPower: 2.6, aoRadius: 0.9, aoOnly: false,
    mist: true, mistDensity: 0.24, mistHeight: 1.35, mistPatch: 0.7, mistLight: 1,
    particles: true, particleLight: true, particleAmount: 0.65,
    surfaces: true, wear: 0.55, wetness: 0.65, relief: 1.25,
    animate: true, speed: 1, hueKeep: 0.7,
  };
  const defaults = { ...state };
  const U = {
    tDiffuse: { value: null }, tDepth: { value: null }, uInvVP: { value: new T.Matrix4() },
    uCamDir: { value: new T.Vector3() }, uPx: { value: new T.Vector2() }, uAOuv: { value: new T.Vector2() },
    uAO: { value: new T.Vector4() }, uMist: { value: new T.Vector4() },
    uTime: { value: 1 }, uMistGain: { value: 1 }, uMistAmb: { value: new T.Color('#343849') },
    uLightPos: { value: Array.from({ length: N }, () => new T.Vector4()) },
    uLightCol: { value: Array.from({ length: N }, () => new T.Vector3()) },
    uLightDir: { value: Array.from({ length: N }, () => new T.Vector4(0, -1, 0, -1)) },
  };
  const noiseGLSL = `
float labHash(vec2 p){ vec3 p3=fract(vec3(p.xyx)*0.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float labNoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
 return mix(mix(labHash(i),labHash(i+vec2(1,0)),f.x),mix(labHash(i+vec2(0,1)),labHash(i+vec2(1)),f.x),f.y); }`;
  const lightGLSL = `
uniform vec4 uLightPos[${N}], uLightDir[${N}]; uniform vec3 uLightCol[${N}];
vec3 labIncident(vec3 P){ vec3 L=vec3(0.0);
 for(int i=0;i<${N};i++){
  vec3 dv=P-uLightPos[i].xyz; float dd=dot(dv,dv), dist=sqrt(dd);
  float reach=max(0.0,1.0-dist/max(0.01,uLightPos[i].w));
  float cone=1.0;
  if(uLightDir[i].w>-0.5) cone=smoothstep(uLightDir[i].w,min(0.999,uLightDir[i].w+0.16),dot(dv/max(dist,0.001),uLightDir[i].xyz));
  L+=uLightCol[i]*reach*reach*cone/(1.0+dd*0.035);
 } return L; }`;

  // Two real local lights with bounded shadow maps, shared by surfaces, air and smoke.
  const iron = new T.MeshStandardMaterial({ color: 0x302a35, roughness: 0.7, metalness: 0.55 });
  const lamps = [];
  for (const [x, z, color, power] of [[-5, 1.5, 0xffa45c, 2.5], [6, -4, 0x9eacff, 1.7]]) {
    const fixture = new T.Group(); fixture.position.set(x, 0, z); rig.add(fixture);
    const pole = new T.Mesh(new T.CylinderGeometry(0.09, 0.15, 5.6, 6), iron);
    pole.position.y = 2.8; pole.castShadow = true; fixture.add(pole);
    const hood = new T.Mesh(new T.ConeGeometry(0.65, 0.4, 8), iron); hood.position.y = 5.7; fixture.add(hood);
    const bulbMat = new T.MeshBasicMaterial({ color });
    const bulb = new T.Mesh(new T.SphereGeometry(0.25, 8, 6), bulbMat); bulb.position.y = 5.4; fixture.add(bulb);
    const light = new T.SpotLight(color, 0, 22, 0.93, 0.72, 2);
    light.position.set(x, 5.35, z); light.target.position.set(x * 0.35, 0, z * 0.35);
    light.castShadow = true; light.shadow.mapSize.set(1024, 1024);
    light.shadow.camera.near = 0.3; light.shadow.camera.far = 24;
    light.shadow.bias = -0.00025; light.shadow.normalBias = 0.04;
    light.shadow.autoUpdate = false; light.shadow.needsUpdate = true;
    rig.add(light, light.target); lamps.push({ light, bulbMat, color: new T.Color(color), power });
  }

  // Patch only mapped world materials; keep their baked maps and existing puddle shader.
  const materialUniforms = {
    uLabSurface: { value: 0 }, uLabWear: { value: 0.55 }, uLabWet: { value: 0.65 },
  };
  const materials = [], seen = new Set();
  scene.traverse(o => {
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (!m?.isMeshStandardMaterial || !m.map || !m.roughnessMap || seen.has(m)) continue;
      seen.add(m);
      const original = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), cacheKey = key();
      const normalScale = m.normalScale.clone();
      m.onBeforeCompile = (sh, renderer) => {
        original.call(m, sh, renderer);
        if (!sh.fragmentShader.includes('#include <lights_physical_fragment>')) throw new Error('Lab: material lighting anchor changed');
        Object.assign(sh.uniforms, materialUniforms);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLabWorld;');
        sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `
          vec4 labWorld=vec4(transformed,1.0);
          #ifdef USE_INSTANCING
          labWorld=instanceMatrix*labWorld;
          #endif
          vLabWorld=(modelMatrix*labWorld).xyz;
          #include <project_vertex>`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vLabWorld; uniform float uLabSurface,uLabWear,uLabWet;
          ${noiseGLSL}`);
        // Preserve the original shader exactly when the comparison switch is off.
        sh.fragmentShader = sh.fragmentShader.replace(
          'float wetMask = smoothstep( 0.675, 0.725, texture2D( roughnessMap, wuv ).b );',
          'float wetMask = smoothstep( 0.675, 0.725, texture2D( roughnessMap, wuv ).b ); wetMask *= mix(1.0,uLabWet,uLabSurface);');
        sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `
          if(uLabSurface>0.5){
            vec3 wn=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
            float n=labNoise(vLabWorld.xz*0.19+vLabWorld.y*0.07);
            float grit=labNoise(vLabWorld.xz*1.7+vLabWorld.y*0.3);
            float foot=(1.0-smoothstep(0.12,1.6,vLabWorld.y))*(1.0-smoothstep(0.45,0.9,wn.y));
            float stain=smoothstep(0.38,0.73,n)*uLabWear;
            diffuseColor.rgb*=mix(1.0,0.64,stain)*mix(vec3(1.0),vec3(0.72,0.77,0.70),foot*uLabWear);
            roughnessFactor=clamp(roughnessFactor+(grit-0.5)*uLabWear*0.22,0.06,1.0);
            // Water is a dielectric: avoid turning the whole puddle into a mirror of orange sky.
            metalnessFactor=mix(metalnessFactor,min(metalnessFactor,0.16),uLabWet);
          }
          #include <lights_physical_fragment>`);
      };
      m.customProgramCacheKey = () => cacheKey + '|lab-surface-v2'; m.needsUpdate = true;
      materials.push({ m, normalScale });
    }
  });

  const pass = new T.ShaderPass({ uniforms: U,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `precision highp float; varying vec2 vUv;
uniform sampler2D tDiffuse,tDepth;uniform mat4 uInvVP;uniform vec3 uCamDir,uMistAmb;
uniform vec2 uPx,uAOuv;uniform vec4 uAO,uMist;uniform float uTime,uMistGain;
${noiseGLSL}
${lightGLSL}
vec3 wpos(vec2 uv,float z){vec4 p=uInvVP*vec4(uv*2.0-1.0,z*2.0-1.0,1.0);return p.xyz/p.w;}
void main(){
 vec3 col=texture2D(tDiffuse,vUv).rgb;float z=texture2D(tDepth,vUv).x;
 if(z<0.9999){
  vec3 P=wpos(vUv,z);
  if(uAO.x>0.0){
   float zr=texture2D(tDepth,vUv+vec2(uPx.x,0)).x,zl=texture2D(tDepth,vUv-vec2(uPx.x,0)).x;
   float zu=texture2D(tDepth,vUv+vec2(0,uPx.y)).x,zd=texture2D(tDepth,vUv-vec2(0,uPx.y)).x;
   vec3 dx=abs(zr-z)<abs(z-zl)?wpos(vUv+vec2(uPx.x,0),zr)-P:P-wpos(vUv-vec2(uPx.x,0),zl);
   vec3 dy=abs(zu-z)<abs(z-zd)?wpos(vUv+vec2(0,uPx.y),zu)-P:P-wpos(vUv-vec2(0,uPx.y),zd);
   vec3 N=normalize(cross(dx,dy));if(dot(N,uCamDir)>0.0)N=-N;
   float occ=0.0,r2=uAO.y*uAO.y;
   float ang=mod(floor(gl_FragCoord.x)+2.0*floor(gl_FragCoord.y),4.0)*1.5708;
   for(int i=0;i<12;i++){
    float fi=(float(i)+0.5)/12.0,a=ang+float(i)*2.39996;
    vec2 suv=vUv+vec2(cos(a),sin(a))*sqrt(fi)*uAOuv;
    if(suv.x<0.0||suv.x>1.0||suv.y<0.0||suv.y>1.0)continue;
    float sz=texture2D(tDepth,suv).x;if(sz>=0.9999)continue;
    vec3 V=wpos(suv,sz)-P;float vv=dot(V,V);
    occ+=max(0.0,dot(V,N)-0.035)/(vv+0.03)*step(vv,r2);
   }
   float ao=clamp(1.0-occ*uAO.x/12.0,0.12,1.0);
   ao=mix(ao,1.0,smoothstep(1.0,2.5,max(col.r,max(col.g,col.b))));
   if(uAO.z>0.5){gl_FragColor=vec4(vec3(ao*0.4),1);return;}
   col*=ao;
  }
  if(uMist.x>0.0){
   vec2 wind=vec2(uTime*0.032,uTime*0.017);
   float n=labNoise(P.xz*0.16+wind)*0.65+labNoise(P.xz*0.47-wind*1.7+11.0)*0.35;
   float tau=min(uMist.x*exp(-(max(P.y,0.0)-uMist.y)/uMist.z),1.4)*mix(1.0,smoothstep(0.3,0.8,n),uMist.w);
   vec3 L=uMistAmb+labIncident(P+vec3(0,0.35,0))*uMistGain;
   col=mix(col,L,1.0-exp(-tau));
  }
 }
 gl_FragColor=vec4(col,1);
}` });
  // ShaderPass clones uniforms: use its actual objects for both air and particles.
  const u = pass.uniforms;
  const comp = d.composer;
  for (const rt of [comp.renderTarget1, comp.renderTarget2]) {
    rt.depthTexture = new T.DepthTexture(rt.width, rt.height); rt.depthTexture.type = T.UnsignedIntType; rt.dispose();
  }
  const drawPass = pass.render.bind(pass);
  pass.render = (renderer, write, read, dt, mask) => { u.tDepth.value = read.depthTexture; drawPass(renderer, write, read, dt, mask); };
  comp.insertPass(pass, 1);

  // Deterministic instanced smoke + wheel dust. Only lab time moves; gameplay stays frozen.
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3));
  geo.setIndex([0,1,2,0,2,3]);
  const seeds = new Float32Array(96 * 4);
  const rand = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 96; i++) seeds.set([rand(i+1),rand(i+101),rand(i+201),i%2],i*4);
  geo.setAttribute('iSeed',new T.InstancedBufferAttribute(seeds,4)); geo.instanceCount=64;
  const particleUniforms = {
    uTime: u.uTime, uOrigin: { value: origin }, uParticleLit: { value: 1 },
    uLightPos: u.uLightPos, uLightCol: u.uLightCol, uLightDir: u.uLightDir,
    uParticleAmb: { value: new T.Color('#77798a') },
  };
  const particleMat = new T.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:particleUniforms,
    vertexShader:`attribute vec4 iSeed;uniform float uTime,uParticleLit;uniform vec3 uOrigin,uParticleAmb;
varying vec2 vUv;varying vec3 vLight;varying float vAge,vKind,vSeed;
${lightGLSL}
void main(){
 vKind=iSeed.w;vSeed=iSeed.x;vAge=fract(iSeed.x+uTime*mix(0.14,0.09,vKind));vUv=position.xy;
 vec3 p;
 if(vKind<0.5)p=vec3(-1.0-vAge*7.0,0.22+vAge*(0.7+iSeed.z),2.0+(iSeed.y-0.5)*2.8+vAge*0.6);
 else p=vec3(-5.0+sin(iSeed.y*6.28+vAge*3.0)*vAge,0.3+vAge*4.5,1.5+vAge*1.4+(iSeed.z-0.5)*vAge);
 p+=uOrigin;
 vLight=mix(vec3(0.44),uParticleAmb+labIncident(p)*0.8,uParticleLit);
 float sz=mix(0.3+vAge*1.1,0.45+vAge*1.5,vKind);
 vec4 mv=viewMatrix*vec4(p,1);mv.xy+=position.xy*sz;gl_Position=projectionMatrix*mv;
}`,
    fragmentShader:`precision highp float;varying vec2 vUv;varying vec3 vLight;varying float vAge,vKind,vSeed;
${noiseGLSL}
void main(){
 float n=labNoise(vUv*2.8+vSeed*19.0+vec2(0,-vAge));
 float a=1.0-smoothstep(0.3,1.0,length(vUv)+(n-0.5)*0.45);
 a*=smoothstep(0.0,0.13,vAge)*(1.0-smoothstep(0.45,1.0,vAge))*mix(0.2,0.26,vKind);
 vec3 tint=mix(vec3(0.62,0.47,0.33),vec3(0.46,0.49,0.56),vKind);
 gl_FragColor=vec4(tint*vLight*(0.8+n*0.35),a);
}` });
  const particles = new T.Mesh(geo,particleMat); particles.name='lab-lit-smoke-dust'; particles.frustumCulled=false;
  particles.renderOrder=3; scene.add(particles);

  const samples = new T.Group(); samples.name='lab-material-samples'; scene.add(samples);
  const worldMats = materials.map(x => x.m);
  for (let i=0;i<3 && worldMats.length;i++) {
    const mesh = new T.Mesh(new T.BoxGeometry(1.6,1.1+i*0.55,1.5),worldMats[Math.min(i+1,worldMats.length-1)]);
    mesh.position.set(-2.5+i*2.3,(1.1+i*0.55)/2,-1.8);
    mesh.castShadow=true;mesh.receiveShadow=true;samples.add(mesh);
  }
  function place(pos, sampleScene) { origin.copy(pos); rig.position.copy(pos); samples.position.copy(pos); samples.visible=sampleScene; }
  const pos = new T.Vector3(), target = new T.Vector3();
  let frame=0, lastShadowState='';
  function update(time, force=false) {
    const active=state.enhanced; u.uTime.value=time;
    for (const [l,intensity] of originalLights) l.intensity=intensity*(active?state.ambient:1);
    const shadowState=String(active&&state.local&&state.shadows);
    for (let i=0;i<lamps.length;i++) {
      const {light,bulbMat,color,power}=lamps[i];
      const flicker=1+0.035*Math.sin(time*5.3+i)+0.025*Math.sin(time*11.7+i*2);
      light.intensity=active&&state.local?power*Math.PI*state.localPower*flicker:0;
      light.castShadow=active&&state.local&&state.shadows;
      bulbMat.color.copy(color).multiplyScalar(light.intensity>0?3:0.15);
      if(force||shadowState!==lastShadowState||frame%3===i)light.shadow.needsUpdate=true;
    }
    lastShadowState=shadowState;frame++;
    u.uAO.value.set(active&&state.ao?state.aoPower:0,state.aoRadius,state.aoOnly?1:0,0);
    u.uMist.value.set(active&&state.mist?state.mistDensity:0,0.15,state.mistHeight,state.mistPatch);
    u.uMistGain.value=state.mistLight;
    pass.enabled=active&&(state.ao||state.mist);
    materialUniforms.uLabSurface.value=active&&state.surfaces?1:0;
    materialUniforms.uLabWear.value=state.wear;materialUniforms.uLabWet.value=state.wetness;
    for(const {m,normalScale} of materials)m.normalScale.copy(normalScale).multiplyScalar(active&&state.surfaces?state.relief:1);
    particles.visible=state.particles;
    geo.instanceCount=Math.round(state.particleAmount*48)*2;
    particleUniforms.uParticleLit.value=active&&state.particleLight?1:0;
    d.gradePass.uniforms.hueKeep.value=state.hueKeep;
    scene.updateMatrixWorld(true);
    const candidates=[];
    scene.traverse(l=>{
      if(!(l.isPointLight||l.isSpotLight)||l.intensity<=0.001)return;
      for(let p=l;p;p=p.parent)if(!p.visible)return;
      l.getWorldPosition(pos);
      candidates.push({l,score:l.intensity/(1+pos.distanceToSquared(origin)*0.08)});
    });
    candidates.sort((a,b)=>b.score-a.score);
    for(let i=0;i<N;i++){
      const l=candidates[i]?.l;
      if(!l){u.uLightCol.value[i].set(0,0,0);continue;}
      l.getWorldPosition(pos);u.uLightPos.value[i].set(pos.x,pos.y,pos.z,l.distance||30);
      u.uLightCol.value[i].set(l.color.r,l.color.g,l.color.b).multiplyScalar(l.intensity*0.18);
      if(l.isSpotLight){l.target.getWorldPosition(target);target.sub(pos).normalize();u.uLightDir.value[i].set(target.x,target.y,target.z,Math.cos(l.angle));}
      else u.uLightDir.value[i].set(0,-1,0,-1);
    }
    const cam=d.camera,rt=comp.renderTarget1;
    u.uInvVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).invert();cam.getWorldDirection(u.uCamDir.value);
    u.uPx.value.set(1/rt.width,1/rt.height);
    u.uAOuv.value.set(state.aoRadius/(cam.right-cam.left),state.aoRadius/(cam.top-cam.bottom));
    d.renderer.shadowMap.needsUpdate=true;
  }
  return {state,defaults,U:u,pass,place,update,lamps,particles,materials,materialUniforms};
}
