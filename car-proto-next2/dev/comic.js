import {T} from '../../car-proto-next/dev/lab4/kit.js';
import {GS} from '../../car-proto-next/src/game/state.ts';

// Bloom is in-place; the two composer targets keep their scene depth.
// Replace only the grade in desert mode. Keep FXAA and the selected scale.
const fragment=`
  varying vec2 uv0;
  uniform sampler2D tDiffuse,depthMap;
  uniform vec2 pitch;
  uniform float outline,screenPrint,depthRange,time,hurt,lowHp,exposure;
  float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
  float edge(float center,vec2 off){
    float a=texture2D(depthMap,uv0+off).r;
    float b=texture2D(depthMap,uv0-off).r;
    // Second difference removes the constant floor slope at every zoom.
    return abs(2.*center-a-b)*depthRange;
  }
  float highlightMask(vec3 c){
    return smoothstep(.82,1.2,max(c.r,max(c.g,c.b)));
  }
  vec3 aces(vec3 c){
    return clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);
  }
  // Match the exposure and per-channel shoulder of Classic on luminous pixels.
  vec3 highlight(vec3 hdr){
    vec3 c=aces(hdr*2.);
    float l=dot(c,vec3(.2126,.7152,.0722));
    c*=mix(vec3(.94,.98,1.08),vec3(1.05,1.,.94),smoothstep(0.,.55,l));
    return pow(max(vec3(0.),mix(vec3(l),c,1.14)),vec3(1./2.2));
  }
  void main(){
    vec4 scene=texture2D(tDiffuse,uv0);
    vec3 hdr=max(vec3(0.),scene.rgb);
    float glow=highlightMask(hdr);
    vec3 lit=pow(aces(hdr*exposure),vec3(1./2.2));
    float y=dot(lit,vec3(.23,.66,.11));
    vec3 col=mix(vec3(y),lit,1.08);
    col=col*vec3(1.,.992,.971)+vec3(.042,.023,.09)*(1.-y);
    float low=1.-smoothstep(.2,.61,y);
    col=mix(col,col*vec3(.75,.78,.97)+vec3(.052,.04,.12),low);
    if(screenPrint>.5){
      vec2 xy=mat2(.866,-.5,.5,.866)*gl_FragCoord.xy*.242;
      float radius=length(fract(xy)-.5);
      col*=1.-.22*low*(1.-smoothstep(.04+.19*low,.19+.22*low,radius));
    }
    if(outline>.01){
      float z=texture2D(depthMap,uv0).r;
      float diff=max(edge(z,vec2(pitch.x,0.)),edge(z,vec2(0.,pitch.y)));
      float ink=smoothstep(.19,.7,diff);
      if(ink>0.){
        // A depth edge covers both sides. Avoid a dark rim outside bright
        // projectiles and on either side of solid chips tagged with alpha 0.
        vec2 dx=vec2(pitch.x,0.), dy=vec2(0.,pitch.y);
        vec4 l=texture2D(tDiffuse,uv0-dx), r=texture2D(tDiffuse,uv0+dx);
        vec4 t=texture2D(tDiffuse,uv0-dy), b=texture2D(tDiffuse,uv0+dy);
        float solid=min(scene.a,min(min(l.a,r.a),min(t.a,b.a)));
        vec3 adjacent=max(max(l.rgb,r.rgb),max(t.rgb,b.rgb));
        ink*=smoothstep(.15,.95,solid)*(1.-highlightMask(adjacent));
        col=mix(col,vec3(.085,.062,.141),ink*outline);
      }
    }
    if(glow>0.)col=mix(col,highlight(hdr),glow);
    vec2 d=(uv0-.5)*vec2(1.,.95);
    col*=1.-.28*smoothstep(.075,.52,dot(d,d));
    col=mix(col,vec3(.75,.04,.04),smoothstep(.06,.45,dot(d,d))*clamp(hurt*.55+lowHp*(.22+.12*sin(time*6.)),0.,.8));
    col+=.031*(grain(gl_FragCoord.xy)-.5);
    gl_FragColor=vec4(col,1.);
  }`;

