// Lab 03. All modifications are scoped to this page. In the comparator we
// restore the actual Lab 02 materials and uniforms, including the original AO.
function makeStudio(d,look,id) {
  const T=d.THREE, scene=d.scene, camera=d.camera, renderer=d.renderer;
  const sun=scene.children.find(o=>o.isDirectionalLight&&o.castShadow);
  const rim=scene.children.find(o=>o.isDirectionalLight&&!o.castShadow);
  const sky=scene.children.find(o=>o.isHemisphereLight);
  const ground=scene.children.find(o=>o.isMesh && o.geometry.type==='PlaneGeometry' && o.material.map && o.material.roughnessMap && o.geometry.parameters.width>300);
  if(!ground||!sun||!sky||!rim)throw new Error('В сцене изменились свет или покрытие.');
  const floor0=ground.material, floor=floor0.clone(), origin=d.car.pos.clone(), hero=id===10;
  // The fire-wall and loot shots pan away from the car after staging.
  const wheels=[];
  scene.traverse(o=>{
    if(o.geometry?.type==='CylinderGeometry' && o.geometry.parameters.radiusTop===.5 &&
       o.geometry.parameters.height===.44 && o.material?.color?.getHexString()==='131417')wheels.push(o);
  });
  const carRoot=wheels[0]?.parent?.parent;
  const carAt=carRoot?carRoot.getWorldPosition(new T.Vector3()):origin.clone();
  const lampOffset=carAt.clone().sub(origin);
  const detail=[];
  if(d.ride==='buggy'){
    const steel=new T.MeshStandardMaterial({color:0x708594,metalness:.65,roughness:.36});
    const rubber=new T.MeshStandardMaterial({color:0x20232b,metalness:.06,roughness:.76});
    const rimMat=new T.MeshStandardMaterial({color:0xf46519,emissive:0x471401,roughness:.36,metalness:.42});
    const tread=new T.BoxGeometry(.444,.064,.125), bolt=new T.CylinderGeometry(.026,.026,.06,6);
    const ring=new T.TorusGeometry(.292,.031,5,14), edge=new T.TorusGeometry(.39,.014,4,16);
    const t=new T.Object3D();
    for(const w of wheels){
      const mount=new T.Group();w.add(mount);detail.push(mount);
      const sign=Math.sign(w.parent.position.x);
      for(const [geo,finish] of [[ring,rimMat],[edge,rubber]]){
        const r=new T.Mesh(geo,finish);r.rotation.y=Math.PI/2;r.position.x=sign*.228;mount.add(r);
      }
      const blocks=new T.InstancedMesh(tread,rubber,16), bolts=new T.InstancedMesh(bolt,steel,6);
      for(let j=0;j<16;j++){
        const a=j*Math.PI/8;
        t.position.set(0,.499*Math.cos(a),.499*Math.sin(a));t.rotation.set(a,0,0);
        t.updateMatrix();blocks.setMatrixAt(j,t.matrix);
      }
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3;
        t.position.set(sign*.235,.166*Math.cos(a),.166*Math.sin(a));t.rotation.set(0,0,Math.PI/2);
        t.updateMatrix();bolts.setMatrixAt(j,t.matrix);
      }
      mount.add(blocks,bolts);
    }
  }
  const rig=scene.getObjectByName('lab-light-rig');
  const fixtures=rig.children.filter(o=>o.isGroup);
  const yard=buildYard(d,origin,hero);
  const defaults={newLook:true,wet:.82,reflection:.78,shafts:.72,rain:.34,ambient:.84,lights:1,glow:.29,ink:.55,
    shade:1,mode:0,props:true,animate:!matchMedia('(prefers-reduced-motion: reduce)').matches,zoom:1,shadows:true};
  const st={...defaults};
  // One cached planar capture per setup. Project in world space so the ortho
  // mirror also works on portrait screens. The original ground stays untouched.
  const mirror=camera.clone(), rt=new T.WebGLRenderTarget(4,4,{type:d.composer.renderTarget1.texture.type,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  const U={uWet:{value:0},uReflect:{value:0},uOrigin:{value:origin},uCarAt:{value:carAt},uVP:{value:new T.Matrix4()},uRef:{value:rt.texture},uFocus:{value:0},
    uClock:{value:0},uRain:{value:0},uScale:{value:new T.Vector2()},uPad:{value:hero?1:0}};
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
      uniform float uWet,uReflect,uClock,uRain,uFocus,uPad;
      uniform vec3 uOrigin,uCarAt; uniform mat4 uVP; uniform sampler2D uRef; uniform vec2 uScale;
    `+noise+sh.fragmentShader.replace('#include <roughnessmap_fragment>',`
      vec2 p=vRoad.xz, q=p-uOrigin.xz;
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
      vec2 lane=vec2(q.x,q.y-.13*q.x);
      float side=abs(lane.y-.34);
      float lines=1.-smoothstep(.073,.104,abs(side-3.13));
      lines+=.6*(1.-smoothstep(.022,.048,abs(side-3.38)));
      float fleck=smoothstep(.27,.58,dust+.5*(n3(p*.85)-.5));
      float hatch=step(.51,fract((lane.x+side)*.88))*smoothstep(3.43,3.47,side)*(1.-smoothstep(4.09,4.14,side));
      float mark=clamp(lines+hatch,0.,1.)*fleck*(1.-joint)*uPad;
      base=mix(base,vec3(.62,.27,.028),mark*.84);
      float marks=abs(abs(lane.y+sin(q.x*.45)*.53)-1.21);
      base*=1.-.45*(1.-smoothstep(.12,.25,marks))*smoothstep(.5,3.,-lane.x)*uPad;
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
        outgoingLight+=ring*vec3(.07,.135,.16);
        // Soft tyre contact and rain-darkened pad beneath the buggy.
        vec2 local=mat2(cos(uFocus),sin(uFocus),-sin(uFocus),cos(uFocus))*(p-uCarAt.xz);
        outgoingLight*=1.-.7*exp(-dot(local*vec2(.79,.48),local*vec2(.79,.48)));
        // A small number of coloured glints in the aggregate.
        outgoingLight+=pow(max(0.,dust-.48)*1.8,6.)*damp*vec3(.04,.08,.095);
        #include <opaque_fragment>`);
  };
  floor.customProgramCacheKey=()=>'chubz-pad-3';
  const baseLights=[sun,rim,sky,...look.lamps.map(x=>x.light)].map(l=>({l,color:l.color.clone(),pos:l.position.clone(),
    ground:l.groundColor?.clone(),angle:l.angle,pen:l.penumbra,tar:l.target?.position.clone(),radius:l.shadow?.radius}));
  const bloom=d.composer.passes.find(p=>p.highPassUniforms);
  const oldBloom=[bloom.strength,bloom.radius,bloom.threshold], oldExposure=d.gradePass.uniforms.exposure.value;
  const restore=()=>{
    for(const {l,color,pos,ground,angle,pen,tar,radius} of baseLights){
      l.color.copy(color);l.position.copy(pos);if(ground)l.groundColor.copy(ground);
      if(tar)l.target.position.copy(tar);
      if(l.isSpotLight){l.angle=angle;l.penumbra=pen;}
      if(l.shadow)l.shadow.radius=radius;
    }
  };
  // Replace only the paint and ferrous trim of the player. Preserve the active
  // silhouette, crew, overbright spell meshes, and the original material objects.
  const trims=[],swatches=new Map([['5e2c14',0xff6617],['3a3532',0x1b4255],['7c828c',0xb7ccc9],['1c1e23',0x192638],['3a2814',0x117d93],['9a2f22',0xe5321c]]);
  const clones=new Map();
  (carRoot||scene).traverse(o=>{
    if(!o.isMesh||!o.material?.isMeshStandardMaterial||o.material.map)return;
    const a=o.material,k=a.color.getHexString();
    if(!swatches.has(k))return;
    if(!clones.has(a)) {
      const m=a.clone();m.color.setHex(swatches.get(k));m.roughness=k==='5e2c14'?.31:.38;m.metalness=k==='7c828c'?.76:.33;
      m.envMapIntensity=.95;
      m.emissive.copy(m.color).multiplyScalar(k==='5e2c14'?.27:.055);
      clones.set(a,m);
    }
    trims.push([o,a,clones.get(a)]);
  });
  const lampData=look.lamps.map(l=>({power:l.power,color:l.color.clone()}));
  const profiles=[
    [0x9bc3ff,0x443463,0x769fff,0x47e9ff,0xff9637,0x32cbff,.40,.34,.56,1.9],
    [0x9aaeff,0x653456,0xff9965,0x61dfff,0xffab48,0x50caff,.48,1.05,.44,1.75],
    [0x82bbff,0x542a88,0x6a89ff,0xf456af,0xff4b8f,0x24fbd6,.34,.33,.52,1.85]
  ];
  const viz=look.pass;
  const FX={uAt:{value:origin},uCarD:{value:lampOffset},uInk:{value:0},uAir:{value:0},uKey:{value:new T.Color()},uCool:{value:new T.Color()},
    uRig:{value:new T.Vector4()},uAim:{value:new T.Vector4()}};
  Object.assign(viz.uniforms,FX);
  // Add to the existing depth pass. Keep the v2 branch bit-for-bit independent.
  const mat=viz.material, lightFns=`
    uniform vec3 uAt,uKey,uCool,uCarD;
    uniform vec4 uRig,uAim;
    uniform float uInk,uAir;
    float cone3(vec3 p,vec3 dir,float narrow,float range){
      float t=dot(p,dir);
      float h=max(.01,.16+t*narrow);
      vec3 d=p-dir*t;
      return smoothstep(.0,.32,t)*(1.-smoothstep(.0,range,t))*exp(-dot(d,d)/(h*h));
    }
    vec3 air3(vec3 P, vec2 uv) {
      vec3 q=P-uAt;
      vec3 col=vec3(0.);
      vec3 key=vec3(-5,5.35,1.5),rim=vec3(6,5.35,-4);
      vec3 dr=normalize(vec3(3.25,-5.35,-.975)),db=normalize(vec3(-3.9,-5.35,2.6));
      vec3 fw=vec3(uAim.x,0.,uAim.y),sd=vec3(fw.z,0.,-fw.x);
      vec3 hd=uCarD+fw*2.25+vec3(0.,.9,0.);
      vec3 aim=normalize(fw-vec3(0.,.094,0.));
      float height=clamp((6.6-q.y)/max(-uCamDir.y,.1),0.,14.);
      float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec4 sums=vec4(0.);
      for(int i=0;i<14;i++){
        vec3 v=q-uCamDir*(float(i)+offset)*height/14.;
        sums.x+=cone3(v-key,dr,.34,8.);
        sums.y+=cone3(v-rim,db,.31,9.);
        sums.z+=cone3(v-hd-sd*.68,aim,.142,7.5)+cone3(v-hd+sd*.68,aim,.142,7.5);
      }
      sums*=height/14.;
      float fog=labNoise(P.xz*.6+vec2(.12,-.06)*uTime);
      col+=(uKey*sums.x+uCool*sums.y)*.105*uRig.x*(.72+fog*.47);
      col+=vec3(1.,.77,.44)*sums.z*.21*uAim.z;
      // Radiance around the light sources, depth-clipped against the first hit.
      for(int i=0;i<2;i++){
        vec3 v=(i==0?key:rim)-q; float h=dot(v,-uCamDir);
        vec3 delta=v+uCamDir*h;
        float r2=dot(delta,delta);
        col+=(i==0?uKey:uCool)*(.48*exp(-r2*3.1)+.09*exp(-r2*.32))*smoothstep(-.55,.3,h)*uRig.x;
      }
      float dist=dot(q,uCamDir);
      vec3 haze=mix(vec3(.04,.10,.18),uCool*.19,.28);
      col+=haze*pow(smoothstep(1.,17.,dist),1.5)*(.23+fog*.6);
      return col*uAir;
    }
  `;
  mat.fragmentShader=mat.fragmentShader.replace('void main(){',lightFns+'\nvoid main(){')
    .replace('col*=ao;',`
      if(uRig.w>.5) {
        float depthUnit=1./299.9;
        vec2 ofs=uPx*1.18;
        float dz=max(max(z-texture2D(tDepth,vUv+vec2(ofs.x,0)).x,z-texture2D(tDepth,vUv-vec2(ofs.x,0)).x),
                     max(z-texture2D(tDepth,vUv+vec2(0,ofs.y)).x,z-texture2D(tDepth,vUv-vec2(0,ofs.y)).x));
        float line=smoothstep(.23,1.2,dz/depthUnit);
        col*=1.-line*uInk*.82;
        col*=mix(vec3(.07,.12,.19),vec3(1.),ao);
      }else col*=ao;`)
    .replace('gl_FragColor=vec4(col,1);',`
      if(uRig.w>.5 && z<.9999) {
        vec3 hit=wpos(vUv,z);
        col+=air3(hit,vUv);
        float edge=smoothstep(.2,.72,length((vUv-.5)*vec2(.98,1.08)));
        col*=mix(vec3(1.),vec3(.44,.55,.65),edge);
      }
      gl_FragColor=vec4(col,1);`);
  mat.needsUpdate=true;
  const rain=makeRain(T,origin);
  scene.add(rain);
  const scatter=look.particles.material;
  const density={value:1};
  scatter.uniforms.uOpacity3=density;
  scatter.fragmentShader='uniform float uOpacity3;\n'+scatter.fragmentShader.replace('0.8+n*0.35),a);','0.8+n*0.35),a*uOpacity3);');
  scatter.needsUpdate=true;
  function reflect(){
    const saved=renderer.getRenderTarget(), bg=scene.background, src=d.composer.renderTarget1;
    const k=Math.min(.64,1280/src.width);
    rt.setSize(Math.max(1,Math.floor(src.width*k)),Math.max(1,Math.floor(src.height*k)));
    mirror.copy(camera);mirror.position.y=-camera.position.y;mirror.lookAt(origin);mirror.updateMatrixWorld(true);
    U.uVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const smoke=look.particles.visible,showRain=rain.visible;
    try{
      ground.visible=false;look.particles.visible=rain.visible=false;
      scene.background=new T.Color(0x102039);renderer.setRenderTarget(rt);
      renderer.render(scene,mirror);
    }finally{
      renderer.setRenderTarget(saved);scene.background=bg;
      ground.visible=true;look.particles.visible=smoke;rain.visible=showRain;
    }
  }
  let dirty=true,was=null;
  function update(time,force) {
    const on=st.newLook, p=profiles[st.mode], changed=was!==on;
    if(changed||force) {
      restore();
      ground.material=on?floor:floor0;
      for(const group of detail)group.visible=on;
      for(const [mesh,a,b] of trims)mesh.material=on?b:a;
      for(const o of fixtures)o.visible=!on||!st.props;
      yard.visible=on&&st.props;
      Object.assign(look.state,look.defaults);
      for(const [i,l] of look.lamps.entries()) {
        l.power=on?[1.85,1.55][i]:lampData[i].power;
        if(on){l.color.setHex(p[4+i]);l.light.color.copy(l.color);l.light.angle=.85;l.light.penumbra=.88;l.light.shadow.radius=3;}
        else l.color.copy(lampData[i].color);
      }
      if(on){
        Object.assign(look.state,{aoPower:st.shade*2.6,aoRadius:1.04,shadows:st.shadows,localPower:st.lights,
          ambient:1,mistDensity:.061*st.shafts,mistPatch:.87,mistLight:.64,particleAmount:.44,relief:1.1,hueKeep:.78});
        sky.color.setHex(p[0]);sky.groundColor.setHex(p[1]);sun.color.setHex(p[2]);rim.color.setHex(p[3]);
        sun.position.copy(origin).add(new T.Vector3(-31,21,-12));sun.target.position.copy(origin);
        rim.position.set(6,4,-12);sun.shadow.radius=3;
      }
      density.value=on?.22:1;
      bloom.strength=on?st.glow:oldBloom[0];bloom.radius=on?.34:oldBloom[1];
      bloom.threshold=on?.91:oldBloom[2];
      d.gradePass.uniforms.exposure.value=on?p[9]:oldExposure;
      was=on;dirty=true;
    }
    look.update(time,force);
    rain.visible=on&&st.rain>.01;rain.material.uniforms.t.value=time;rain.material.uniforms.amount.value=st.rain;
    FX.uRig.value.set(st.lights,0,0,on?1:0);
    if(!on)return;
    sky.intensity=p[6]*Math.PI*st.ambient;sun.intensity=p[7]*Math.PI*st.ambient;rim.intensity=p[8]*Math.PI*st.ambient;
    FX.uKey.value.setHex(p[4]);FX.uCool.value.setHex(p[5]);
    FX.uAim.value.set(Math.sin(d.car.heading),Math.cos(d.car.heading),d.ride==='buggy'?1:0,0);
    FX.uInk.value=st.ink;FX.uAir.value=st.shafts;
    U.uScale.value.set(camera.zoom/(camera.right-camera.left),camera.zoom/(camera.top-camera.bottom));
    U.uFocus.value=d.car.heading;U.uPad.value=hero&&st.props?1:0;U.uWet.value=st.wet;U.uReflect.value=st.reflection;U.uClock.value=time;U.uRain.value=st.rain;
    look.U.uAOuv.value.multiplyScalar(camera.zoom);
    // Geometry is frozen. A moving film of rain should not invalidate the mirror or shadow maps.
    if(dirty&&st.reflection>0)reflect();
    renderer.shadowMap.needsUpdate=dirty;
    dirty=false;
  }
  return {st,defaults,update,rt,yard};
}
function makeRain(T,origin) {
  const n=1250, g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3));g.setIndex([0,1,2,2,1,3]);
  const seed=new Float32Array(4*n);
  for(let i=0;i<seed.length;i++){const f=Math.sin(132.51*i+12.1)*17559.45;seed[i]=f-Math.floor(f);}
  g.setAttribute('aSeed',new T.InstancedBufferAttribute(seed,4));g.instanceCount=n;
  const m=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:{value:0},amount:{value:0}},
    vertexShader:`attribute vec4 aSeed; uniform float t,amount; varying float alpha;varying float side;
      void main(){
        float q=fract(aSeed.z-t*(.65+.37*aSeed.w));
        vec3 p=vec3((aSeed.x-.5)*32.+q*1.5,q*14.,(aSeed.y-.5)*32.);
        vec4 v=modelViewMatrix*vec4(p,1.);
        side=position.y;
        v.xy+=vec2(position.x*.023,0.)+position.y*vec2(.078,.39)*(.55+aSeed.w);
        gl_Position=projectionMatrix*v;
        float d=min(length(p-vec3(-5,3,1.5)),length(p-vec3(6,3,-4)));
        alpha=step(aSeed.w,amount)*(.061+.33*exp(-.094*d*d))*smoothstep(0.,.12,q)*(1.-smoothstep(.73,1.,q));
      }`,
    fragmentShader:`varying float alpha,side;void main(){gl_FragColor=vec4(.59,.82,1.,alpha*(1.-side));}`});
  const o=new T.Mesh(g,m);o.position.copy(origin);o.frustumCulled=false;o.renderOrder=5;return o;
}
