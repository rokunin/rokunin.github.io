import {T} from '../../car-proto-next/dev/lab4/kit.js';

// BoxGeometry's +Y face runs from the back left to the front right.
// Fit each eye into the foreshortened surface and shade only its own cell.
const eyeInk = /* glsl */ `
varying vec3 vEyeUV;
uniform float lid[5];
uniform vec2 gaze;
float coverage(float d, float aa) {
  return 1.0 - smoothstep(-aa, aa, d);
}
vec3 paintEyes(vec3 base) {
  vec2 uv = vEyeUV.xy;
  vec2 pixel = fwidth(uv);
  if (vEyeUV.z < .99) return base;
  float front = step(.5,uv.y);
  float column = floor(uv.x*3.0 - .5*front);
  if (column < 0.0 || column >= 3.0-front) return base;
  vec2 center = vec2((column+.5+.5*front)/3.0, .255+.49*front);
  vec2 size = vec2(.143,.198);
  vec2 p = (uv-center)/size;
  float aa = clamp(.45*max(pixel.x/size.x,pixel.y/size.y),.015,.26);
  float aperture = lid[int(column+3.0*front)];
  vec3 ink = vec3(.009,.009,.038);
  // Upper and lower lids close over the iris, keeping the pupil round.
  float curve = .21*(1.0-p.x*p.x);
  float slit = abs(p.y-curve) - .104;
  float outline = mix(slit,length(p)-.97,aperture);
  float edge = max(outline,abs(p.x)-.96);
  float inside = mix(slit+.14,length(p)-.79,aperture);
  vec2 iris = p - gaze;
  vec3 white = vec3(.94,.88,.72);
  vec3 amber = mix(vec3(.71,.16,.008),vec3(1.,.53,.018),smoothstep(-.4,.4,iris.y));
  vec3 color = mix(white,amber,coverage(length(iris)-.563,aa));
  color = mix(color,ink,coverage(length(iris)-.365,aa));
  color = mix(color,vec3(1.),coverage(length(iris+vec2(.17,.21))-.138,aa));
  color = mix(ink,color,coverage(inside,aa)*smoothstep(.15,.55,aperture));
  return mix(base,color,coverage(edge,aa));
}
`;

export function printEyes(cube){
  const lid=new Float32Array(5), gaze=new T.Vector2();
  const mat=cube.material;
  mat.userData.lid=lid;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.lid={value:lid};
    shader.uniforms.gaze={value:gaze};
    shader.vertexShader='varying vec3 vEyeUV;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vEyeUV=vec3(uv.x,1.0-uv.y,normal.y);');
    shader.fragmentShader=eyeInk+shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight=paintEyes(outgoingLight);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey=()=> 'little-angel-eyes-v1';
  const opened=new Float32Array(5).fill(-10);
  let prev=null;
  return (t,n,dx,dz)=>{
    const a=cube.rotation.y,c=Math.cos(a),s=Math.sin(a);
    const reach=.19/Math.max(3,Math.hypot(dx,dz));
    gaze.set((c*dx-s*dz)*reach,(s*dx+c*dz)*reach);
    for(let i=0;i<5;i++){
      if(prev!==null && prev<=i && i<n)opened[i]=t;
      const rise=T.MathUtils.smoothstep(t-opened[i],0,.145);
      // A quick staggered blink never hides two progress marks at once.
      const blink=(t+i*1.29)%6.45;
      const shut=1-T.MathUtils.smoothstep(Math.abs(blink-.085),.016,.085);
      lid[i]=i<n ? rise*(n<5 && t-opened[i]>.7 ? 1-shut : 1) : 0;
    }
    prev=n;
  };
}
