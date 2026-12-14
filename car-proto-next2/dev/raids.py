"""Next 2 encounters and first delivery, with an optional four-tab local lobby.
CHROME=... python3 dev/raids.py /tmp/check159 [--coop]
"""
from pathlib import Path
import sys
from drive import harness, manual, h, ev

out = Path(sys.argv[1]).resolve()
harness(out)

coop = '--coop' in sys.argv
with h.Game(out=str(out), fast=True, seed=7, day='2026-12-15') as g:
    g.ctx.set_default_timeout(120000)
    if coop:
        pages = [g.host('buggy')]
        host = pages[0]
        ev(host, "d.PH.brk=9999")
        for ride in ('halo','spider','unicorn'):
            pages.append(g.join(ride,name=ride))
            print('Joined',ride,flush=True)
        for i,p in enumerate(pages):
            h.wait(p,"d.NET.remotes.size===3",45)
            ev(p, """d.car.pos.set(a[0],0,a[1]); d.car.vel.set(0,0,0);d.car.speed=0;
                d.camFocus.copy(d.car.pos); d.cartReset();""", [(75,0),(-75,0),(0,75),(0,-75)][i])
        ev(host, "d.PH.brk=0; d.gainWeapon('w_'+d.firstGun());")
        for p in pages:
            h.wait(p,"d.PH.i===1 && d.chubs.length>0",40)
        ev(host, """const altar=d.altars[3];altar.n=5;d.altarApply(altar);
                    d.netEv({t:'altar',k:3,n:5});""")
        results = []
        for p in pages:
            h.wait(p,"d.bombs.length===4 && d.bombs.every(b=>!b.drop) && d.chubs.some(c=>c.captor)",60)
            result=ev(p,"""const me=String(d.NET.me), own=d.bombs.filter(b=>b.owner===me&&b.first);
              const posts=d.swarm.filter(m=>m.rig&&!m.dead).map(m=>m.rig.post).sort((a,b)=>a-b);
              const b=own[0]; d.camera.updateMatrixWorld();
              const pos=b.g.position.clone().project(d.camera);
              return {me,n:own.length,ndc:[pos.x,pos.y],posts,held:d.chubs.filter(c=>c.captor).length,
                drops:d.bombs.map(b=>[b.id,b.owner,b.x,b.z]).sort((a,b)=>a[0]-b[0])};""")
            print('Camera',result,flush=True)
            assert result['n']==1 and max(map(abs,result['ndc']))<.95
            assert len(result['posts'])==13 and result['posts'][-4:]==[1,2,3,5]
            results.append(result)
        for r in results[1:]:
            assert r['posts']==results[0]['posts'] and r['held']==results[0]['held']
            for mine,other in zip(r['drops'],results[0]['drops']):
                assert mine[:2]==other[:2] and max(abs(mine[k]-other[k]) for k in (2,3))<.2
        print('PASS four views, four common pickups, same cargo and posts')
        guest = pages[1]
        bomb = ev(guest, """const b=d.bombs.find(b=>b.owner===String(d.NET.me));
          d.car.pos.set(b.x,0,b.z);d.car.vel.set(0,0,0);d.car.speed=0;d.cartReset();return b.id;""")
        h.wait(guest, f"d.myTow==={bomb}", 25)
        h.wait(host, f"d.bombs.some(b=>b.id==={bomb} && b.n)", 25)
        target = ev(guest, """const m=d.swarm.find(o=>o.rig?.cargo===6);
          d.cart.pos.copy(m.pos);d.cart.pos.z-=12;
          d.car.heading=0;d.car.vel.set(0,0,0);d.throwBomb();return m.id;""")
        for p in pages:
            h.wait(p, f"d.swarm.some(m=>m.id==={target} && m.rig?.hits===1 && m.rig.cargo===4) && d.chubs.filter(c=>c.captor==={target}).length===4", 40)
        print('PASS guest throw, same damage and four remaining prisoners on all peers')
    else:
        p=g._open('spider',init=manual)
        ev(p,"document.querySelector('#rides button[data-ride=spider]').click()")
        h.godmode(p)
        print(ev(p, Path(__file__).with_name('raids.js').read_text()),flush=True)
    assert not g.errs, g.errs[:2]
