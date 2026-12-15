"""Run the Next 2 test build with the original harness and the real Wasteland renderer."""
import argparse, base64, io, os, runpy, subprocess, sys
from pathlib import Path
from PIL import Image, ImageStat

here = Path(__file__).resolve().parent
base = here.parents[1] / 'car-proto-next'
sys.path.insert(0,str(base/'dev'))
from harness import game as h
from harness.game import ev, freeze, step

parser=argparse.ArgumentParser()
parser.add_argument('--out',type=Path,default=Path('/tmp/chubz-next2-test'))
parser.add_argument('--suite',action='store_true')
parser.add_argument('--visibility',action='store_true')
args=parser.parse_args()
out=args.out.resolve()
subprocess.run(['node',str(here/'build.mjs'),'--test',str(out)],check=True)
if not (out/'assets').exists():
    (out/'assets').symlink_to(base/'assets',target_is_directory=True)
# Use the separate output directory instead of rebuilding Next 1 on entry.
h._build.DEFAULT_OUT=str(out)
h._build.build=lambda *_a,**_k:dict(out=str(out),build=161)
h.CHROME=os.environ.get('CHROME',h.CHROME)
h.ARGS[0]='--use-angle=swiftshader'
h.ARGS.append('--disable-dev-shm-usage')
original=h.Game._open
def open_dry(self,name,query='',init=None):
    return original(self,name,query,"window.__hx.classic=false;\n"+(init or ""))
h.Game._open=open_dry

def check_glow(p):
    # Exercise the shipped presets. Do not zero hueKeep or glowMax in the test.
    ev(p,"""d.clearSwarm();d.calm();d.PH.brk=999;d.fireCooldown=1e9;
      d.car.pos.set(-20,0,120);d.camFocus.copy(d.car.pos);d.setView(15);
      d.castUlt('sword',-20,120,1.9,false);
      d.ultFx.find(f=>f.k==='sword').t=.5;""")
    step(p,3,.03)
    for mode in ('classic','rain','desert','classic'):
        raw,x,y,settings=ev(p,"""
          document.querySelector('#videoMenu [data-look='+a+']').click();
          const b=d.composer.passes.find(pass=>pass.highPassUniforms);
          const hp=b.highPassUniforms, canvas=d.renderer.domElement;
          d.renderer.shadowMap.needsUpdate=true;d.updateGraphics();d.composer.render();
          const blade=d.ultFx.find(f=>f.k==='sword').g.blade;
          const pt=blade.localToWorld(new d.THREE.Vector3(0,8,0)).project(d.camera);
          return [canvas.toDataURL().split(',')[1],
            Math.floor((1+pt.x)*canvas.width/2),Math.floor((1-pt.y)*canvas.height/2),
            [b.enabled,b.strength,b.radius,b.threshold,hp.smoothWidth.value,
             hp.glowMax.value,d.gradePass.uniforms.hueKeep.value]];""",mode)
        strength=.27 if mode=='desert' else .36
        assert settings==[True,strength,.55,1.15,.01,0,0],(mode,settings)
        buf=base64.b64decode(raw)
        (out/('sword-'+mode+'.png')).write_bytes(buf)
        im=Image.open(io.BytesIO(buf))
        rgb=ImageStat.Stat(im.crop((x-2,y-2,x+3,y+3))).median[:3]
        print('sword core',mode,rgb,flush=True)
        # 134's core is near white. A warm blade or hue scaling loses blue.
        assert min(rgb)>232 and max(rgb)-min(rgb)<22,(mode,x,y,rgb)

