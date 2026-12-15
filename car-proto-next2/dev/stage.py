"""Run the in-game rehearsal on desktop and a portrait phone.
CHROME=... python3 dev/stage.py /tmp/check163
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
          const A=d.altars[2], face=A.g.getObjectByName('Little Angel'), poses=new Set();
          let cargo=0,riders=0,tow=false,jump=false,arc=false,prompt=false;
          const offset=d.ISO_OFFSET.clone(),opened=new Set();
          const die=d.scene.getObjectByName('Rubber stamp'), ink=d.scene.getObjectByName('Seal print');
          let contact=false,blink=false,opening=false;
          const lid=face?.material.userData.lid;
          if(lid?.length!==5 || face.children.some(n=>n.isSprite))throw Error('eye shader');
          if(!face || face.geometry.parameters.width*face.parent.scale.x!==4)throw Error('wrong cube '+[face?.geometry.parameters.width,face?.parent.scale.x]);
          if(d.altars.filter(a=>a.g.getObjectByName('Road God')).length!==4)throw Error('preview scope');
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
            if(i<5*a && ink.visible)throw Error('early print');
            if(ink.visible && !contact){
              const plate=die.getWorldPosition(offset.clone()), mark=ink.getWorldPosition(offset.clone());
              contact=die.visible && !die.rotation.x && !die.rotation.z && plate.distanceTo(mark)<.1;
              if(!contact)throw Error('misaligned stamp');
            }
            if(i>8*a && (!ink.visible || die.visible))throw Error('stamp failed to lift');
            if(lid.some((v,j)=>!(v>=0 && v<=1) || (j>=A.n && v!==0)))throw Error('lid state');
            if(A.n===3 && lid[0]<.1)blink=true;
            if(A.n===4 && lid[3]>0 && lid[3]<1)opening=true;
            if(lid.slice(0,A.n).every(v=>v===1))opened.add(A.n);
            if(i%a===0 && (d.camera.position.distanceTo(d.camFocus.clone().add(offset))>1.5 ||
               !d.ISO_OFFSET.equals(offset) || d.camera.zoom!==1))throw Error('camera left the game rig');
          }
          if(!contact || !blink || !opening || opened.size!==3 || lid.some(v=>v!==1))
            throw Error('missed event '+[contact,blink,opening,...opened,...lid]);
          return [cargo,d.swarm.find(o=>o.rig)?.rig.cargo,riders,tow,jump,arc,prompt,
                  [...poses].sort(),A.n,A.done,d.altarsDone,d.cart.riders.length,d.elapsed<30];
        """,fps)
        assert result==[6,4,2,True,True,True,True,[0,1,2,3],5,True,1,0,True],result
        assert ev(p,"""
          d.angelStart();
          return d.angel.eyes.length===34 && d.angel.wings.length===2 &&
            d.angel.g.children.some(n=>n.geometry?.parameters.width===8 && n.material.color.getHex()===0x3f8cff);
        """)
        assert not g.errs,g.errs
        print('PASS',size,fps,'fps, stage raid, jump, two rescues, four expressions, follow camera, seal alignment, eyes and finale')
