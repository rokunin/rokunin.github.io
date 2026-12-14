import {T} from '../../car-proto-next/dev/lab4/kit.js';

// Pigment is evaluated in world metres. Cross two networks of seasonal
// washes over the whole arena; the driver can leave either one at any time.
const paint=`
varying vec3 vDirt;
uniform vec4 buggy;
uniform vec2 flags;
uniform vec4 field; // centre X of the mask, width in metres, gate X, room half-depth
uniform sampler2D contacts;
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

float wash(vec2 p){
  float t=p.y+6.6*sin(.064*p.x)+2.5*sin(.193*p.x+.5)+3.6*sin(.045*p.y);
  return mod(t+19.,38.)-19.;
}
vec3 sand(vec2 p){
  float broad=noise2(p*vec2(.073,.104)), grit=noise2(p*6.2), dust=noise2(p*18.);
  float brush=noise2(p*vec2(.86,2.4)+broad)+.3*grit;
  float tone=noise2(p*.39+vec2(broad,0.))*.29+.54*broad+.17*brush;
  vec2 q=mat2(.91,.4146,-.4146,.91)*p;
  vec2 r=mat2(-.3,.954,-.954,-.3)*p;
  float a=wash(q), b=wash(r+vec2(4.,8.));
  float road=min(abs(a),abs(b)*1.24)+1.62*(brush-.6)+3.6*(tone-.55);
  vec3 c=mix(vec3(.29,.067,.05),vec3(.62,.206,.091),smoothstep(.22,.74,tone));
  float band=1.-smoothstep(3.55,7.4,road+.12*grit);
  c=mix(c,vec3(.76,.349,.144),band*.63);
  c*=.81+.14*smoothstep(.34,.38,tone)+.14*smoothstep(.53,.56,tone)+.085*smoothstep(.66,.68,tone);
  c+=vec3(.066,.038,.02)*smoothstep(.77,.8,brush);
  c+=vec3(.088,.064,.03)*smoothstep(.59,.62,tone)*band;
  c*=.98+.15*(grit-.5)+.095*(dust-.5);
  float salt=smoothstep(.49,.68,noise2(.26*p+23.)+.1*grit);
  if(salt>.01){
    float cracks=fissure(p*1.35+.19*brush+.52*noise2(p*1.2));
    c*=1.-(1.-smoothstep(.011,.069,cracks))*.41*salt;
  }
  float rut=abs(abs(a+.62*sin(.48*q.x)-.74)-1.12);
  float old=abs(abs(b-1.6*sin(.23*r.x)+.8)-1.08);
  float teeth=step(.49,fract(q.x*3.1+rut*1.55));
  c*=1.-(.10+.11*teeth)*(1.-smoothstep(.11,.29,rut))*smoothstep(.16,.71,brush);
  c*=1.-.24*(1.-smoothstep(.07,.24,old))*smoothstep(.24,.76,grit*.6+.4*brush);
  float streak=noise2(vec2(p.x*.62,(p.y+.13*p.x)*14.)+broad);
  c+=vec3(.095,.062,.025)*smoothstep(.73,.82,streak)*(.3+grit);
  vec2 v=p-buggy.xy;
  v=mat2(cos(buggy.z),sin(buggy.z),-sin(buggy.z),cos(buggy.z))*v;
  float under=exp(-dot(v*v,vec2(.49,.19)))*buggy.w;
  vec3 mask=texture2D(contacts,(p-vec2(field.x,0.))/field.y+.5).rgb;
  float ao=max(mask.r,max(mask.g*flags.x,mask.b*flags.y));
  // Cooler stone around Pyramidon's summoning circle. The runes are separate.
  float lair=smoothstep(field.z-1.,field.z+1.,p.x)*(1.-smoothstep(field.w-1.,field.w+1.,abs(p.y)));
  c=mix(c,c*vec3(.29,.34,.86)+vec3(.039,.015,.069),lair);
  return c*mix(vec3(1.),vec3(.16,.075,.24),max(under,ao));
}
`;
export function dryGround(game,ground){
  // The field and the lair share a mask. Keep three texels per metre and
  // a clear border so clamped sampling beyond the rim never smears a shadow.
  const centre=(game.ROOM_X2-game.ROOM_X1)/2;
  const span=game.ROOM_X2+game.ROOM_X1+12;
  const n=span*3, data=new Uint8Array(n*n*4);
  function stain(x,z,w,h,layer=0){
    const cx=(x-centre)*3+n/2,cy=z*3+n/2,rx=3*w,rz=3*h;
    for(let i=Math.max(0,Math.floor(cy-2*rz));i<Math.min(n,cy+2*rz);i++)
      for(let j=Math.max(0,Math.floor(cx-2*rx));j<Math.min(n,cx+2*rx);j++){
        const d=((j+.5-cx)/rx)**2+((i+.5-cy)/rz)**2,k=4*(i*n+j)+layer;
        data[k]=Math.max(data[k],205*Math.exp(-d));
      }
  }
  const ao=new T.DataTexture(data,n,n);
  ao.magFilter=ao.minFilter=T.LinearFilter;ao.needsUpdate=true;
  const u={contacts:{value:ao},buggy:{value:new T.Vector4()},flags:{value:new T.Vector2()},
    field:{value:new T.Vector4(centre,span,game.ROOM_X1,game.ROOM_HZ)}};
  const floor=new T.MeshStandardMaterial({roughness:1});
  floor.name='Dry wash';
  floor.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u);
    sh.vertexShader='varying vec3 vDirt;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      vDirt=(modelMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>`);
    sh.fragmentShader=paint+sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb=sand(vDirt.xz);');
  };
  floor.customProgramCacheKey=()=> 'dry-wash-game';
  const base=ground.material;
  const room=game.scene.getObjectByName('lair-floor');
  function apply(on,v){
    ground.material=on?floor:base;
    room.visible=!on;
    u.flags.value.set(+v.brush,+v.props);
  }
  function update(){
    const c=game.car;
    u.buggy.value.set(c.pos.x,c.pos.z,c.heading,c.alive&&!c.depth?Math.exp(-Math.max(0,c.y)*.86):0);
  }
  return {stain,apply,update};
}
