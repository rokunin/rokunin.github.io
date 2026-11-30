"""Compile the lab's shaders and exercise A/B/scene controls; no visual judgement.
Run after build.py: python dev/lab/smoke.py [--url https://.../lab/]
Set CHROME to an existing Chromium executable if Playwright's browser is elsewhere.
"""
import argparse, functools, http.server, json, os, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--url')
    ap.add_argument('--scene', type=int, default=9)
    args = ap.parse_args()
    server = None
    if not args.url:
        class Quiet(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *_): pass
        server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
    url = args.url or f'http://127.0.0.1:{server.server_port}/lab/'
    try:
        with sync_playwright() as pw:
            print('Launching Chromium', flush=True)
            options = {'headless': True, 'args': ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server']}
            if os.getenv('CHROME'): options['executable_path'] = os.environ['CHROME']
            browser = pw.chromium.launch(**options)
            print('Opening lab', flush=True)
            page = browser.new_page(viewport={'width': 800, 'height': 500})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('websocket', lambda ws: errors.append('Lab opened a network room: ' + ws.url))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and '404' not in m.text else None)
            page.goto(url + f'#s={args.scene}&settings=%7B%22animate%22%3Afalse%7D', wait_until='commit')
            page.wait_for_function('window.__lab?.ready || window.__labError', timeout=120000)
            print('Checking shaders and controls', flush=True)
            assert page.evaluate('window.__labError || null') is None, page.evaluate('window.__labError')
            assert page.locator('#lab').count() == 1
            assert page.evaluate('window.__lab.version') == 2
            assert page.evaluate('window.__lab.look.lamps.every(x => x.light.shadow.map !== null)')
            page.get_by_role('button', name='Базовый', exact=True).click()
            assert page.evaluate('!__lab.pass.enabled && __lab.look.lamps.every(x=>x.light.intensity===0)')
            page.get_by_role('button', name='Новый', exact=True).click()
            assert page.evaluate('__lab.pass.enabled && __lab.look.lamps.every(x=>x.light.intensity>0)')
            page.evaluate('__lab.set({shadows:false,aoOnly:true,mist:false})')
            assert page.evaluate('__lab.U.uAO.value.z === 1 && __lab.U.uMist.value.x === 0')
            page.evaluate('__lab.set({shadows:true,aoOnly:false,mist:true,wetness:0.4,relief:1.6})')
            assert page.evaluate('__lab.look.materialUniforms.uLabWet.value === 0.4')
            assert page.evaluate('__lab.look.materials.length > 0 && __lab.look.particles.geometry.instanceCount > 0')
            page.evaluate('__lab.set({surfaces:false,particleLight:false})')
            assert page.evaluate('__lab.look.materialUniforms.uLabSurface.value === 0 && __lab.look.particles.material.uniforms.uParticleLit.value === 0')
            page.evaluate('__lab.set({surfaces:true,particleLight:true})')
            before = page.evaluate('__lab.time')
            page.get_by_role('button', name='Движение воздуха', exact=True).click()
            page.wait_for_function(f'__lab.time > {before}', timeout=15000)
            page.get_by_role('button', name='Пауза воздуха', exact=True).click()
            info = page.evaluate('''() => ({ready:__lab.ready, scene:document.querySelector('#labst').textContent,
                materials:__lab.look.materials.length, particles:__lab.look.particles.geometry.instanceCount,
                programs:__dbg.renderer.info.programs.length,
                shaderErrors:__dbg.renderer.info.programs.filter(p=>p.diagnostics && !p.diagnostics.runnable).length,
                linked:__dbg.renderer.info.programs.every(p=>__dbg.renderer.getContext().getProgramParameter(p.program, __dbg.renderer.getContext().LINK_STATUS))})''')
            assert info['linked'] and info['shaderErrors'] == 0, info
            assert not errors, '\n'.join(errors)
            print(json.dumps(info, ensure_ascii=False))
            browser.close()
    finally:
        if server: server.shutdown(); server.server_close()

if __name__ == '__main__': main()
