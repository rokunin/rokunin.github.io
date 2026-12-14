// Step the production frame loop. Only the starting positions and altar deposit are staged.
const check = (v, msg) => { if (!v) throw Error(msg); };
const step = n => { for (let i=0; i<n; i++) __step(); };
const rigs = () => d.swarm.filter(m => !m.dead && m.rig);
const inFrame = position => {
  d.camera.updateMatrixWorld();
  const p = position.clone().project(d.camera);
  return Math.max(Math.abs(p.x), Math.abs(p.y)) < .93;
};
__hx.fixed = 1/30;
step(2);
d.PH.brk = 0;
d.gainWeapon('w_'+d.firstGun());
step(16);
check(d.chubs.length && !rigs().length && !d.bombs.length,'quiet before altar one');
check(Math.abs(d.chubs[0].sprite.scale.y-1.534)<.001,'chubzik size');
const first = d.altars[3];
first.n = 5;
d.altarApply(first);
step(3);
const guards = rigs().filter(m=>m.rig.post>0);
const thieves = rigs().filter(m=>m.rig.post<0);
check(guards.length===4 && guards.every(m=>m.rig.post!==4),'guard posts');
check(thieves.length===9 && new Set(thieves.map(m=>m.rig.post)).size===9,'one per pair');
check(thieves.every(m=>m.rig.g.position.y>15),'dropped from above');
check(!d.bombs.length,'let reward text clear');
step(44);
check(d.bombs.length===1 && d.bombs[0].first,'one first bomb');
const B=d.bombs[0];
d.setView(13);
let seen=false;
while (B.drop && !B.drop.set) {
  d.car.pos.x+=.56; d.car.pos.z-=.36;
  step(1);
  if (B.drop && inFrame(B.g.position) && inFrame(B.drop.hand.position)) seen=true;
}
check(seen && inFrame(B.g.position),'first pickup visible after moving with zoom');
step(50);
const thief = thieves.find(m=>m.rig.cargo===6);
check(thief && guards.every(m=>!m.rig.cargo),'only thieves steal');
const stolen = d.chubs.filter(c=>c.captor===thief.id);
check(stolen.length===6 && stolen.every(c=>c.state==='captive' && !c.shadow.visible),'real prisoners');
const held = () => stolen.filter(c=>c.captor).length;
const other = thieves.find(m=>m!==thief && m.rig.cargo);
const left = d.chubs.filter(c=>c.captor===other.id);
d.killCritter(other);
check(!left.some(c=>c.captor),'instant kill frees the remainder');
d.clearSwarm();
check(held()===6 && rigs().length===12,'posts survive player death');
const released=[];
for(let i=1;i<=3;i++) {
  const b=d.bombs.find(q=>!q.leap&&!q.fly);
  check(b && !b.drop,'available bomb '+i);
  b.x=d.car.pos.x; b.z=d.car.pos.z; step(1);
  check(d.myTow===b.id,"cart pickup "+i+" got "+d.myTow+" expected "+b.id);
  d.cart.pos.copy(thief.pos); d.cart.pos.z-=12;
  d.car.heading=0; d.car.vel.set(0,0,0);
  d.throwBomb();
  check(b.fly,'actual throw');
  for(let j=0;j<65 && !b.gone;j++)step(1);
  check(b.gone && thief.rig.hits===i,'hit '+i);
  check(held()===6-i*2 && thief.rig.cargo===held(),'two passengers per hit');
  released.push(6-held());
  if (i===1) {
    d.clearSwarm();
    check(held()===4 && thief.rig.hits===1,'persistent damage');
    const next=d.bombs.find(q=>q.drop);
    check(next && !next.first,'refill');
    step(23);
    check(inFrame(next.drop.hand.position) && inFrame(next.g.position),'refill through frame');
    step(30);
    check(!inFrame(next.g.position),'refill allowed to leave frame');
  }
  step(95);
}
check(thief.dead && rigs().length===11,'no replacement');
check(!stolen.some(c=>c.captor),'nobody trapped');
return {ride:d.ride,guards:guards.length,thieves:thieves.length,released,seen};
