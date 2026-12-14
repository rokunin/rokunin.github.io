import {T,rng,tau} from '../../car-proto-next/dev/lab4/kit.js';
import {model,plants,gravel,mesa,station,wreckage,tower,bones,straps} from './models.js';
import {dryGround} from './sand.js';

export function wasteland(game,ground){
  const scene=game.scene, r=rng(game.SEED+1404);
  const soil=dryGround(game,ground);
  const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,flatShading:true});
  const shrub=new T.MeshStandardMaterial({vertexColors:true,emissive:0x42321d,roughness:.92});
  const tufts=new T.MeshBasicMaterial({vertexColors:true,color:0xdfcfb3,depthWrite:false,side:T.DoubleSide});
  const aim=scene.getObjectByName('aim-reticle');
  const outline=new T.Mesh(new T.RingGeometry(.424,.87,32).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x21182e,depthWrite:false,transparent:true,opacity:.91}));
  outline.renderOrder=-1;aim.add(outline);
  const oldAim=aim.material.color.clone();
  const rails=model(straps);
  const old=[], walls=new Set(), swaps=[];
  for(const node of scene.children)if(node.name==='old-scenery')old.push(node);
  const cliffs=Array.from({length:5},(_,i)=>mesa(732+i*45));
  const perch=mesa(117,true);
  const sign=model(station),pole=model(tower),wreck=model(wreckage);
  let index=0;
  // Only swap the children of a collider. Never hide its root: .visible is
  // gameplay state and carries networked smash, lift and rise events.
  for(const o of game.obstacles){
    const g=o.mesh;
    if(o.wall && g!==game.doorMesh)walls.add(g.material);
    if(o.crate){
      const trim=new T.Mesh(rails,stone);trim.scale.setScalar(o.h);trim.receiveShadow=true;
      g.add(trim);swaps.push(trim);
    }
    if(!o.rock&&!o.pillar)continue;
    old.push(...g.children);
    const i=index++;
    const pump=o.pillar&&i%7===0,utility=o.pillar&&i%7===3;
    const geo=o.rock?perch:pump?sign:utility?pole:cliffs[i%cliffs.length];
    const m=new T.Mesh(geo,stone);
    m.name=o.rock?'Nest shelf':pump?'Stop 04':utility?'Road marker':'Sandstone';
    m.position.y=-o.h*.5;
    if(pump){
      m.scale.set(o.hx*.5,o.h/4.64,o.hz*.97);
      m.rotation.y=.62;m.position.x=-.19;m.position.z=.19;
    }else if(utility){
      m.scale.set(o.hx,o.h/2,o.hz);m.rotation.y=.59;
    }else{
      m.scale.set(o.rock?o.r*.95:o.hx*1.12,o.h,o.rock?o.r*.95:o.hz*1.12);
    }
    m.castShadow=m.receiveShadow=true;
    swaps.push(m);g.add(m);
  }
  // Each prototype gets a compact instance buffer. Stream only the current
  // neighbourhood; the rest of the 360 m map has no per-frame draw cost.
  const pools=[],dummy=new T.Object3D();
  function pool(geo,layer,cast=true){
    const list=[];
    const put=(x,z,w,h=w,d=w,yaw=0)=>{
      dummy.position.set(x,0,z);dummy.scale.set(w,h,d);dummy.rotation.y=yaw;
      dummy.updateMatrix();
      list.push({x,z,m:dummy.matrix.clone()});
    };
    pools.push({layer,list,geo,cast});
    return put;
  }
  const strata=cliffs.map(geo=>pool(geo,'ridge'));
  const herb=[0,1,2,3].map(i=>pool(model(g=>plants(g,i)),'brush',i>=2));
  const scatter=pool(model(gravel),'grit',false);
  const rib=pool(model(bones),'props',false);
  const ruin=pool(wreck,'props'),garage=pool(sign,'props');
  let edgeIndex=0;
  // Replace perimeter slabs with a broken rim and higher outcrops behind it.
  // Leave the actual boss door, rune circle and the full portal width clear.
  for(const o of game.obstacles){
    if(!o.wall||o.mesh===game.doorMesh)continue;
    const p=o.mesh.position,vertical=o.hz>o.hx;
    const len=Math.max(o.hx,o.hz)*2;
    const side=vertical?Math.sign(p.x):Math.sign(p.z);
    const count=Math.ceil(len/3.5),step=len/count;
    const inner=p.x===game.ROOM_X1;
    const front=(vertical?p.x:p.z)>0;
    for(let i=0;i<count;i++){
      const along=step*(i+.5)-len/2;
      const x=p.x+(vertical?side*r(.62,1.14):along),z=p.z+(vertical?along:side*r(.6,1.15));
      const h=o.h*r(.52,front?1.19:1.59);
      strata[i%5](x,z,vertical?2.16:step*.84,h,vertical?step*.84:2.16);
      soil.stain(x,z,2.7,2.7);
      if(inner&&Math.abs(z)<game.ROOM_HZ+6)continue;
      if(i%2===0){
        const off=r(5,9),u=x+(vertical?side*off:0),v=z+(vertical?0:side*off);
        strata[(i+2)%5](u,v,r(3.2,5.9),r(2.1,front?5:12),r(2.6,4.7),r(0,6));
        soil.stain(u,v,4,4);
        if(++edgeIndex%7===0)ruin(u,v-3,1.3,1.3,1.3,r(-.6,.6));
      }
    }
  }
  const A=game.ROOM_X1;
  for(let i=0;i<325;i++){
    const side=i%4, t=r(-A-38,A+38), k=r(A+15,A+48);
    const x=side===0?-k:side===1?k:t,z=side===2?-k:side===3?k:t;
    if(x>A&&Math.abs(z)<game.ROOM_HZ+12)continue;
    strata[i%5](x,z,r(2.6,7),r(2.6,14),r(3.3,7),r(0,6));
  }
  // Sparse clumps with breathing space for targets, pickups and bullet trails.
  // Set dressing inside the playable field is low enough to drive over.
  const clear=(x,z)=>Math.hypot(x,z)>9 && !game.obstacles.some(o=>
    Math.abs(o.mesh.position.x-x)<o.hx+1.9 && Math.abs(o.mesh.position.z-z)<o.hz+1.9);
  for(let i=0;i<940;i++){
    const x=r(-A+2,A-2), z=r(-A+2,A-2);
    if(!clear(x,z))continue;
    const count=r(1.7,4.2);
    for(let j=0;j<count;j++){
      const u=x+r(-1.15,1.15),v=z+r(-.76,.76),s=r(.54,1.2);
      herb[r()<.67?0:1](u,v,s,s,s,r(0,tau));
      soil.stain(u,v,.63*s,.58*s,1);
    }
    if(i%4===0){
      const size=r(.71,1.06);
      herb[i%24===0?3:2](x,z,size,size,size,r(.12,1.41));soil.stain(x,z,.81,.62,1);
    }
    if(i%8===1){rib(x,z,.96,.96,.96,r(0,tau));soil.stain(x,z,1.21,.69,2);}
  }
  for(let i=0;i<2800;i++){
    const x=r(-A,A),z=r(-A,A),s=r(.26,1.19);
    scatter(x,z,s,s,s,r(0,tau));
    soil.stain(x,z,.71*s,.52*s);
  }
  // A line of service stops in the canyon beyond the northern border.
  for(let i=-5;i<=5;i++){
    garage(i*32,-A-3.4,1.34,1.34,1.34,.6);
    ruin(i*32-5,-A-3.35,1.13,1.13,1.13,-.23);
  }
  for(const p of pools){
    const small=p.layer==='brush'&&!p.cast;
    const m=new T.InstancedMesh(p.geo,small?tufts:p.layer==='brush'?shrub:stone,p.list.length);
    if(small)m.renderOrder=1;
    m.name='Badlands '+p.layer;m.count=0;m.visible=false;
    m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.castShadow=p.cast;m.receiveShadow=true;
    scene.add(m);p.mesh=m;
  }
  let cx=Infinity,cz=Infinity,reach=0;
  function refresh(){
    const {x,z}=game.camFocus,cam=game.camera;
    const radius=Math.ceil(Math.hypot(cam.right,cam.top*1.74)/cam.zoom)+22;
    if(Math.abs(x-cx)<6&&Math.abs(z-cz)<6&&reach===radius)return;
    cx=x;cz=z;reach=radius;
    for(const pool of pools){
      const m=pool.mesh;if(!m.visible)continue;
      let n=0;
      for(const q of pool.list)if(Math.abs(q.x-x)<radius&&Math.abs(q.z-z)<radius)m.setMatrixAt(n++,q.m);
      m.count=n;
      m.instanceMatrix.clearUpdateRanges();
      if(n)m.instanceMatrix.addUpdateRange(0,16*n);
      m.instanceMatrix.needsUpdate=true;
    }
  }
  const oldColor=game.pillarMat.color.clone(),crate=game.crateMat.color.clone();
  function apply(on,v){
    outline.visible=on;
    if(on)aim.material.color.setRGB(.22,1.62,1.29);
    else aim.material.color.copy(oldAim);
    for(const m of walls)m.visible=!on;
    for(const m of old)m.visible=!on;
    for(const m of swaps)m.visible=on;
    for(const p of pools)p.mesh.visible=on&&(p.layer==='ridge'||p.layer==='grit'||v[p.layer]);
    if(on){game.pillarMat.color.setHex(0xe38a54);game.crateMat.color.setHex(0xffcf88);}
    else {game.pillarMat.color.copy(oldColor);game.crateMat.color.copy(crate);}
    soil.apply(on,v);cx=Infinity;
    if(on)refresh();
  }
  return {stone,apply,update(){refresh();soil.update();}};
}
