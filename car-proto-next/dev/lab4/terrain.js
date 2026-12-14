import {T, height, mesh, clamp} from './kit.js';

// Broad washes, wind streaks, fractured mud and old tracks all live in
// metres. No tiled pavement UVs and no marks attached to the camera.
const paint = `
varying vec3 vDirt;
uniform sampler2D occlusion;
uniform vec2 layers;
uniform vec4 buggy;
uniform float runX;
float hash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
}
float noise2(vec2 p) {
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fissure(vec2 p) {
  vec2 base=floor(p), f=fract(p);
  vec2 edges=vec2(10.);
  for(int j=-1;j<2;j++) for(int i=-1;i<2;i++) {
    vec2 g=vec2(i,j), id=base+g;
    vec2 d=g+.08+.84*vec2(hash(id),hash(id+54.))-f;
    float l=dot(d,d);
    edges.y=min(edges.y,max(edges.x,l));edges.x=min(edges.x,l);
  }
  return edges.y-edges.x;
}
vec3 sand(vec2 p) {
  float broad=noise2(p*vec2(.085,.15));
  float grit=noise2(p*6.2), dust=noise2(p*18.);
  float brush=noise2(p*vec2(.86,2.4)+broad)+.3*grit;
  float wash=noise2(p*.48+vec2(broad,0.))*.32+.51*broad+.17*brush;
  float lane=p.y-2.8*sin(.165*p.x)-.76*sin(.34*p.x);
  float road=abs(lane)+1.2*(brush-.6)+2.5*(wash-.55);
  vec3 dark=vec3(.335,.089,.059), orange=vec3(.64,.219,.096);
  vec3 c=mix(dark,orange,smoothstep(.22,.74,wash));
  float lip=road+.12*grit;
  float band=1.-smoothstep(3.35,5.75,lip);
  c=mix(c,vec3(.78,.365,.155),band*.62);
  c*=.81+.14*smoothstep(.34,.38,wash)+.14*smoothstep(.53,.56,wash)+.085*smoothstep(.66,.68,wash);
  c+=vec3(.066,.038,.02)*smoothstep(.77,.8,brush);
  c+=vec3(.088,.064,.03)*smoothstep(.59,.62,wash)*band;
  c*=.98+.15*(grit-.5)+.095*(dust-.5);
  float cracks=fissure(p*1.35+.19*brush+.52*noise2(p*1.2));
  float salt=smoothstep(.44,.62,noise2(.26*p+23.)+.1*grit);
  c*=1.-(1.-smoothstep(.011,.064,cracks))*.54*salt;
  c+=vec3(.035,.024,.016)*(1.-smoothstep(.012,.065,cracks))*salt;
  // Old tyre ruts diverge and cross the main wash. Fresh lug marks grow
  // only behind the rear axle, with a gap between launch and touchdown.
  float rut=abs(abs(lane+.56*sin(.48*p.x)-.74)-1.12);
  float old=abs(abs(lane-.21*p.x-1.6*sin(.27*p.x)+.8)-1.08);
  float teeth=step(.49,fract(p.x*3.1+rut*1.55));
  c*=1.-(.10+.11*teeth)*(1.-smoothstep(.11,.29,rut))*smoothstep(.16,.71,brush);
  c*=1.-.25*(1.-smoothstep(.07,.24,old))*smoothstep(.24,.76,grit*.6+.4*brush);
  float rr=abs(abs(lane)-1.23);
  float trailing=smoothstep(1.,2.,runX-p.x)*(1.-smoothstep(12.,24.,runX-p.x));
  trailing*=1.-step(10.,p.x)*step(p.x,19.);
  c*=1.-trailing*(1.-smoothstep(.14,.28,rr))*(.32+.33*step(.42,fract(p.x*2.7+rr*2.5)))*(.69+.51*grit);
  float streak=noise2(vec2(p.x*.62,(p.y+.13*p.x)*14.)+broad);
  c+=vec3(.095,.062,.025)*smoothstep(.73,.82,streak)*(.3+grit);
  vec2 v=p-buggy.xy;
  v=mat2(cos(buggy.z),sin(buggy.z),-sin(buggy.z),cos(buggy.z))*v;
  float under=exp(-dot(v*v,vec2(.49,.19)))*exp(-buggy.w*.86);
  vec3 mask=texture2D(occlusion,p/vec2(160.,112.)+.5).rgb;
  float ao=max(mask.r,max(mask.g*layers.x,mask.b*layers.y));
  return c*mix(vec3(1.),vec3(.16,.075,.24),max(under,ao));
}
`;
export function terrain(scene) {
  const size=1024, map = new Uint8Array(size*size*4);
  function shade(x,z,rx,rz,a=.7,channel=0) {
    const cx=(x/160+.5)*size, cy=(z/112+.5)*size, w=rx/160*size,h=rz/112*size;
    for(let i=Math.max(0,Math.floor(cy-h*2));i<=Math.min(size-1,cy+2*h);i++){
      for(let j=Math.max(0,Math.floor(cx-w*2));j<=Math.min(size-1,cx+2*w);j++){
        const d=((i-cy)/h)**2+((j-cx)/w)**2, k=4*(i*size+j)+channel;
        map[k]=Math.max(map[k],255*clamp(a*Math.exp(-d)));
      }
    }
  }
  const ao=new T.DataTexture(map,size,size,T.RGBAFormat);
  ao.magFilter=ao.minFilter=T.LinearFilter;ao.needsUpdate=true;
  const u={layers:{value:new T.Vector2(1,1)},occlusion:{value:ao},buggy:{value:new T.Vector4()},runX:{value:0}};
  const mat=new T.MeshStandardMaterial({roughness:1,flatShading:false});
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u);
    sh.vertexShader='varying vec3 vDirt;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      vDirt=(modelMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>`);
    sh.fragmentShader=paint+sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb=sand(vDirt.xz);');
  };
  mat.customProgramCacheKey=()=> 'dry-wash-04';
  const geom=new T.PlaneGeometry(200,170,260,218);
  geom.rotateX(-Math.PI/2);
  const p=geom.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i)));
  geom.computeVertexNormals();
  const floor=mesh(scene,geom,mat);floor.castShadow=false;
  function update({x,z,heading,y},state) {
    u.buggy.value.set(x,z,heading,y);
    u.runX.value=x;
    u.layers.value.set(+state.plants,+state.props);
  }
  return {shade,mat,update};
}
