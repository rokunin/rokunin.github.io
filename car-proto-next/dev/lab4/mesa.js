import {T, box,rock,mesh,group,beam,cyl,clamp,tau,rng,track,height,batch} from './kit.js';

const iron=0x302438, rust=0x9a4935, bone=0xffdb94, jade=0x16888a, faded=0x64c4b8;
const ochre=[0xb0482c,0x762d2d,0xc5582f,0xe88945,0x942e29,0xf5ab5b];
const dry=[0xd78036,0xe9a530,0x9d4823,0xffd26a];
const mint=[0x147571,0x2a9582,0x76ad76,0xc0c365];
const rim=[0x76504c,0x8e3932,0xc15a34,0x522b38,0xed8849];

export function badlands(scene,shade) {
  const stuff=group(scene), plants=group(scene), set=group(scene);
  const rand=rng(8704), pick=a=>a[Math.floor(rand(0,a.length))];
  function at(p,x,z){return group(p,x,height(x,z),z);}
  // Sedimentary shelves share a broken perimeter. Offset successive rings
  // to make the strata cantilever rather than stacking identical cylinders.
  function mesa(x,z,w,h,d){
    const g=at(stuff,x,z), n=8, pts=[], lean=rand(-.21,.21), tilt=rand(-.21,.21);
    for(let i=0;i<n;i++){
      const a=i*tau/n+rand(-.27,.27), s=rand(.74,1.19);
      pts.push([Math.cos(a)*w*s,Math.sin(a)*d*s,rand(-.04,.04)]);
    }
    const rings=[[-.24,1.16],[.14,1.02],[.29,.94],[.34,1.01],[.55,.86],[.67,.88],[.71,.78],[.85,.78],[.86,.87],[.965,.8],[1,.68]];
    const surface=rings.map(([f,k],j)=>pts.map(([a,b,r])=>[
      a*k+lean*h*f,(f+r)*h+tilt*a+rand(-.014,.014)*h,b*k+f*.08*w
    ]));
    const tones=[1,4,0,2,0,1,2,4,3,5];
    function face(data,c) {
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(data,3));geo.computeVertexNormals();
      mesh(g,geo,c);
    }
    for(let k=0;k<rings.length-1;k++){
      const a=surface[k], b=surface[k+1], data=[];
      for(let j=0;j<n;j++){
        const next=(j+1)%n;
        data.push(...a[j],...b[j],...b[next],...a[j],...b[next],...a[next]);
      }
      face(data,ochre[tones[k]]);
    }
    const top=surface.at(-1), data=[];
    for(let j=0;j<n;j++)data.push(lean*h,h,.08*w,...top[(j+1)%n],...top[j]);
    face(data,ochre[3]);
    shade(x,z,1.38*w,1.45*d,.93);
    for(let i=0;i<7;i++){
      const a=rand(0,tau),r=rand(.17,.56);
      rock(g,pick(rim),Math.sin(a)*w*1.1,r*.14,Math.cos(a)*d*1.14,r*1.24,r*.96,r).rotation.y=a;
    }
  }
  function aloe(x,z,s,palette) {
    const g=at(plants,x,z);
    for(let j=0;j<10;j++){
      const a=2.4*j, w=rand(.07,.17)*s, span=(.23+j*.055)*s, tip=rand(.5,1.25)*s*(1-j*.048);
      const leaf=new T.BufferGeometry();
      leaf.setAttribute('position',new T.Float32BufferAttribute([
        0,-.06,0, -w,.26*tip,span*.52,0,.4*tip,span*.47, w,.31*tip,span*.5,0,tip,span
      ],3));
      leaf.setIndex([0,2,1,0,3,2,1,2,4,2,3,4,0,1,3,1,4,3]);leaf.computeVertexNormals();
      mesh(g,leaf,pick(palette)).rotation.y=a;
    }
    shade(x,z,.58*s,.43*s,.9,1);
  }
  function cactus(x,z,s){
    const g=at(plants,x,z);g.scale.setScalar(s);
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
    shade(x,z,s*.6,s*.56,.7,1);
  }
  function dryTree(x,z,scale) {
    const g=at(plants,x,z);g.scale.setScalar(scale);
    const trunk=[[0,0,0],[-.26,1.14,0],[.19,2.45,.1],[-.21,3.3,0]];
    for(let i=0;i<3;i++)beam(g,iron,trunk[i],trunk[i+1],.215-i*.052,.142-i*.058);
    for(const side of [-1,1]){
      const end=[side*1.23,1.97+side*.4,-.14];
      beam(g,iron,trunk[1],end,.115,.08);
      beam(g,iron,end,[side*1.49,end[1]+1,.14],.09,.025);
      beam(g,iron,end,[side*1.96,end[1]+.3,-.24],.068,.022);
    }
    shade(x,z,.87,.62,.7,1);
  }

  for(const s of [-1,1])for(let i=0;i<75;i++){
    const x=rand(-72,72), z=s*rand(14,53);
    mesa(x,z,rand(1.25,4.6),rand(1.65,7.8),rand(1.2,3.7));
  }
  // Clear a continuous dry wash. These groups break the route into bays.
  for(const args of [[-13,-8,3.6,4.2,2.75],[-9,-8,2,2.7,1.6],[5.8,-6.8,2.55,3.45,2.2],
    [8.6,-5.5,2.35,5.75,2.1],[4.4,-5.5,1.05,1.37,1.2],[11,-4,1.9,2.8,1.65],
    [10,10.3,2.4,1.95,1.75],[-8.9,8.35,2.3,1.65,2.3],[-11,7.5,1.8,2.45,1.5],
    [-24,-5.2,3.05,4.75,2.65],[-27,11,2.6,4.6,2.5],[21,-10.65,3.9,4.8,3.4],
    [25,-10,2.3,5.9,2.3],[36,-11,2.7,4.6,2.4],[32,5.7,2.4,2.2,2.7],
    [34,5.7,1.75,3.67,1.75],[43,8,2.28,1.8,2.15],[-38,-5,2.6,3.9,2.8],
    [14,-12,4.5,4.3,3.2],[-17,5.2,2.2,2.4,2.2],[0,13,3,2.23,1.8]])mesa(...args);

  for(let i=0;i<325;i++){
    const x=rand(-58,58),z=track(x)+rand(4.5,18)*pick([-1,1]);
    aloe(x,z,rand(.26,1.04),rand()<.72?dry:mint);
  }
  for(const p of [[-7.5,-4.8,1.08],[4.7,-3.3,1.14],[8.75,6.34,1.06],[-5.66,6.9,.89],[17.45,-7.2,.92],[19,8,1.23],[27,-9,1.32],[32,2.6,.74],[-24,9,.97],[-31,-2,1.25]])cactus(...p);
  for(const p of [[9.98,-2.83,1.04],[-18,-9,.92],[-28,-5,1.5],[24,4.4,1.21],[36,-6,.87]])dryTree(...p);
  // Clusters, not a regular distribution of dots across the driving line.
  for(let i=0;i<240;i++) {
    const x=rand(-55,55),z=track(x)+pick([-1,1])*rand(3.2,19), s=rand(.08,.51);
    for(let j=0;j<5;j++) {
      const u=x+rand(-1,1),v=z+rand(-.7,.7), r=s*(1-j*.155);
      rock(stuff,pick(rim),u,height(u,v)+r*.14,v,r*1.36,r*.59,r*.89).rotation.y=rand(0,tau);
      shade(u,v,r*1.49,r*1.16,.83);
    }
  }
  for(let i=0;i<950;i++){
    const x=rand(-53,53),z=track(x)+rand(-6,6),w=rand(.02,.135);
    rock(stuff,pick(rim),x,height(x,z),z,w*1.7,w*.34,w*.64).rotation.y=rand(-.36,.42);
  }
  return {stuff,plants,set,rand,at,finish(){batch(stuff);batch(plants);batch(set);}};
}
