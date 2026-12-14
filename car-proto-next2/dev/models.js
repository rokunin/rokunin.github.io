// Static models adapted from Lab 04. Bake colours and normals into one
// vertex stream per prototype so repeated objects cost one instanced draw.
import {T,box,cyl,mesh,group,rock,beam,tau,rng} from '../../car-proto-next/dev/lab4/kit.js';

export function bake(root){
  const pos=[],norm=[],rgb=[],v=new T.Vector3(),n=new T.Matrix3();
  root.updateMatrixWorld(true);
  root.traverse(m=>{
    if(!m.isMesh)return;
    n.getNormalMatrix(m.matrixWorld);
    const {index,attributes:a}=m.geometry,c=m.material.color;
    for(let i=0;i<(index?.count??a.position.count);i++){
      const j=index?index.getX(i):i;
      v.fromBufferAttribute(a.position,j).applyMatrix4(m.matrixWorld);
      pos.push(v.x,v.y,v.z);
      v.fromBufferAttribute(a.normal,j).applyNormalMatrix(n);
      norm.push(v.x,v.y,v.z);rgb.push(c.r,c.g,c.b);
    }
  });
  const geo=new T.BufferGeometry();
  for(const [k,a] of [['position',pos],['normal',norm],['color',rgb]])geo.setAttribute(k,new T.Float32BufferAttribute(a,3));
  geo.computeBoundingSphere();
  return geo;
}
export function model(make){
  const g=new T.Group();
  make(g);
  return bake(g);
}
const dark=0x251e33, rust=0x983733, orange=0xf15f24, teal=0x098b92, mint=0x5cd5b8, milk=0xffe6a1;
export function drum(p,x,z,c) {
  const b=group(p,x,0,z);
  cyl(b,c,.48,1.31,0,.66,0,14);
  for(const y of [.07,.35,.97,1.32])cyl(b,dark,.501,.055,0,y,0,14);
  cyl(b,milk,.49,.35,0,.66,0,14);
  cyl(b,rust,.43,.045,0,1.35,0,14);
  cyl(b,dark,.072,.054,.21,1.38,0,7);
  return b;
}
function tyre(p,x,y,z) {
  const m=mesh(p,new T.TorusGeometry(.45,.162,7,14),dark,x,y,z);
  m.rotation.x=Math.PI/2;return m;
}
function pump(p,x,z,c) {
  const g=group(p,x,0,z);
  box(g,dark,1.14,.22,.85,0,.13,0);
  box(g,c,.91,1.9,.65,0,1.15,0);
  box(g,milk,1.05,.75,.73,0,1.77,0);
  box(g,dark,.79,.48,.12,0,1.79,.356);
  box(g,c,1.1,.13,.8,0,2.18,0);
  for(const i of [-1,0,1])box(g,0xffbb4a,.132,.247,.05,.22*i,1.78,.41);
  for(const i of [-1,0,1])box(g,dark,.54,.049,.043,0,.79+i*.115,.33);
  const pts=[[.4,1.92],[.81,1.53],[.89,.44],[.67,.31],[.59,1.22]].map(([x,y])=>new T.Vector3(x,y,0));
  mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts),18,.053,6,false),dark);
  g.rotation.y=.29;return g;
}
function chub(p,x,y,z,k,face) {
  const g=group(p,x,y,z);g.scale.set(k,k,k);
  function sphere(c,x,y,z,w,h,d){
    const o=mesh(g,new T.SphereGeometry(1,14,10),c,x,y,z);o.scale.set(w,h,d);return o;
  }
  for(const s of [-1,1]){
    sphere(dark,s*.57,.73,0,.17,.35,.156).rotation.z=-.49*s;
    sphere(face,s*.57,.72,.03,.127,.31,.16).rotation.z=-.49*s;
    sphere(dark,s*.48,-.68,0,.32,.203,.3);
    sphere(face,s*.48,-.668,.04,.281,.16,.31);
  }
  sphere(dark,0,0,0,1,.84,.74);
  sphere(face,0,.025,.04,.947,.76,.756);
  for(const s of [-1,1]){
    sphere(dark,.308*s,.102,.71,.212,.233,.126);
    sphere(0xffffff,.308*s-.034,.16,.834,.092,.114,.032);
    sphere(0xff9299,.54*s,-.14,.63,.115,.065,.044);
  }
  sphere(dark,0,-.188,.79,.123,.082,.022);
  return g;
}


