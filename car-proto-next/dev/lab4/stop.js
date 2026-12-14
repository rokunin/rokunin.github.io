import {T,box,cyl,mesh,group,rock,beam,tau,track,height,batch,clamp,rng} from './kit.js';
import {contact} from './buggy.js';

const dark=0x251e33, rust=0x983733, orange=0xf15f24, teal=0x098b92, mint=0x5cd5b8, milk=0xffe6a1;
function drum(p,x,z,c) {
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

export function outpost(scene,world,groundShade,sand) {
  const shade=(x,z,w,h,a)=>groundShade(x,z,w,h,a,2);
  const {set,at,rand}=world;
  const g=at(set,-5.45,-5.55);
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
  shade(-4.84,-5.56,3,1.42,.97);
  // Mismatched roadside pylons, sagging cables and pennants.
  function cable(a,b,flags) {
    const point=u=>a.map((v,i)=>v+(b[i]-v)*u-(i===1?Math.sin(u*Math.PI)*1.24:0));
    for(let i=0;i<14;i++){
      beam(set,dark,point(i/14),point((i+1)/14),.026);
      if(flags&&i%2===0&&i>1){
        const p=point(i/14), q=point((i+.83)/14);
        const data=[...p,...q,(p[0]+q[0])*.5+.074,(p[1]+q[1])*.5-rand(.42,.84),p[2]+.16];
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(data,3));geo.setIndex([0,2,1,1,2,0]);geo.computeVertexNormals();
        const c=new T.MeshStandardMaterial({color:[mint,milk,orange][i%3],side:T.DoubleSide});
        mesh(set,geo,c);
      }
    }
  }
  let prev;
  for(const [x,z,h] of [[-43,-7,4.8],[-31,-8,5.6],[-18,-9,4.3],[-7.6,-7.2,5.8],[2.5,-8.7,4.4],[14,-10,5.4],[23,-12,6.8],[33,-8.3,4.7],[44,-7.8,5.4]]){
    const pole=at(set,x,z), lean=rand(-.39,.54);
    beam(pole,0x6a3730,[0,-.15,0],[lean,h,0],.18,.104);
    box(pole,dark,1.9,.16,.19,lean,h-.31,0);
    for(const j of [-1,1])cyl(pole,j===1?milk:teal,.096,.325,lean+j*.76,h-.115,0);
    const top=[x+lean-.76,pole.position.y+h,z];
    if(prev)cable(prev,top,x===2.5||x===33||x===-18);
    shade(x,z,.51,.51);prev=top;
  }
  function wreck(x,z,rot) {
    const h=at(set,x,z);h.rotation.y=rot;h.rotation.z=.11;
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
    shade(x,z,3.1,1.6,.95);
  }
  wreck(6.6,8.35,-.35);wreck(-14,-7,.41);wreck(23.6,-6.23,.44);wreck(38,-6,-.21);
  for(const [x,z] of [[-21,6],[7.74,-1.81],[19,-5.3],[27,3],[38,6],[-25,-2],[-3.2,6.53]]){
    const a=at(set,x,z);
    drum(a,0,0,rand()<.5?teal:rust);
    drum(a,1.24,.11,orange).rotation.z=.25;
    tyre(a,.38,.2,1.22);shade(x+.51,z,1.65,.91);
  }
  // Rib cage in the sun, with the smaller bones trailing away in the sand.
  for(const [x,z] of [[3.31,-3.81],[-6.3,4.2],[16,6.15],[-32,10],[34,-5.8],[-11,3.5]]){
    const r=at(set,x,z);r.rotation.y=rand(-.8,.7);
    for(let i=0;i<5;i++){
      const rib=mesh(r,new T.TorusGeometry(.65-.055*i,.064,5,11,Math.PI),milk,i*.32,-.064,0);
      rib.rotation.y=1.57;
      rock(r,i%2?milk:0xdeae6b,i*.32,.09,.47,.165,.11,.14);
    }
    shade(x+.51,z,1.22,.66,.54);
  }


  const locals=[];
  for(const [x,z,s] of [[2.93,6.48,.61],[3.93,6.14,.43],[-1.53,-5.27,.62],[20.75,3.65,.59],[27.83,2.6,.58],[-26,8,.69]]){
    const critter=chub(scene,x,height(x,z)+s*.85,z,s,0x26a6ff);
    critter.rotation.x=-.34;critter.rotation.y=rand(-.45,.21);
    shade(x,z,s*1.16,s*.93,.9);
    locals.push({critter,s,h:critter.position.y});
  }
  // Dry river shelf. Its central surface matches the flight curve and
  // the uneven shoulders descend into scree on either side.
  const ledge=group(scene), faces=[];
  const surface=(x,side)=>{
    const u=clamp((x-6)/5), edge=Math.abs(side);
    const y=1.55*u**1.55*(1-clamp((edge-1.6)/1.44));
    return [x,y+.01-.085*clamp(edge-2.25)+.048*Math.sin(x*5+side)*clamp(edge-1.6),track(x)+side];
  };
  function quad(a,b,c,d){faces.push(...a,...b,...c,...b,...d,...c);}
  function flush(c){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(faces,3));
    geo.computeVertexNormals();mesh(ledge,geo,c);faces.length=0;
  }
  for(const s of [-1,1]){
    for(let i=0;i<10;i++){
      const a=6+i*.5,b=a+.5;
      for(const [u,v] of [[0,1.58],[1.58,2.4],[2.4,3.37]]){
        const left=s>0?u:-v, right=s>0?v:-u;
        quad(surface(a,left),surface(a,right),surface(b,left),surface(b,right));
      }
    }
    flush(sand);
    for(let i=0;i<12;i++){
      const x=6+rand(0,5),k=(x-6)/5,z=track(x)+s*rand(2.24,2.85);
      rock(ledge,i%2?0xa64d2e:0xcb5a2c,x,k*.36,z,.38+rand(0,.35),.12+.59*k,.58);
      groundShade(x,z,.78,.58);
    }
    for(let i=0;i<9;i++){
      const z=track(11)+s*(i*.33+.09),h=1.51*(1-clamp((i*.33-1.65)/1.4));
      rock(ledge,i%3?0xab4930:0xd36337,10.96,h*.39,z,rand(.25,.49),h*.6,.53);
    }
    for(const x of [7.54,8.52,9.5]){
      const p=surface(x+.54,0),q=surface(x,s*1.1);p[1]+=.024;q[1]+=.024;
      beam(ledge,milk,p,q,.085,.066);
    }
    const x=10.76,z=track(x)+3.22*s;
    cyl(set,dark,.061,2.36,x,1.14,z);
    box(set,orange,.66,.48,.06,x-.28,2.08,z).rotation.z=.13;
  }
  batch(ledge);
  return (t,on)=>{
    set.visible=on;
    for(const {critter,h,s} of locals){
      critter.visible=on;
      critter.position.y=h+.16*s*Math.abs(Math.sin(t*5+critter.position.x));
    }
  };
}

