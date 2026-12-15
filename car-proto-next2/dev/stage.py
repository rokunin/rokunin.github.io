"""Run the in-game rehearsal on desktop and a portrait phone.
CHROME=... python3 dev/stage.py /tmp/check161
"""
from pathlib import Path
import sys
from drive import harness, manual, h, ev

out=Path(sys.argv[1]).resolve()
harness(out)
for size,fps,seed in [((1280,720),60,7),((390,844),30,19)]:
    with h.Game(out=str(out), fast=True,size=size,seed=seed,day='2026-12-15') as g:
        p=g._open('stage',query='?scene=altar',init=manual)
        ev(p,"__hx.fixed=1/a;",fps)
        assert ev(p,"return !d.NET.room && !document.querySelector('#start') && d.altars.length===5")
        p.keyboard.press('Space')
        assert ev(p,"const t=d.elapsed;__step();return d.elapsed===t;")
        p.keyboard.press('Space')
        result=ev(p,"""
          const A=d.altars[2], face=A.g.getObjectByName('Road God'), poses=new Set();
          let cargo=0,riders=0,tow=false,jump=false,arc=false,prompt=false;
          const offset=d.ISO_OFFSET.clone();
          for(let i=0;i<31*a;i++){
            __step();
            const r=d.swarm.find(o=>o.rig)?.rig;
            cargo=Math.max(cargo,r?.cargo||0);
            tow ||= !!d.myTow;
            jump ||= d.car.airborne && d.bombs.some(b=>b.fly);
            arc ||= !!A.pending;
            prompt ||= document.querySelector('#unload').style.display==='block';
            riders=Math.max(riders,d.cart.riders.length);
            poses.add(face.userData.pose);
            if(i%a===0 && (d.camera.position.distanceTo(d.camFocus.clone().add(offset))>1.5 ||
               !d.ISO_OFFSET.equals(offset) || d.camera.zoom!==1))throw Error('camera left the game rig');
          }
          return [cargo,d.swarm.find(o=>o.rig)?.rig.cargo,riders,tow,jump,arc,prompt,
                  [...poses].sort(),A.n,A.done,d.altarsDone,d.cart.riders.length,d.elapsed<30];
        """,fps)
        assert result==[6,4,2,True,True,True,True,[0,1,2,3],5,True,1,0,True],result
        assert not g.errs,g.errs
        print('PASS',size,fps,'fps, stage raid, jump, two rescues, four expressions, follow camera')
