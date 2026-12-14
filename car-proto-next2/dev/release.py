"""Boot the production page without the debug registry. Use the local relay stand-in."""
from pathlib import Path
import argparse, os
from playwright.sync_api import sync_playwright
here=Path(__file__).resolve().parent
game=here.parents[1]/'car-proto-next'
parser=argparse.ArgumentParser()
parser.add_argument('--page',type=Path,default=here.parent/'index.html')
parser.add_argument('--shots',type=Path)
parser.add_argument('--mobile',action='store_true')
args=parser.parse_args()
if args.shots:args.shots.mkdir(parents=True,exist_ok=True)
html=args.page.read_text()
assert 'window.__dbg' not in html and 'car-proto-next2-v1' in html
assert 'chubz-build" content="158"' in html
assert '../car-proto-next/trystero.js' in html and '../car-proto-next/assets/rubber_riffs.mp3' in html
errors=[]
hits=set()
def serve(route):
    path=route.request.url.split('?')[0].split('localhost')[-1]
    hits.add(path)
    if path=='/car-proto-next2/':return route.fulfill(body=html,content_type='text/html; charset=utf-8')
    if path=='/car-proto-next/trystero.js':return route.fulfill(path=game/'dev/harness/trystero_shim.js')
    if path=='/car-proto-next/assets/rubber_riffs.mp3':return route.fulfill(path=game/'assets/rubber_riffs.mp3')
    route.fulfill(status=404)
with sync_playwright() as pw:
    chrome=os.environ.get('CHROME')
    b=pw.chromium.launch(executable_path=chrome,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage'])
    viewport=dict(width=390,height=844) if args.mobile else dict(width=940,height=575)
    p=b.new_page(viewport=viewport,is_mobile=args.mobile,has_touch=args.mobile)
    p.set_default_timeout(330000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:450]) if m.type=='error' or 'INVALID_' in m.text else None)
    p.route('http://localhost/**',serve)
    def shot(name):
        print(name,errors[:1],flush=True)
        if args.shots:p.screenshot(path=args.shots/(name+'.jpg'),quality=92)
    p.goto('http://localhost/car-proto-next2/',wait_until='commit')
    p.wait_for_function("document.body?.dataset.look==='classic' && document.querySelectorAll('#rides button canvas').length===4")
    p.wait_for_timeout(800)
    shot('lobby')
    press=p.tap if args.mobile else p.click
    press('#soloBtn')
    p.wait_for_timeout(550)
    shot('rides')
    press('[data-ride=buggy]')
    p.wait_for_selector('#start',state='detached')
    if args.mobile:
        device=p.context.new_cdp_session(p)
        def finger(event,points):
            device.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=points))
        finger('touchStart',[dict(x=80,y=590)])
        finger('touchMove',[dict(x=105,y=518)])
        p.wait_for_selector('#stickL.on')
    else:
        p.keyboard.down('w')
    p.wait_for_function("Number(document.querySelector('#spd').textContent)>4")
    shot('drive')
    if args.mobile:
        finger('touchEnd',[])
        press('#videoBtn')
    else:
        p.keyboard.up('w')
        p.keyboard.press('v')
    assert p.get_attribute('button[data-look=classic]', 'aria-pressed')=='true'
    press('[data-look=desert]')
    press('[data-mode=Sunset]')
    p.wait_for_function("document.querySelector('[data-stats]').textContent.includes('FPS')")
    shot('panel')
    def assert_scale(factor):
        result=p.evaluate("""()=>{
          const c=document.querySelector('body>canvas:not(#minimap)');
          return [c.width,c.height,document.querySelector('[data-size]').textContent];
        }""")
        w,h=int(viewport['width']*factor),int(viewport['height']*factor)
        assert result==[w,h,f'{w} × {h}'],result
    assert_scale(1)
    press('[data-scale="70"]')
    assert_scale(.7)
    press('[data-aa]')
    assert p.get_attribute('[data-aa]', 'aria-checked')=='false'
    press('[data-scale="85"]')
    assert_scale(.85)
    press('[data-aa]')
    press('[data-scale="100"]')
    assert_scale(1)
    assert p.evaluate("""()=>{
        const saved=JSON.parse(localStorage['carproto.next2.graphics.v1']);
        return saved.scale===100 && saved.fxaa;
    }""")
    p.keyboard.press('Escape')
    p.keyboard.press('b')
    assert p.evaluate("document.body.dataset.look==='classic'")
    p.keyboard.press('b')
    assert p.evaluate("document.body.dataset.look==='desert' && JSON.parse(localStorage['carproto.next2.graphics.v1']).desert.mode==='Sunset'")
    p.reload(wait_until='commit')
    p.wait_for_function("document.body?.dataset.look==='desert' && document.querySelectorAll('#rides button canvas').length===4")
    assert p.get_attribute('[data-mode=Sunset]', 'aria-pressed')=='true'
    assert '/car-proto-next/trystero.js' in hits,hits
    assert not errors,errors[:3]
    b.close()
    print('PASS build 158 • lobby, four ride cards, driving, controls and saved preset',hits)
