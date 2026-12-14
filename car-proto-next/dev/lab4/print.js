import {T} from './kit.js';

// The colour pass can be compared at identical camera/time. A single
// target is enough for the linework. A second one is used for the wipe.
const paper=`
  varying vec2 uv0;
  uniform sampler2D inkMap, depthMap, baseMap;
  uniform vec2 pitch;
  uniform float border, outline, screenPrint, depthRange;
  float edge(float center, vec2 offset){
    float z=texture2D(depthMap,uv0+offset*pitch).r;
    return abs(center-z)*depthRange;
  }
  float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
  vec3 develop(vec3 col){
    col=max(col,vec3(0.));
    col*=1.33;
    col=clamp(col*(2.51*col+.03)/(col*(2.43*col+.59)+.14),0.,1.);
    return pow(col,vec3(.4545));
  }
  void main() {
    vec2 uv=uv0;
    vec3 col;
    if(uv.x<border) {
      col=develop(texture2D(baseMap,uv).rgb);
    } else {
      vec3 raw=texture2D(inkMap,uv).rgb;
      float z=texture2D(depthMap,uv).r;
      float diff=max(max(edge(z,vec2(1.,0.)),edge(z,vec2(-1.,0.))),
                     max(edge(z,vec2(0.,1.)),edge(z,vec2(0.,-1.))));
      // Orthographic floor slopes steadily in depth. Ignore that gradient.
      float slope=max(0.,abs(2.*z-texture2D(depthMap,uv+vec2(0,pitch.y)).r-texture2D(depthMap,uv-vec2(0,pitch.y)).r)*depthRange);
      float ink=smoothstep(.109,.52,max(diff-.06,slope));
      vec3 lit=develop(raw);
      float y=dot(lit,vec3(.23,.66,.11));
      col=mix(vec3(y),lit,1.08);
      col=col*vec3(1.,.992,.971)+vec3(.042,.023,.09)*(1.-y);
      float low=1.-smoothstep(.20,.61,y);
      col=mix(col,col*vec3(.75,.78,.97)+vec3(.052,.04,.12),low);
      vec2 xy=mat2(.866,-.5,.5,.866)*gl_FragCoord.xy*.242;
      float dotRadius=length(fract(xy)-.5);
      float tone=(1.-smoothstep(.04+.19*low,.19+.22*low,dotRadius))*low;
      col*=1.-.33*screenPrint*tone;
      col=mix(col,vec3(.085,.062,.141),ink*outline*.91);
      col+=.036*(grain(gl_FragCoord.xy)-.5);
    }
    vec2 d=(uv-.5)*vec2(1.,.95);
    col*=1.-.31*smoothstep(.075,.52,dot(d,d));
    gl_FragColor=vec4(col,1.);
  }`;

export function makePrint(renderer,scene,camera,lights) {
  const {sun,sky,rim}=lights;
  const cel={value:1};
  const source = new T.Vector3(-15,22,-11);
  const direction={value:source.clone().normalize()};
  const stylize=m=>{
    if(!m.isMeshStandardMaterial || m.userData.inked || m.customProgramCacheKey()==='dry-wash-04')return;
    m.userData.inked=true;
    m.onBeforeCompile=sh=>{
      sh.uniforms.cel=cel;sh.uniforms.sourceDir=direction;
      sh.fragmentShader='uniform float cel; uniform vec3 sourceDir;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
        if(cel>.001) {
          float key=dot(normal,normalize(mat3(viewMatrix)*sourceDir));
          float edge=1.-max(0.,dot(normal,normalize(vViewPosition)));
          float shade=dot(outgoingLight,vec3(.25,.65,.1))/max(.022,dot(diffuseColor.rgb,vec3(.25,.65,.1)));
          float light=smoothstep(.25,.43,shade);
          vec3 fill=vec3(.17,.18,.38);
          vec3 toon=diffuseColor.rgb*mix(fill,vec3(.85,.70,.58),light);
          toon+=diffuseColor.rgb*.24*light*smoothstep(.68,.74,key);
          toon+=vec3(.029,.013,.047)*(1.-light);
          toon+=smoothstep(.54,.65,edge)*vec3(.23,.105,.055)*(.28+.72*light);
          toon+=totalEmissiveRadiance;
          outgoingLight=mix(outgoingLight,toon,.64*cel);
        }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey=()=> 'cel04';
  };
  function prepare(root){root.traverse(o=>{if(o.isMesh&&o.material)stylize(o.material);});}
  const rt=()=>{
    const r=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});
    r.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);return r;
  };
  const art=rt(), base=rt(), quadScene=new T.Scene(), flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const U={inkMap:{value:art.texture},baseMap:{value:base.texture},depthMap:{value:art.depthTexture},pitch:{value:new T.Vector2()},
    border:{value:0},outline:{value:1},screenPrint:{value:1},depthRange:{value:camera.far-camera.near}};
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:U,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 uv0; void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }',fragmentShader:paper}));
  quad.frustumCulled=false;quadScene.add(quad);
  const shadow=sun.shadow;
  shadow.mapSize.set(2048,2048);
  Object.assign(shadow.camera,{left:-33,right:33,top:33,bottom:-33,near:.5,far:90});shadow.camera.updateProjectionMatrix();
  shadow.normalBias=.036;shadow.bias=-.00026;shadow.radius=1.6;
  rim.position.set(6,3,-14);
  let width=1,height=1;
  function size(){
    const ratio=Math.min(1.75,Math.max(1.34,devicePixelRatio),Math.sqrt(2350000/(innerWidth*innerHeight)));
    renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight);
    width=renderer.domElement.width;height=renderer.domElement.height;
    U.pitch.value.set(1/width,1/height);
    art.setSize(width,height);
    base.setSize(1,1);
  }
  function draw(state,focus,setLook) {
    const border=state.look==='split'?state.cut:state.look==='base'?1:0;
    U.outline.value=state.ink?1:0;U.screenPrint.value=state.print?1:0;U.border.value=border;
    function frame(isArt,target){
      setLook(isArt);
      const styled=isArt&&state.toon;
      cel.value=styled?1:0;
      const sunset=state.sunset;
      source.set(-15,sunset?10:21,-11);
      direction.value.copy(source).normalize();
      sun.position.copy(focus).add(source);sun.target.position.copy(focus);
      sun.color.setHex(sunset?0xff995d:0xffdcab);sun.intensity=Math.PI*(sunset?1.48:1.04);
      sky.color.setHex(styled?0x9abaff:0xc2c5ef);sky.groundColor.setHex(styled?0x9b5b79:0x643a37);
      sky.intensity=Math.PI*(styled?.37:.36);
      rim.color.setHex(sunset?0xff6381:0xffbf87);rim.intensity=Math.PI*(sunset?.37:.22);
      target.setSize(width,height);renderer.setRenderTarget(target);renderer.shadowMap.needsUpdate=true;
      renderer.render(scene,camera);
    }
    // A resize invalidates both GPU targets. Never sample a disposed
    // colour or depth attachment on the first frame in single-view mode.
    U.baseMap.value=border>0?base.texture:null;
    U.inkMap.value=border<1?art.texture:null;
    U.depthMap.value=border<1?art.depthTexture:null;
    if(border>0)frame(false,base);
    if(border<1)frame(true,art);
    renderer.setRenderTarget(null);renderer.render(quadScene,flat);
  }
  function compose(cut){U.border.value=cut;renderer.render(quadScene,flat);}
  return {prepare,size,draw,compose};
}