export function station(g){
  const rand=rng(808);
  // A salvaged enamel marker. Raised numbers and actual lamps keep the
  // silhouette readable from the high camera without a billboard sprite.
  const sign=group(g,0,0,0);sign.rotation.z=.116;sign.rotation.y=.24;
  cyl(sign,dark,.143,4.27,0,2.04,0);
  for(let i=0;i<6;i++)cyl(sign,i%2?milk:rust,.154,.32,0,.35+i*.32,0);
  box(sign,dark,3.54,1.68,.37,0,3.72,0);
  box(sign,milk,3.44,1.55,.18,0,3.72,.16);
  box(sign,teal,3.28,1.37,.17,0,3.72,.21);
  const face=group(sign,.56,3.71,.343);
  for(const i of [-1,1]) {
    box(face,milk,.164,.994,.09,-.45+i*.268,0,0);
    box(face,milk,.56,.157,.09,-.45,i*.435,0);
  }
  box(face,milk,.155,1.07,.09,.484,0,0);
  box(face,milk,.68,.155,.09,.319,-.078,0);
  box(face,milk,.155,.718,.09,.116,.22,0).rotation.z=-.46;
  const mark=chub(sign,-1.19,3.85,.29,.816,0x24bdfc);
  mark.rotation.y=-.12;mark.rotation.x=-.24;
  const arrow=group(sign,.43,2.46,.17);
  arrow.rotation.z=-.125;
  box(arrow,dark,2.52,.62,.21);
  box(arrow,orange,2.38,.482,.23);
  for(const i of [-1,1])box(arrow,milk,1.02,.216,.285,1.07,i*.273,.064).rotation.z=-i*.66;
  for(let i=0;i<6;i++)cyl(arrow,milk,.074,.11,i*.29-.96,0,.143,8).rotation.x=Math.PI/2;
  for(let i=0;i<10;i++)box(sign,rust,.11,.08,.04,rand(-1.59,1.59),rand()<.5?3.05:4.39,.319);
  tyre(g,.06,.22,0);tyre(g,.08,.57,.02);
  pump(g,1.44,.34,0xd6462a).rotation.z=-.08;
  pump(g,2.67,.03,teal).rotation.z=.055;
  drum(g,-1.33,.16,orange);tyre(g,-1.08,.22,1.12);

}
export function wreckage(set){
  function wreck(x,z,rot) {
    const h=group(set,x,0,z);h.rotation.y=rot;h.rotation.z=.11;
    box(h,0xa84329,4.9,.84,2,0,.54,0);
    box(h,0x43273b,2.54,.79,1.81,-.32,1.28,0);
    const roof=box(h,0x3c9390,2.21,.19,1.91,-.44,1.72,0);roof.rotation.z=-.05;
    for(const s of [-1,1]){
      box(h,0xd88353,.18,.91,1.86,s*1.17-.34,1.28,0).rotation.z=s*.31;
      box(h,dark,.14,.76,.31,-.42,1.28,.88);
      const wheel=tyre(h,s*1.59,.48,1.02);wheel.rotation.x=.22;
      cyl(h,rust,.28,.26,s*1.59,.48,1.05).rotation.x=Math.PI/2;
    }
    for(let i=0;i<6;i++)box(h,dark,.58,.04,.056,1.87,.98,i*.18-.51);
    box(h,0x624557,5.19,.12,2.1,0,.39,0);
    for(const side of [-1,1]){
      box(h,0xdb8744,1.9,.065,.044,.85,.67,side*1.02);
      box(h,teal,.82,.39,.07,-.2,.599,side*1.023).rotation.z=.055;
      box(h,dark,.21,.069,.08,-.42,.78,side*1.063);
    }
    box(h,0xffb346,.38,.14,.08,1.99,.76,1.02);
  }
  wreck(0,0,0);
}
export function plants(plants,kind){
  const rand=rng(721+kind),jade=0x16888a,iron=0x402336;
  const pick=a=>a[Math.floor(rand(0,a.length))];
  function aloe(x,z,s,palette) {
    const g=group(plants,x,0,z);
    for(let j=0;j<10;j++){
      const a=2.4*j, w=rand(.07,.17)*s, span=(.23+j*.055)*s, tip=rand(.5,1.25)*s*(1-j*.048);
      const leaf=new T.BufferGeometry();
      leaf.setAttribute('position',new T.Float32BufferAttribute([
        0,-.06,0, -w,.26*tip,span*.52,0,.4*tip,span*.47, w,.31*tip,span*.5,0,tip,span
      ],3));
      leaf.setIndex([0,2,1,0,3,2,1,2,4,2,3,4,0,1,3,1,4,3]);leaf.computeVertexNormals();
      mesh(g,leaf,pick(palette)).rotation.y=a;
    }
  }
  function cactus(x,z,s){
    const g=group(plants,x,0,z);g.scale.setScalar(s);
    g.rotation.z=rand(-.17,.17);
    cyl(g,0x197e78,.225,2.1,0,1,0,8,.28);
    rock(g,0x38977b,0,2.03,0,.23,.21,.23);
    for(const i of [-1,1]){
      const y=i===1?.79:1.13;
      beam(g,jade,[0,y,0],[.56*i,y+.12,0],.17);
      cyl(g,0x359175,.144,.58,.56*i,y+.38,0,7,.17);
      rock(g,0x5ca072,.56*i,y+.67,0,.145,.16,.15);
      rock(g,0xff3861,.56*i,y+.85,0,.1,.14,.12);
    }
    for(const i of [-1,0,1])box(g,0x76ac77,.036,1.92,.025,.14*i,1,.25-.04*Math.abs(i));
  }
  function dryTree(x,z,scale) {
    const g=group(plants,x,0,z);g.scale.setScalar(scale);
    const trunk=[[0,0,0],[-.26,1.14,0],[.19,2.45,.1],[-.21,3.3,0]];
    for(let i=0;i<3;i++)beam(g,iron,trunk[i],trunk[i+1],.215-i*.052,.142-i*.058);
    for(const side of [-1,1]){
      const end=[side*1.23,1.97+side*.4,-.14];
      beam(g,iron,trunk[1],end,.115,.08);
      beam(g,iron,end,[side*1.49,end[1]+1,.14],.09,.025);
      beam(g,iron,end,[side*1.96,end[1]+.3,-.24],.068,.022);
    }
  }


  if(kind===0)aloe(0,0,1,[0xd78036,0xe9a530,0x9d4823,0xffd26a]);
  if(kind===1)aloe(0,0,1,[0x147571,0x2a9582,0x76ad76,0xc0c365]);
  if(kind===2)cactus(0,0,1);
  if(kind===3)dryTree(0,0,1);
}
export function bones(g){
  for(let i=0;i<5;i++){
    const rib=mesh(g,new T.TorusGeometry(.65-.055*i,.062,5,11,Math.PI),milk,i*.32-.6,-.064,0);
    rib.rotation.y=1.57;
    rock(g,i%2?milk:0xdeae6b,i*.32-.6,.09,.47,.165,.11,.14);
  }
  rock(g,milk,1.12,.13,0,.37,.22,.33);
}
export function straps(g){
  // Thin corner rails and a bright slashed lid on top of the original wood.
  for(const s of [-1,1]){
    for(const z of [-1,1])box(g,0x552d2c,.098,1.02,.098,s*.462,0,z*.462);
    for(const y of [-1,1])box(g,0x523037,1.018,.085,.064,0,y*.441,s*.484);
    for(const y of [-1,1])box(g,0x523037,.064,.085,1.018,s*.484,y*.441,0);
    box(g,0xffd385,1.28,.05,.106,0,.51,0).rotation.y=.785*s;
  }
  box(g,0x167579,.263,.077,.263,0,.53,0).rotation.y=.785;
}
export function gravel(g){
  const r=rng(912);
  for(let i=0;i<8;i++){
    const s=r(.08,.38);
    rock(g,[0xb9522b,0x814031,0xf5a953,0x913633][i%4],r(-1,1),s*.17,r(-.65,.65),s*1.35,s*.57,s*.8).rotation.y=r(0,6);
  }
}
export function tower(g){
  cyl(g,dark,.24,1.9,0,.95,0,8,.35);
  cyl(g,teal,.29,.48,0,1.29,0,8);
  cyl(g,milk,.31,.16,0,1.11,0,8);
  for(const i of [-1,1]){
    beam(g,dark,[.26*i,.25,.12],[.67*i,1.37,.1],.09);
    beam(g,rust,[.78*i,0,0],[.28*i,1.71,0],.115);
    box(g,dark,.22,.28,.34,i*.66,1.7,0);
    box(g,orange,.15,.13,.048,i*.66,1.7,.18);
  }
  box(g,rust,1.84,.22,.24,0,1.92,0);
  box(g,dark,1.21,.56,.18,0,1.52,.19);
  box(g,orange,1.13,.48,.12,0,1.52,.25);
  for(const i of [-1,0,1])box(g,milk,.16,.4,.06,i*.3,1.52,.32).rotation.z=-.42;
  tyre(g,.1,.19,.33);
}
export function mesa(s,perch=false){
  const rand=rng(s),p=[],c=[],ring=[];
  const strata=perch?[0x843738,0xc66135,0xa8442b,0xcb5a2b,0xe8843a,0x96383a,0xf09d47,0xfaae50]:
    [0x6a2a34,0xa33a26,0x8e3231,0xbf4c25,0xdb6332,0x9d3932,0xe5853c,0xf7a646];
  const h=[0,.12,.32,.37,.59,.79,.84,.97,1],w=[1.11,1.02,.91,.98,.89,.79,.86,.79,.67];
  const n=8;
  for(let i=0;i<n;i++){
    const a=tau*(i+rand(-.16,.16))/n,k=rand(.91,1.1);
    ring.push([Math.cos(a)*k,Math.sin(a)*k,rand(-.05,.05)]);
  }
  const tilt=rand(-.105,.105);
  const pts=h.map((y,i)=>ring.map(([x,z,d])=>{
    const f=perch?.85+.16*w[i]:w[i];
    return [x*f+tilt*y,y+((i===0||i===8)?0:d*(i===7?.44:1)),z*f];
  }));
  function tri(a,b,d,k){
    p.push(...a,...b,...d);
    const col=new T.Color(strata[k]);
    for(let j=0;j<3;j++)c.push(col.r,col.g,col.b);
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    for(let k=0;k<8;k++){
      const a=pts[k],b=pts[k+1];
      tri(a[i],b[i],b[j],k);tri(a[i],b[j],a[j],k);
    }
    tri([0,1,0],pts[8][j],pts[8][i],7);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
  geo.computeVertexNormals();
  return geo;
}
