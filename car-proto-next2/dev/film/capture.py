"""Render the production scene on a deterministic clock at 24 fps."""
from base64 import b64decode
from os import environ
from pathlib import Path
from subprocess import run
from sys import argv
from tempfile import TemporaryDirectory

CUT = Path(__file__).resolve().parents[2] / "film"
FPS, SECONDS = 24, 29


def capture(directory):
    from playwright.sync_api import sync_playwright

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=environ.get("CHROME"),
            args=["--enable-unsafe-swiftshader"],
        )
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.goto((CUT / "index.html").as_uri() + "?capture&bake&width=1280")
        page.wait_for_function("!!window.draw", timeout=90000)
        for i in range(SECONDS * FPS):
            result = page.evaluate("""t => {
              window.draw(t);
              return document.querySelector('canvas').toDataURL('image/jpeg',.965).split(',')[1];
            }""", i / FPS)
            (directory / f"f{i:04}.jpg").write_bytes(b64decode(result))
        browser.close()


def encode(directory, out):
    for i in range(SECONDS * FPS):
        if not (directory / f"f{i:04}.jpg").stat().st_size:
            raise RuntimeError(f"Empty frame {i}")
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-n",
         "-framerate", str(FPS), "-i", str(directory / "f%04d.jpg"),
         "-i", str(CUT / "mix.mp3"), "-t", str(SECONDS),
         "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,vignette=PI/7",
         "-c:v", "libx264", "-threads", "5", "-preset", "fast", "-crf", "16",
         "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
         "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(out)], check=True)


if __name__ == "__main__":
    with TemporaryDirectory() as temp:
        capture(Path(temp))
        encode(Path(temp), argv[1] if len(argv) > 1 else "Bomb-Voyage.mp4")