export function smash(scene) {
  const rand=rng(413), root=group(scene,contact+2,0,track(contact)), boards=[], sparks=[];
  function plank(o){
    boards.push({o,pos:o.position.clone(),q:o.quaternion.clone(),vx:rand(2,8),vy:rand(3,8.9),vz:rand(-6,6),axis:new T.Vector3(rand(-1,1),rand(-1,1),rand(-1,1)).normalize(),spin:rand(4,12)});
  }
  for(const i of [-1,0,1]) {
    for(let j=0;j<3;j++){
      plank(box(root,j%2?0x954225:0xc47134,.29,.435,1.35,0,j*.453+.24,i*1.43));
    }
    for(const side of [-1,1])plank(box(root,dark,.35,1.45,.105,0,.742,i*1.43+side*.61));
    const brace=box(root,i===0?teal:orange,.22,1.63,.19,-.25,.737,i*1.43);
    brace.rotation.x=.74;
    plank(brace);
  }
  const glow=new T.MeshBasicMaterial({color:0xffdd59});
  for(let i=0;i<29;i++){
    const o=mesh(root,new T.ConeGeometry(.117,1,4),i%3?glow:0xff5119);
    const a=i/29*tau, dir=new T.Vector3(Math.cos(a),Math.sin(a),rand(-.67,.31)).normalize();
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir);
    o.castShadow=false;
    sparks.push({o,dir,k:rand(.8,2.1)});
  }
  return (x,on)=>{
    const a=Math.max(0,(x-contact)/8), blast=clamp(a/.37);
    root.visible=on;
    for(const b of boards){
      const t=Math.min(a,(b.vy+Math.sqrt(b.vy*b.vy+2*19*b.pos.y))/19);
      b.o.position.copy(b.pos);
      b.o.position.x+=b.vx*t;
      b.o.position.y=Math.max(.08,b.pos.y+b.vy*t-9.5*t*t);
      b.o.position.z+=b.vz*t;
      b.o.quaternion.copy(b.q);
      b.o.rotateOnWorldAxis(b.axis,b.spin*t);
    }
    for(const {o,dir,k} of sparks){
      o.visible=a>0&&blast<1;
      o.position.copy(dir).multiplyScalar((.63+blast*2.35)*k);o.position.y+=1.13;
      o.scale.setScalar(Math.sin(Math.PI*blast)*k);
    }
  };
}
