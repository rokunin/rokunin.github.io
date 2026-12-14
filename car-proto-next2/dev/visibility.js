import {T} from '../../car-proto-next/dev/lab4/kit.js';

// Cull static scenery only. A single instanced draw can span the whole map.
// Keep the source matrices intact so the visible prefix can change every frame.
function batch(mesh,matrices){
  const cells=new Map(), slots=new Uint32Array(matrices.length);
  const geo=mesh.geometry;
  if(!geo.boundingBox)geo.computeBoundingBox();
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const items=matrices.map((matrix,id)=>{
    const x=Math.floor(matrix.elements[12]/20),z=Math.floor(matrix.elements[14]/20);
    const key=x+','+z;
    if(!cells.has(key))cells.set(key,{bounds:new T.Box3(),active:false});
    const box=geo.boundingBox.clone().applyMatrix4(matrix);
    return {matrix,box,region:box.clone(),cell:cells.get(key),id:id+1};
  });
  let invalid=true;
  const offset=new T.Vector3(), extra=new T.Box3();
  function prepare(light,mirror){
    for(const cell of cells.values())cell.bounds.makeEmpty();
    for(const {box,region,cell} of items){
      region.copy(box);
      if(mesh.castShadow){
        // Extrude the caster down the sunlight direction, past the ground.
        // Leave room for the shadow filter and the camera moving off the caster.
        offset.copy(light).multiplyScalar(-(box.max.y+.6)/light.y);
        region.union(extra.copy(box).translate(offset)).expandByScalar(.7);
      }
      // A reflected camera sees a vertically mirrored copy of the object.
      if(mirror){
        // Its shadow can also reach the reflected ground from off screen.
        extra.copy(region);
        extra.min.y=-region.max.y;extra.max.y=-region.min.y;
        region.union(extra);
      }
      cell.bounds.union(region);
    }
    invalid=true;
  }
  function select(frustum){
    for(const cell of cells.values())cell.active=frustum.intersectsBox(cell.bounds);
    let n=0,changed=false;
    // Preserve ordering, including the tufts which share one depth layer.
    for(const q of items){
      if(!q.cell.active||!frustum.intersectsBox(q.region))continue;
      if(invalid||slots[n]!==q.id){
        changed=true;
        mesh.setMatrixAt(n,q.matrix);slots[n]=q.id;
      }
      n++;
    }
    changed=changed||n>mesh.count;
    mesh.count=n;invalid=false;
    if(n&&changed){
      const attr=mesh.instanceMatrix;
      attr.clearUpdateRanges();
      // The GPU may not have received an earlier range if the object was
      // temporarily hidden. Always send the full active prefix on a change.
      attr.addUpdateRange(0,n*16);
      attr.needsUpdate=true;
    }
  }
  return {mesh,prepare,select};
}

export function scenery(game,pools,original){
  const dry=pools.map(p=>batch(p.mesh,p.list));
  const classic=original.filter(m=>m.isInstancedMesh).map(mesh=>{
    const matrices=Array.from({length:mesh.count},(_,i)=>{
      const m=new T.Matrix4();mesh.getMatrixAt(i,m);return m;
    });
    return batch(mesh,matrices);
  });
  let active=[], dirty=true;
  const frustum=new T.Frustum(), vp=new T.Matrix4(), last=new T.Matrix4();
  function configure(desert,mirror){
    active=(desert?dry:classic).filter(p=>p.mesh.visible);
    for(const p of active)p.prepare(game.SUN_OFFSET,mirror);
    dirty=true;
  }
  function update(cam=game.camera){
    cam.updateMatrixWorld(true);
    vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    if(!dirty&&vp.equals(last))return;
    dirty=false;last.copy(vp);
    frustum.setFromProjectionMatrix(vp);
    for(const p of active)p.select(frustum);
  }
  return {configure,update};
}
