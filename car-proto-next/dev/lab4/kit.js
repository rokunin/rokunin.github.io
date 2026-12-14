import { THREE as T } from '../../src/three.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { T };
export const tau = 2*Math.PI;
export const clamp = (x, a=0, b=1) => Math.min(b,Math.max(a,x));
export function rng(seed) {
  let n = seed >>> 0;
  return (a=0,b=1) => {
    n = (Math.imul(n,1664525) + 1013904223) >>> 0;
    return a+(b-a)*n/4294967296;
  };
}
export const track = x => 2.8*Math.sin(.165*x) + .76*Math.sin(.34*x);
export const slope = x => .462*Math.cos(.165*x) + .2584*Math.cos(.34*x);
export const ramp = x => x >= 6 && x < 11 ? 1.55*((x-6)/5)**1.55 : 0;
export function height(x,z) {
  const edge = Math.abs(z-track(x));
  const k = clamp((edge-4.1)*.18);
  return k*k*(3-2*k)*(.46+.49*Math.sin(.48*x+.36*z)+.27*Math.cos(1.13*z-.5*x)+.12*Math.sin(x*1.26+z*2));
}
export function attach(p,o,x=0,y=0,z=0) {
  o.position.set(x,y,z);p.add(o);return o;
}
export function group(p,x,y,z) { return attach(p,new T.Group(),x,y,z); }
const solids = new Map(), cube = new T.BoxGeometry(), stone = new T.DodecahedronGeometry(1,0);
export function color(c) {
  if(c.isMaterial) return c;
  if(!solids.has(c)) solids.set(c,new T.MeshStandardMaterial({color:c, roughness:.88, flatShading:true}));
  return solids.get(c);
}
export function mesh(p,geo,c,x=0,y=0,z=0) {
  const m=attach(p,new T.Mesh(geo,color(c)),x,y,z);
  m.castShadow=true;m.receiveShadow=true;
  return m;
}
export function box(p,c,w,h,d,x=0,y=0,z=0) {
  const m=mesh(p,cube,c,x,y,z);m.scale.set(w,h,d);return m;
}
export function rock(p,c,x,y,z,w,h,d) {
  const m=mesh(p,stone,c,x,y,z);m.scale.set(w,h,d);return m;
}
export function cyl(p,c,r,h,x,y,z,n=10,r2=r) {
  return mesh(p,new T.CylinderGeometry(r,r2,h,n),c,x,y,z);
}
export function beam(p,c,a,b,r,r2=r) {
  const start = new T.Vector3(...a), end = new T.Vector3(...b), dir=end.clone().sub(start);
  const mid=start.lerp(end,.5), m=cyl(p,c,r2,dir.length(),mid.x,mid.y,mid.z,6,r);
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return m;
}
// Bake the rigid scenery once. Split by material and section of road, so
// distant portions are culled for both the camera and its shadow map.
export function batch(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), buckets=new Map();
  root.traverse(o=>{
    if(!o.isMesh)return;
    const m=inv.clone().multiply(o.matrixWorld);
    const id=o.material.uuid+':'+Math.floor(m.elements[12]/22);
    if(!buckets.has(id))buckets.set(id,{mat:o.material,geos:[]});
    const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    for(const k of Object.keys(geo.attributes)) if(!['position','normal','uv'].includes(k)) geo.deleteAttribute(k);
    if(!geo.attributes.uv)geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*geo.attributes.position.count),2));
    buckets.get(id).geos.push(geo.applyMatrix4(m));
  });
  root.clear();
  for(const {mat,geos} of buckets.values()){
    const merged = mergeGeometries(geos,false);
    mesh(root,merged,mat);
    for(const geo of geos)geo.dispose();
  }
}
