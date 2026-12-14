"""Verify the shipped stand. Optional contact sheets and chronological frame dumps for visual review."""
from pathlib import Path
import argparse, base64, hashlib, io, os
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops

root=Path(__file__).resolve().parents[2]
ap=argparse.ArgumentParser()
ap.add_argument('--url',default=(root/'lab4/index.html').as_uri())
ap.add_argument('--out',type=Path)
ap.add_argument('--film',action='store_true')
args=ap.parse_args()
out=args.out
if out: out.mkdir(parents=True,exist_ok=True)
if args.film and not out: ap.error('--film needs --out')
errs=[]
with sync_playwright() as pw:
    chrome=os.environ.get('CHROME')
    launch={'args':['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']}
    if chrome:launch['executable_path']=chrome
    b=pw.chromium.launch(**launch)
    p=b.new_page(viewport=dict(width=1180,height=724))
    p.set_default_timeout(120000)
    p.on('console',lambda m:errs.append(m.text[:550]) if m.type=='error' or 'INVALID_' in m.text else None)
    p.on('pageerror',lambda m:errs.append(str(m)[:550]))
    # Headless browsers may deny clipboard access. Capture the manual copy prompt.
    p.add_init_script("window.prompt=(label,url)=>{window.shareFallback=url;return null;}")
    p.goto(args.url,wait_until='commit')
    p.wait_for_function('window.__lab?.ready || window.__labError')
    assert p.evaluate('window.__lab?.version===4'),errs
    def snap(name):
        if out:p.screenshot(path=out/(name+'.jpg'),quality=92)
    def frame(**kw):
        raw=p.evaluate("""v=>{__lab.set(v);return document.querySelector('#viewport').toDataURL('image/jpeg',.946).split(',')[1]}""",kw)
        return Image.open(io.BytesIO(base64.b64decode(raw))).convert('RGB')
    def key(k):p.keyboard.press(k)
    def check(code):
        assert p.evaluate('()=>{const s=__lab.state;return '+code+'}'),code
    snap('desktop')
    print('Boot OK',flush=True)
    check("s.look==='ink' && s.time===4")
    p.click('[data-look=split]')
    p.wait_for_timeout(500)
    p.mouse.move(590,346);p.mouse.down();p.mouse.move(355,340);p.mouse.up()
    check("s.look==='split' && Math.abs(s.cut-.3)<.03")
    snap('split')
    key('b')
    check("s.look==='base'")
    key('b')
    key('2')
    check("s.look==='ink' && s.time===5.83")
    key('3')
    check('s.time===7.77')
    key('1')
    key('v')
    p.click('[data-sun="1"]')
    p.click('[data-view="18"]')
    check('s.sunset && s.view===18')
    snap('controls')
    for k in ['toon','ink','print','plants','props','dust','suspension']:
        p.click('[data-fx='+k+']')
        check('!s.'+k)
    p.click('#reset')
    key('Escape')
    check('s.toon&&s.suspension&&s.view===7.7&&!s.sunset')
    key('h')
    assert p.is_hidden('#timeline')
    p.mouse.click(180,229)
    assert p.is_visible('#timeline')
    p.click('#rate')
    p.click('#play')
    p.wait_for_function('__lab.state.time>4.075')
    key('Space')
    check('!__lab.running() && s.time>4')
    print('Controls OK',flush=True)
    p.set_viewport_size(dict(width=920,height=576))
    p.wait_for_function("document.getElementById('viewport').width===Math.floor(920*1.34)")
    images=[]
    for name,t,v in [('turn',4,7.7),('leap',5.83,7.7),('smash',7.77,7.7),('scale',4,18)]:
        a=frame(look='base',view=v,time=t)
        c=frame(look='ink')
        assert ImageChops.difference(a,c).convert('L').getbbox(),(name,errs)
        assert all(im.convert('L').getextrema()[1]>150 for im in (a,c)),(name,errs)
        if name=='leap':
            frame(time=6.47)
            replay=frame(time=t)
            assert replay.tobytes()==c.tobytes(),'Jump must be identical after scrubbing'
        for img in [a,c]:
            img.thumbnail((500,313));images.append(img)
        print(name,hashlib.sha256(c.tobytes()).hexdigest()[:10],flush=True)
    if out:
        sheet=Image.new('RGB',(1000,4*313))
        for i,im in enumerate(images):sheet.paste(im,((i%2)*500,(i//2)*313))
        sheet.save(out/'compare.jpg',quality=92)
    frame(time=5.83,view=5.6,sunset=True,look='split',cut=.339)
    p.click('#link')
    p.wait_for_function("location.hash.length>50 && (window.shareFallback===location.href || !document.getElementById('message').hidden)")
    share_url=p.url
    p.goto('about:blank')
    p.goto(share_url,wait_until='commit')
    p.wait_for_function('window.__lab?.ready || window.__labError')
    check("s.time===5.83 && s.view===5.6 && s.sunset && s.look==='split' && s.cut===.339")
    frame(time=4,view=7.7,sunset=False,look='ink')
    print('Shared pose OK',flush=True)
    for w,h in [(390,844),(844,390),(320,568)]:
        p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(150)
        frame(view=7.7,time=4)
        check("['timeline','modes','tools'].every(id=>{const r=document.getElementById(id).getBoundingClientRect();return r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight})")
        snap('screen'+str(w))
        p.click('#tune')
        p.click('[data-fx=props]')
        check('!s.props')
        p.click('#reset')
        p.click('#close')
    if args.film:
        p.set_viewport_size(dict(width=720,height=440))
        p.wait_for_function("document.getElementById('viewport').width===Math.floor(720*1.34)")
        for i in range(109):
            im=frame(time=i/12,view=7.7,look='ink')
            assert im.convert('L').getextrema()[1]>150,(i,errs)
            if i%24==0:print('Motion',i,flush=True)
            im.resize((720,440)).save(out/('motion%03d.jpg'%i),quality=91)
    assert not errs,errs
    p.close()
    b.close()
    print('PASS • WebGL, comparison, playback, poses, controls and responsive layout')