def check_render():
    with h.Game(size=(918,560)) as g:
        p=g.solo('buggy')
        p.on('console',lambda m:g.errs.append(m.text[:550]) if m.type=='error' or 'INVALID_' in m.text else None)
        freeze(p)
        def click(s):
            p.locator('#videoMenu '+s).click()
        def shot(name,raw=None):
            if raw is None:raw=ev(p,"""d.renderer.shadowMap.needsUpdate=true;d.updateGraphics();d.composer.render();
              return d.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]""")
            buf=base64.b64decode(raw)
            im=Image.open(io.BytesIO(buf))
            assert im.convert('L').getextrema()[1]>150,(name,g.errs[:1])
            (out/(name+'.jpg')).write_bytes(buf)
            print('render',name,im.size,flush=True)
            return buf
        assert ev(p,"return document.body.dataset.look==='classic' && d.BUILD===161")
        ev(p,"""d.PH.brk=0;d.clearSwarm();d.fireCooldown=1e9;
          window.pillar=d.obstacles.find(o=>o.pillar&&o.mesh.getObjectByName('Stop 04')&&Math.abs(o.mesh.position.x)<160&&Math.abs(o.mesh.position.z)<160);
          d.car.pos.copy(pillar.mesh.position); d.car.pos.y=0;d.car.pos.x+=5;d.car.pos.z+=6;
          d.car.heading=1.5;d.camFocus.copy(d.car.pos);
          window.baseline=d.obstacles.map(o=>o.mesh.visible).join();""")
        step(p,2,.016)
        p.keyboard.press('v')
        # No animation frame or mouse move between exposures (including the aim ring).
        frames=ev(p,"""return ['desert','classic','rain','classic','desert'].map(mode=>{
          document.querySelector('#videoMenu [data-look='+mode+']').click();
          d.renderer.shadowMap.needsUpdate=true;d.updateGraphics();d.composer.render();
          return d.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
        })""")
        first,classic,wet,restored,back=[shot(n,s) for n,s in zip(('dry','classic','rain','restored','back'),frames)]
        assert wet!=classic!=first
        assert restored==classic,'Classic did not restore the same frame'
        assert back==first,'Wasteland did not restore the same frame'
        click('[data-look=rain]')
        click('[data-mode=Neon]')
        click('[data-fx=wet]')
        assert p.is_disabled('[data-fx=mirror]')
        click('[data-look=desert]')
        assert ev(p,"return baseline===d.obstacles.map(o=>o.mesh.visible).join()")
        click('[data-mode=Sunset]')
        assert shot('sunset')!=first
        click('[data-mode=Twilight]')
        shot('twilight')
        for k in ('ink','cel','trail','dust','paint','props','brush','print'):
            click('[data-fx='+k+']')
            assert p.get_attribute('[data-fx='+k+']','aria-checked')=='false'
        shot('off')
        click('[data-reset]')
        assert ev(p,"return document.body.dataset.look==='classic'")
        click('[data-look=desert]')
        click('[data-lite]')
        assert p.get_attribute('[data-fx=brush]','aria-checked')=='false'
        click('[data-reset]')
        p.keyboard.press('Escape')
        assert ev(p,"return document.body.dataset.look==='classic'")
        p.keyboard.press('b')
        assert ev(p,"return document.body.dataset.look==='desert'")
        assert ev(p,"return localStorage.getItem('carproto.graphics.v1')===null")
        ev(p,"""d.smashPillar(pillar,d.car.vel);""")
        step(p,4,.03)
        assert ev(p,"return !pillar.mesh.visible && d.chunks.length>0")
        shot('smash')
        ev(p,"""d.car.pos.set(-12,0,-12);d.car.heading=1.25;d.camFocus.copy(d.car.pos);
          for(let i=0;i<14;i++)d.spawnCritter('stilt',i%5*2-6, -8+Math.floor(i/5)*2);""")
        p.keyboard.down('w')
        for _ in range(24):
            step(p,1,.03)
            ev(p,'d.updateGraphics()')
        p.keyboard.up('w')
        assert ev(p,"""return d.car.speed>0&&['Rally tracks','Rally dust'].every(n=>d.scene.getObjectByName(n).geometry.instanceCount>0)""")
        shot('combat')
        p.keyboard.press('Space')
        step(p,5,.03)
        assert ev(p,"return d.car.airborne")
        shot('jump')
        step(p,45,.03)
        for k in ['spider','unicorn','halo','buggy']:
            ev(p,'d.setRide(a)',k)
            step(p,2,.016)
            shot(k)
        check_glow(p)
        ev(p,"document.querySelector('#videoMenu [data-look=desert]').click()")
        p.set_viewport_size(dict(width=390,height=844))
        p.wait_for_timeout(300)
        shot('mobile')
        p.keyboard.press('v')
        click('[data-look=rain]')
        shot('mobile-rain')
        click('[data-look=desert]')
        shot('mobile-dry')
        assert not g.errs,g.errs[:3]
        print('PASS Next 2 graphics and live gameplay',flush=True)

def check_visibility():
    with h.Game(size=(704,440)) as g:
        p=g.solo('buggy')
        freeze(p)
        ev(p,"""d.clearSwarm();d.fireCooldown=1e9;d.calm();
           window.auditFrame=()=>{
             const r=d.renderer;
             let mirrors=0;
             d.scene.onBeforeRender=(renderer,scene,cam)=>{ if(cam.position.y<0)mirrors++; };
             function draw(all){
               window.__hx.showAll=all;
               // Reset the mirror capture timer for each render of a wet frame.
               if(document.body.dataset.look==='rain')document.querySelector('#videoMenu [data-look=rain]').click();
               mirrors=0;r.info.reset();
               r.shadowMap.needsUpdate=true;
               d.updateGraphics();
               d.composer.render();
               return {tris:r.info.render.triangles,mirrors,image:r.domElement.toDataURL()};
             }
             function stable(all){
               // The wet mirror samples the previous frame's shadow map.
               if(document.body.dataset.look==='rain')draw(all);
               return draw(all);
             }
             const compact=stable(false),reference=stable(true),again=stable(false);
             return [compact.tris,reference.tris,compact.image===reference.image,
                     compact.image===again.image,compact.tris===again.tris,again.tris,compact.mirrors,reference.mirrors,again.mirrors];
           };""")
        for mode,light,x,z,zoom in [
            ('desert','Noon',-12,-12,18),('desert','Sunset',-7.5,-8,18),
            ('desert','Sunset',-256,244,14),('desert','Twilight',8,-258,24),
            ('desert','Noon',269,0,21),('classic',None,248,235,23),
            ('rain','Storm',248,171,21)]:
            ev(p,"""const [mode,light,x,z,v]=a;
                document.querySelector('#videoMenu [data-look='+mode+']').click();
                if(light)document.querySelector('[data-mode='+light+']').click();
                d.car.pos.set(x,0,z);d.camFocus.copy(d.car.pos);d.setView(v);d.calm();""",
                [mode,light,x,z,zoom])
            step(p,1,.016)
            stats=ev(p,'return auditFrame()')
            print(mode,light,x,z,stats,flush=True)
            assert stats[0]<stats[1] and all(stats[2:5]),stats
            assert stats[6:]==[int(mode=='rain')]*3,stats
        assert not g.errs,g.errs[:3]
        print('PASS scenery visibility')
if args.visibility:check_visibility()
elif args.suite:
    for name in ['world','solo_smoke','errors','jump_powers','net_bridge']:
        try:runpy.run_path(str(base/'dev/tests'/('test_'+name+'.py')),run_name='__main__')
        except SystemExit as result:
            if result.code:raise
else:check_render()
