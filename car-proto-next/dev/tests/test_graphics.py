"""Live Lab 03. Render the same frozen scene in each pipeline, then drive, resize and smash a lamp."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from harness.game import Checks, Game, ev, freeze, step

t = Checks('graphics')
with Game(size=(800, 500)) as g:
    p = g.solo('buggy', init="""window.__hx.classic = false;
        localStorage.setItem('carproto.graphics.v1', '{"enabled":false}')""")
    p.on('console', lambda m: g.errs.append(m.text[:600]) if m.type == 'error' else None)
    freeze(p)
    p.keyboard.press('v')
    t.ok('V opens the graphics controls', p.is_visible('#videoMenu'))
    ev(p, """
      window.pillar = d.obstacles.find(o => o.pillar && o.mesh.visible);
      d.car.pos.copy(pillar.mesh.position); d.car.pos.y=0; d.car.pos.z+=7;
      d.camFocus.copy(d.car.pos);
      window.captures = 0;
      d.scene.onBeforeRender = (r,s,c) => { if (c.position.y < 0) captures++; };
      window.frameImage = () => {
        d.renderer.shadowMap.needsUpdate = true;
        d.updateGraphics();
        d.composer.render();
        return d.renderer.domElement.toDataURL();
      };
    """)
    step(p)
    result = ev(p, """
      const classic=frameImage(), ground=d.ground.material;
      document.querySelector('[data-on="1"]').click();
      const effect=frameImage(), pass=d.composer.passes[1];
      const lit=pass.uniforms.uCount.value > 0;
      document.querySelector('[data-on="0"]').click();
      return [effect !== classic, lit, captures, d.ground.material===ground,
              !pass.enabled, frameImage()===classic];
    """)
    t.eq('picture changes, a lamp lights, one mirror capture, Classic restores material, pass and pixels',
         result, [True, True, 1, True, True, True])
    p.keyboard.press('b')
    p.click('[data-mode=Neon]')
    p.click('[data-fx=wet]')
    t.ok('dry concrete disables live reflections', p.is_disabled('[data-fx=mirror]'))
    t.eq('dry skips the mirror render', ev(p, 'frameImage(); return captures;'), 1)
    p.click('[data-fx=wet]')
    t.eq('wet restores the reflection choice', p.get_attribute('[data-fx=mirror]', 'aria-checked'), 'true')
    p.keyboard.press('Escape')
    p.set_viewport_size(dict(width=670, height=410))
    p.keyboard.down('w')
    step(p, 8, .03)
    p.keyboard.up('w')
    t.ok('the car still drives', ev(p, 'return Math.abs(d.car.speed)>0'))
    t.eq('new mirror and correctly sized depth after resize', ev(p, """
      frameImage();
      const depth=d.composer.passes[1].uniforms.tDepth.value;
      return [captures,depth.image.width,depth.image.height];
    """), [2,670,410])
    t.eq('destroying a pillar removes its light', ev(p, """
      const u=d.composer.passes[1].uniforms;
      const live=()=>u.uLight.value.slice(0,u.uCount.value).some(v=>Math.abs(v.x-pillar.mesh.position.x)<.001);
      const before=live();
      d.smashPillar(pillar, d.car.vel);
      d.updateGraphics();
      return [before,live()];
    """), [True,False])
    p.keyboard.press('v')
    p.click('[data-lite]')
    t.eq('low GPU avoids mirror, AO and shafts', ev(p, """
      const v=JSON.parse(localStorage.getItem('carproto.graphics.v1'));
      return [v.enabled,v.mode,v.mirror,v.ao,v.beams];
    """), [True,'Neon',False,False,False])
    p.click('[data-reset]')
    t.eq('reset returns to Storm', p.get_attribute('[data-mode=Storm]', 'aria-pressed'), 'true')
    t.done(g)
