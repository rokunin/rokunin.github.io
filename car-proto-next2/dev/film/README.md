# CHUBZ • Bomb Voyage!

A 29-second animated scene for Next 2. Open [the film](../../film/) over HTTP. Playback starts muted and loops. Click the scene or press Space to pause. Use M for sound, F for fullscreen, Home to restart, and the left and right arrows to seek two seconds.

The camera moves through a staged section of the Wasteland. The cast and materials come from build 160 and Lab 04. The first hit frees two of the six captives. The chosen altar already has three lit runes. Controls drawn in the world are part of the animation.

## Rebuild

From the repository root with Node 24, npm and ffmpeg installed, run

```sh
npm ci --prefix car-proto-next
node car-proto-next2/dev/film/build.mjs
node car-proto-next2/dev/film/mix.mjs
```

This writes only the film page and its stereo mix. The bundler uses the Next 2 patch and the original model factories. The scene has its own clock, independent of the game simulation and save data. The mix uses the game’s recorded music and synthesizer.

## Review and export

For a fixed frame, load the film with the query string `?capture&width=1280` and call `window.draw(seconds)` once it is available. The additional `&bake` flag keeps contact shadows and disables dynamic shadow maps for software rendering. The web version uses dynamic shadows.

With Python, Playwright and Chromium installed, run the following command for a 720p MP4. Set CHROME to use a specific Chromium executable.

```sh
python3 car-proto-next2/dev/film/capture.py /tmp/Bomb-Voyage.mp4
```

Check the banner at 1 s, cage at 6.5 s, pavement at 9 s, launch at 14.5 s, the two rescued passengers at 18 s, their reply at 21 s and the altar at 24 s.
