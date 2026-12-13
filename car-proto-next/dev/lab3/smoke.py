"""Exercise the actual standalone build. CHROME optionally selects a Chromium executable."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
url = (root / "lab3/index.html").as_uri()
out = Path(os.environ["SHOTS"]) if os.getenv("SHOTS") else None
errors = []
def shot(name):
    if out:
        out.mkdir(exist_ok=True, parents=True)
        page.screenshot(path=out / (name + ".png"), timeout=90000)

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, executable_path=os.getenv("CHROME"),
        args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"])
    page = browser.new_page(viewport={"width":1152,"height":720})
    page.set_default_timeout(120000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:900]) if m.type == "error" else None)
    page.on("websocket", lambda w: errors.append("Network room " + w.url))
    page.on("request", lambda r: errors.append("External asset " + r.url[:100]) if r.url.startswith("http") else None)
    def ready():
        page.wait_for_function("window.__lab?.ready || window.__labError", timeout=220000)
        assert not page.evaluate("window.__labError || null"), page.evaluate("window.__labError")
        assert page.evaluate("__lab.version===3 && __lab.SCENES.length===11")
    def check():
        info=page.evaluate("""() => {
          const r=__dbg.renderer,gl=r.getContext();
          return [__lab.id, r.info.programs.length,r.info.programs.every(p=>gl.getProgramParameter(p.program,gl.LINK_STATUS)),__lab.state.newLook]
        }""")
        print(info, errors[:2], flush=True)
        assert info[2] and not errors
    page.goto(url + '#s=10&settings=%7B%22animate%22%3Afalse%7D',wait_until='commit')
    ready()
    check()
    shot("studio")
    page.locator("#hide3").click()
    shot("after10")
    page.mouse.click(100,300)
    page.locator("#old3").click()
    assert page.evaluate("!__lab.state.newLook && !__lab.studio.yard.visible")
    page.keyboard.press("h")
    shot("before10")
    page.keyboard.press("h")
    page.locator("#split3").click()
    assert page.evaluate("__lab.state.newLook && !__lab.state.animate")
    page.locator(".drag3").focus()
    page.keyboard.press("ArrowRight")
    assert page.locator(".drag3").get_attribute("aria-valuenow") == "52"
    shot("compare")
    page.locator("#new3").click()
    page.locator("#tune3").click()
    page.get_by_text("Неон", exact=True).click()
    assert page.evaluate("__lab.state.mode===2")
    shot("neon")
    page.get_by_text("Закат", exact=True).click()
    page.get_by_label("Тени от фонарей").uncheck()
    page.wait_for_function("!__lab.state.shadows")
    page.evaluate("__lab.set({wet:0,props:false,reflection:0,rain:0,shafts:0,zoom:1.2})")
    assert page.evaluate("!__lab.studio.yard.visible && __dbg.camera.zoom===1.2")
    check()
    page.locator("#reset3").click()
    page.wait_for_function("__lab.time>3")
    page.locator("#play3").click()
    assert page.evaluate("!__lab.state.animate && __lab.state.shadows && __lab.state.mode===0")
    page.set_viewport_size({"width":390,"height":844})
    page.wait_for_function("__dbg.renderer.domElement.width===390")
    page.evaluate("__lab.render(true)")
    shot("mobile")
    assert page.evaluate("""[...document.querySelectorAll('#lab button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth+.5})""")
    page.set_viewport_size({"width":1152,"height":720})
    page.locator("#scene3").click()
    page.locator(".shots button").filter(has_text="Свет и поверхности").click()
    page.wait_for_function("window.__lab?.id===9 || window.__labError",timeout=220000)
    ready()
    check()
    page.keyboard.press("h")
    shot("after9")
    page.keyboard.press("b")
    assert page.evaluate("!__lab.state.newLook")
    shot("before9")
    check()
    browser.close()
