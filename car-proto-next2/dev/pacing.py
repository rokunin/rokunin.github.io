"""Objective and economy regressions on the same test build used by drive.py.
    CHROME=... python3 dev/pacing.py /tmp/check161 [--coop]
"""
from drive import harness, manual, h, ev
from pathlib import Path
import sys

out = Path(sys.argv[1]).resolve()
harness(out)

solo = r"""
const check=(x,why)=>{ if(!x)throw Error(why) };
const step=n=>{for(let i=0;i<n;i++)__step()};
const count=pred=>d.swarm.filter(m=>!m.dead&&pred(m)).length;
const rig=m=>m.rig, wb=m=>m.wb;
__hx.fixed=1/30;
check(d.BUILD===161,'build');
check(d.ROOM_X1===270 && d.BOSS_POS.x===302,'arena and lair');
check(d.altars.every(A=>Math.abs(Math.hypot(A.x,A.z)-168)<.001),'altar layout');
const floor=d.ground.geometry;
check(floor.parameters.width/2>=d.BOSS_POS.x+32+64,'ground extends past the lair');
check(Math.abs(floor.attributes.uv.getX(1)-floor.attributes.uv.getX(0))===floor.parameters.width/16,'tile size');
step(2);
const first=d.firstGun();
check(d.pedestals.length===1 && first===(d.ride==='halo'?'nova':'spread'),'first pedestal');
d.PH.brk=0;
d.gainWeapon('w_'+first);
d.deathToll();
check(d.weapons[first]===1,'first gun survives');
step(9);
check(d.PH.i===1 && d.chubs.length && d.pedestals.length===2,'first gun unlocks cargo');
check(!d.PH.gate && count(wb)===4 && count(m=>m.wbLoot)===d.kit().length-1,'skill carriers');
const sizes=[];
for(let i=0;i<10;i++){
  d.clearSwarm();d.spawnWave();sizes.push(d.waves.size);
}
check(sizes.every(n=>n>=13&&n<=16),'unexpected haul wave '+sizes);
d.PH.brk=0;step(275);
check(!count(rig),'no rig after one gun');
d.gainWeapon('w_'+d.pedestals[1].k);
const deposit=(i,n)=>{
  const a=d.altars[i],g=d.gems;
  a.n=n;d.altarApply(a);d.altarApply(a);
  check(d.gems-g===(n===5?30:0),'one reward per completed altar');
};
deposit(0,4);step(2);check(d.PH.i===1,'partial altar');
deposit(0,5);step(5);
check(d.PH.i===2 && d.pedestals.length===3,'third gun');
d.gainWeapon('w_'+d.pedestals[2].k);
for(const k of d.kit())d.abilities[k]=true;
d.weapons[first]=3;d.deathToll();
check(d.weapons[first]===1,'one paid level lost');
d.deathToll();check(d.W_GEAR.every(k=>d.weapons[k]===1)&&d.kit().every(k=>d.abilities[k]),'kit protected');
d.clearSwarm();d.spawnWave();const middle=d.waves.size;
check(d.altars.length===5 && d.rocks.every(r=>d.altars.every(a=>Math.hypot(a.x-r.mesh.position.x,a.z-r.mesh.position.z)>=93)),'nest clearance');
const total=4+Math.floor(d.rocks.length/2);
check(count(rig)===total && count(m=>m.rig?.post>0)===4,'one raid');
const guards=d.swarm.filter(m=>m.rig?.post>0);
check(guards.every(m=>m.rig.post!==1 && Math.abs(m.pos.distanceTo(d.altars[m.rig.post-1].g.position)-16)<.1),'guard posts');
deposit(1,5);deposit(2,5);step(2);
check(d.PH.i===2,'three no longer enough');
deposit(3,5);d.clearSwarm();d.spawnWave();const end=d.waves.size;
check(middle>=20 && middle<=23 && end>=29 && end<=32,'escalation '+middle+' '+end);
deposit(4,5);d.PH.brk=0;step(1);
check(d.PH.i===3 && count(rig)===total,'persistent posts do not block Hell');
d.clearSwarm();d.PH.brk=0;
for(let i=0;i<3;i++){
  d.spawnWave();const enemies=d.swarm.filter(m=>m.hell&&!m.dead);
  check(enemies.length===4,'hell wave '+i);
  for(const e of enemies)d.killCritter(e);
  if(i<2)d.clearSwarm();
}
step(2);
check(d.PH.i===4&&d.gateOpen,'gate opens without a survey');
d.car.pos.set(d.ROOM_X1+27,0,0);d.car.vel.set(0,0,0);d.car.speed=0;
step(100);check(d.boss.state==='fight','lair');
d.bossDamage(500);step(155);
check(d.boss.ph===2 && d.boss.state==='fight','field');
d.bossDamage(1000);step(4);
check(d.boss.state==='dead'&&d.angel.on&&d.PH.wv===0,'finale');
// The finale has a fixed introduction and a staggered rescue animation.
for(let i=0;i<360 && !d.angel.shown;i++) {
  __hx.fixed=0.1;
  __step();
}
check(d.angel.shown && document.querySelector('#results #again'),'results screen');
for(const [kind,coins,gems] of [['wb',30,5],['rig',30,15],['mini',20,3],['tough',3,0]]) {
  for(const item of d.loot.slice())d.lootRemove(item);
  d.lootFrom(kind,0,0);
  check(d.loot.length===coins+gems && d.loot.filter(item=>item.gem).length===gems,'loot '+kind);
}
return [d.ride,first,sizes,middle,end,d.boss.state,d.angel.shown];
"""

with h.Game(out=str(out), fast=True, seed=7,day='2026-12-14') as g:
    if '--coop' in sys.argv:
        g.ctx.set_default_timeout(120000)
        host,guest=g.lobby('buggy','halo')
        ev(guest,"d.gainWeapon('w_'+d.firstGun())")
        for p in (host,guest):
            h.wait(p,"d.PH.i===1 && d.chubs.length>0",30)
            ev(p,"d.gems=0")
        assert ev(host,"return !d.weapons[d.firstGun()]")
        ev(host,"const altar=d.altars[0]; altar.n=5;d.altarApply(altar); for(let i=0;i<2;i++)d.netEv({t:'altar',k:0,n:5});")
        for p in (host,guest):
            h.wait(p,"d.PH.i===2 && d.altarsDone===1 && d.gems>=30",30)
            assert ev(p,"return d.gems===30 && d.altars[0].done && !d.gateOpen")
        print('PASS guest starts rescue, both receive a single reward')
    else:
        for ride in (sys.argv[2:] or h.RIDES):
            p=g._open(ride,init=manual)
            ev(p, "document.querySelector('#rides button[data-ride='+a+']').click()",ride)
            h.wait(p,"d.car.alive && d.ride === %r" % ride)
            h.godmode(p)
            print('Checking',ride,flush=True)
            print('PASS',ev(p,solo),flush=True)
            p.close()
    assert not g.errs, g.errs[:2]