const profiles={
  Noon:[0xffdcab,0x9abaff,0x9b5b79,0xffbf87,1.04,.37,.22,1.33,21],
  Sunset:[0xff995d,0x9abaff,0x9b5b79,0xff6381,1.48,.37,.37,1.33,10],
  Twilight:[0xa490ff,0x7dbaff,0x893999,0x2bf7f3,.65,.41,.42,1.54,17],
};
export function comic(game,sky,rim,stone,finishes){
  const {sun,camera,renderer,scene,SUN_OFFSET}=game;
  const {composer,gradePass:grade}=GS;
  const old={
    lights:[sun,sky,rim].map(light=>({light,color:light.color.clone(),power:light.intensity})),
    bounce:sky.groundColor.clone(),offset:SUN_OFFSET.clone(),rim:rim.position.clone(),
    radius:sun.shadow.radius,env:scene.environmentIntensity,
  };
  const pass=new T.ShaderPass({
    uniforms:{tDiffuse:{value:null},depthMap:{value:null},pitch:{value:new T.Vector2()},
      time:{value:0},hurt:{value:0},lowHp:{value:0},exposure:{value:1.33},
      depthRange:{value:camera.far-camera.near},outline:{value:1},screenPrint:{value:1}},
    vertexShader:'varying vec2 uv0; void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:fragment,
  });
  const u=pass.uniforms;
  for(const k of ['time','hurt','lowHp'])u[k]=grade.uniforms[k];
  const draw=pass.render.bind(pass);
  pass.render=(renderer,write,read,dt,mask)=>{
    u.depthMap.value=read.depthTexture;
    u.pitch.value.set(1/read.width,1/read.height);
    draw(renderer,write,read,dt,mask);
  };
  pass.enabled=false;composer.insertPass(pass,composer.passes.indexOf(grade));
  const cel={value:0},dir={value:new T.Vector3()};
  // The original materials stay shared with remote clones. A uniform gates
  // the banding so damage flashes and other animations keep their own state.
  function stylize(m){
    if(!m.isMeshStandardMaterial||m.userData.next2||m.onBeforeCompile!==T.Material.prototype.onBeforeCompile)return;
    m.userData.next2=true;
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{cel,dir04:dir});
      sh.fragmentShader='uniform float cel; uniform vec3 dir04;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
        if(cel>.001){
          float key=dot(normal,normalize(mat3(viewMatrix)*dir04));
          float edge=1.-max(0.,dot(normal,normalize(vViewPosition)));
          float shade=dot(outgoingLight,vec3(.25,.65,.1))/max(.022,dot(diffuseColor.rgb,vec3(.25,.65,.1)));
          float light=smoothstep(.25,.43,shade);
          vec3 toon=diffuseColor.rgb*mix(vec3(.235,.225,.38),vec3(.85,.70,.58),light);
          toon+=diffuseColor.rgb*.24*light*smoothstep(.68,.74,key);
          toon+=vec3(.029,.013,.047)*(1.-light);
          toon+=smoothstep(.54,.65,edge)*vec3(.23,.105,.055)*(.28+.72*light);
          outgoingLight=mix(outgoingLight,toon+totalEmissiveRadiance,.64*cel);
        }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey=()=> 'game-cel04';
    m.needsUpdate=true;
  }
  stylize(stone);
  for(const m of Object.values(finishes))stylize(m);
  stylize(game.crateMat);
  let ride='';
  function update(){
    if(ride===GS.ride)return;
    ride=GS.ride;
    game.carGroup.traverse(o=>{if(o.isMesh&&o.material)stylize(o.material);});
  }
  function apply(on,v){
    const p=profiles[v.mode];
    pass.enabled=on;grade.enabled=!on;
    cel.value=on&&v.cel?(v.mode==='Twilight'?.58:1):0;
    for(const rt of [composer.renderTarget1,composer.renderTarget2]){
      const request=on&&v.ink;
      if(request!==!!rt.depthTexture){
        rt.dispose();
        rt.depthTexture=request?new T.DepthTexture(rt.width,rt.height,T.UnsignedIntType):null;
      }
    }
    if(on){
      u.outline.value=v.ink?.86:0;u.screenPrint.value=+v.print;u.exposure.value=p[7];
      sun.color.setHex(p[0]);sky.color.setHex(p[1]);sky.groundColor.setHex(p[2]);rim.color.setHex(p[3]);
      sun.intensity=game.LIGHT*p[4];sky.intensity=game.LIGHT*p[5];rim.intensity=game.LIGHT*p[6];
      SUN_OFFSET.set(-18.38,p[8],2.828).multiplyScalar(2.4);dir.value.copy(SUN_OFFSET).normalize();
      rim.position.set(-5.65,3,-14.14);sun.shadow.radius=1.6;
      scene.environmentIntensity=.12;
      update();
    }else{
      for(const {light,color,power} of old.lights){light.color.copy(color);light.intensity=power;}
      sky.groundColor.copy(old.bounce);rim.position.copy(old.rim);
      SUN_OFFSET.copy(old.offset);sun.shadow.radius=old.radius;
      scene.environmentIntensity=old.env;
    }
    sun.position.copy(sun.target.position).add(SUN_OFFSET);
    renderer.shadowMap.needsUpdate=true;
  }
  return {apply,update};
}
