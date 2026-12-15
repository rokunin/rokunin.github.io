"""Measure a solo run using touch input, automatic aim and paid upgrades.
Usage: CHROME=/path/to/chrome python3 drive.py /tmp/check162 [duration]
The directory must contain a Next 2 test build. No god mode or teleporting.
"""
from pathlib import Path
import os, sys
here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parents[1]/'car-proto-next/dev'))
from harness import game as h
from harness.game import ev

def harness(out):
    h.CHROME = os.environ.get('CHROME',h.CHROME)
    h.ARGS[0] = '--use-angle=swiftshader'
    h.ARGS.append('--disable-dev-shm-usage')
    h._build.build = lambda *a, **k: dict(out=str(out),build=162)

manual = """window.requestAnimationFrame = cb => {
  if (cb.name === 'frame') {window.__step=cb;return 0}
  return setTimeout(()=>cb(performance.now()),16);
};"""

if __name__ == '__main__':
    out = Path(sys.argv[1]).resolve()
    limit = int(sys.argv[2]) if len(sys.argv)>2 else 480
    harness(out)
    with h.Game(out=str(out),fast=True,day='2026-12-14',seed=7) as g:
        p = g.solo('buggy',god=False,init=manual)
        print(ev(p,(here/'driver.js').read_text()),flush=True)
        for t in range(0,limit,15):
            rows,done = ev(p,"return drive(Math.min(15,a))",limit-t)
            for row in rows: print(*row,flush=True)
            assert not g.errs, g.errs[:2]
            if done: break
        p.close()
