// The scenery belongs to the staging rig. Batch repeated, static shapes by geometry and finish.
function buildYard(d, origin, hero) {
  const T=d.THREE, root=new T.Group(), batches=new Map();
  root.position.copy(origin); root.name='Pit stop • practicals'; d.scene.add(root);
  const surface=(color,roughness=.54,metalness=.35)=>new T.MeshStandardMaterial({color,roughness,metalness,flatShading:true});
  const lit=(color,intensity)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity)});
  const dark=surface(0x192438), gun=surface(0x455973,.37,.62), rubber=surface(0x101627,.92,.05);
  const orange=surface(0xff841b,.38), silver=surface(0xabc4d3,.36,.55), jade=surface(0x197580);
  const warm=lit(0xff9a34,4.2), cold=lit(0x42ebff,3.8), white=lit(0xffe6a3,6.2), red=lit(0xff3120,3.1);
  const box=new T.BoxGeometry(), cyl=new T.CylinderGeometry(.5,.5,1,10), leaf=new T.OctahedronGeometry(.5);
  const v=(x,y,z)=>new T.Vector3(x,y,z), temp=new T.Object3D();
  const stamp=(g,m,pos,size,rotation)=>{
    temp.position.copy(pos); temp.scale.copy(size);temp.quaternion.identity();
    if(rotation?.isQuaternion)temp.quaternion.copy(rotation);
    else if(rotation)temp.rotation.set(...rotation);
    temp.updateMatrix();
    const key=g.id+'-'+m.id;
    if(!batches.has(key))batches.set(key,{g,m,transforms:[]});
    batches.get(key).transforms.push(temp.matrix.clone());
  };
  const B=(m,x,y,z,w,h,depth,ry=0,rx=0,rz=0)=>stamp(box,m,v(x,y,z),v(w,h,depth),[rx,ry,rz]);
  const C=(m,x,y,z,w,h)=>stamp(cyl,m,v(x,y,z),v(w,h,w));
  const beam=(m,a,b,r)=>{
    const dir=b.clone().sub(a);
    stamp(cyl,m,a.clone().lerp(b,.5),v(r,dir.length(),r),new T.Quaternion().setFromUnitVectors(v(0,1,0),dir.normalize()));
  };
  function cable(a,b,sag,r=.052) {
    let last=a;
    for(let i=1;i<=16;i++) {
      const t=i/16, p=a.clone().lerp(b,t);p.y-=4*t*(1-t)*sag;
      beam(rubber,last,p,r);last=p;
    }
  }
  let seed=38155;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  // Exposed steel uprights, rotating hazard collars and louvred twin work lights.
  function mast(x,z,sign,bulb) {
    C(rubber,x,.12,z,1.27,.23); C(gun,x,.4,z,.94,.46); C(dark,x,1,z,.66,1.15);
    C(orange,x,1.15,z,.68,.54);
    for(let i=0;i<2;i++)C(dark,x,1+i*.25,z,.69,.085);
    C(silver,x,2.85,z,.23,3.7);
    C(dark,x,4.67,z,.32,1.35);
    for(const y of [.65,1.58,3.92,4.33,5.25])C(gun,x,y,z,.42,.18);
    for(const y of [1.73,3.74,4.5])C(bulb,x,y,z,.35,.075);
    B(gun,x+.13,2.7,z+.12,.14,2,.14);
    B(orange,x,5.36,z,1.68,.22,.48,.68);
    for(const i of [-1,1]){
      const a=x+i*.32,b=z-i*.23;
      B(dark,a,5.62,b,.76,.76,.67,.68,-.35);
      B(gun,a,5.96,b,.79,.12,.77,.68,-.35);
      B(bulb,a+.17,5.50,b+.22,.64,.37,.19,.68,-.35);
      for(const j of [0,1])B(sign<0?white:cold,a+.25,5.41+j*.15,b+.29,.51,.073,.12,.68,-.35);
    }
    beam(gun,v(x,4.2,z),v(x+sign*.62,5.3,z+sign*.29),.105);
    C(dark,x,6.13,z,.16,.37);C(red,x,6.36,z,.14,.12);
    if(hero) {
      cable(v(x,5.2,z),v(x+sign*9,6,z-sign*8),1.36,.063);
      cable(v(x,4.9,z),v(x+sign*9,5.8,z-sign*8),2.05,.045);
    }
  }
  mast(-5,1.5,-1,warm);mast(6,-4,1,cold);
  const foliage=[0x206765,0x40977d,0x6da542,0xb5c144].map(c=>surface(c,.85,.02));
  function weeds(x,z,s) {
    for(let i=0;i<18;i++) {
      const a=rand()*6.28, w=rand()*.65*s, h=s*(.22+rand()*.85);
      const n=v(Math.cos(a)*w,h,Math.sin(a)*w);
      stamp(leaf,foliage[i%4],v(x,.04,z).addScaledVector(n,.37),v(.12*s+s*rand()*.14,n.length()*1.32,.08*s),new T.Quaternion().setFromUnitVectors(v(0,1,0),n.normalize()));
    }
  }
  function drums(x,z,c) {
    C(dark,x,.68,z,1.12,1.36); C(c,x,.69,z,1.15,1.27);
    for(const y of [.12,.51,1.06,1.34])C(gun,x,y,z,1.2,.07);
    C(dark,x+.2,1.39,z+.23,.23,.09);
    C(silver,x,.87,z,1.16,.145);
  }
  function barrier(x,z,rot) {
    const off=(r,f)=>[x+r*Math.cos(rot)+f*Math.sin(rot),z-r*Math.sin(rot)+f*Math.cos(rot)];
    B(dark,x,.5,z,4.25,.96,1.04,rot);
    B(dark,x,1.12,z,4.09,.6,.87,rot);
    B(gun,x,1.46,z,4.15,.095,.85,rot);
    for(let j=-2;j<=2;j++){
      const [a,b]=off(j*.72,.45);B(orange,a,1.11,b,.38,.55,.055,rot,0,-.42);
    }
    for(const r of [-1.77,1.77]) {
      const [a,b]=off(r,0);B(dark,a,.37,b,.41,.72,1.34,rot);
      B(gun,a,1.58,b,.25,.19,.3,rot);B(warm,a,1.73,b,.21,.17,.26,rot);
    }
  }
  if(hero){
    barrier(-6,-3.85,0);barrier(-1.5,-4,0);barrier(3,-4.1,0);
    barrier(-7.65,4.0,Math.PI/2);barrier(-6.3,8.5,-.2);
    barrier(5.2,-8,Math.PI/2);barrier(9.7,-3.7,0);
    for(let i=0;i<2;i++){
      const y=1+i*1.12;
      beam(gun,v(-14,y,-6.8),v(4.5,y,-6.8),1.04);
      for(let x=-13;x<4.5;x+=2.6)beam(dark,v(x,y,-6.8),v(x+.17,y,-6.8),1.21);
    }
    for(const x of [-10,-5,0,4]) {
      B(dark,x,2.1,-8.6,4.8,4.2,2);
      B(gun,x,4.21,-8.6,4.97,.2,2.1);
      B(jade,x,2.18,-7.53,4.57,3.8,.24);
      for(let j=-3;j<=3;j++)B(dark,x+j*.62,2.2,-7.34,.16,3.89,.26);
      B(cold,x,3.75,-7.15,1.85,.055,.12);
    }
    for(const [x,z,c] of [[-5.8,.4,jade],[-6.3,1.65,orange],[-4.8,3.4,orange],[4.5,-2.8,jade],[6.02,-2.66,jade],[8.6,-2.5,orange],[-7.6,7.4,jade],[6,9,orange]])drums(x,z,c);
    for(const [x,z] of [[-5,.55],[-6,2.8],[-4.1,3.45],[-7.11,4.4],[-3.61,-3.4],[6,-3],[6.9,-2.4],[3.4,-3.4],[-1.4,-3.5],[5,7.85],[-6,8.22],[9,-1.3]])weeds(x,z,.65+rand()*.72);
    for(let i=0;i<110;i++){
      const x=rand()*22-11,z=rand()*16-7,r=rand()**3*.25+.06;
      if(Math.abs(z)<2.9 && Math.abs(x)<4)continue;
      stamp(leaf,rand()<.8?gun:orange,v(x,.02,z),v(r*1.4,r*.67,r),[rand(),rand()*4,rand()]);
    }
    // Spill hoses on the pad follow the same world axes as the slabs.
    for(let j=0;j<2;j++) {
      let last=v(-5,.07,1.5);
      for(let k=1;k<=50;k++){
        const f=k/50,p=v(-5+Math.sin(f*9.5+j*.29)*(2.2-j*.34)-1.4*f,.075,1.5+f*10);
        beam(rubber,last,p,.115);last=p;
      }
    }
  }
  for(const {g,m,transforms} of batches.values()){
    const mesh=new T.InstancedMesh(g,m,transforms.length);
    transforms.forEach((tr,i)=>mesh.setMatrixAt(i,tr));mesh.castShadow=mesh.receiveShadow=!m.isMeshBasicMaterial;root.add(mesh);
  }
  return root;
}
