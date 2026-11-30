# Lighting lab 2

Published review: https://rokunin.github.io/car-proto-next/lab/?v=2#s=9&look=new

Build from the game sources (Node dependencies and `dev/requirements.txt` installed):

```sh
python dev/lab/build.py
python dev/lab/smoke.py
```

The lab adds two visible lamps with shadow-casting spotlights, 12-tap depth AO,
world-space light-driven moving ground mist, instanced lit smoke and wheel dust,
and a material treatment for the existing baked world textures (large stains,
darkened wall feet, roughness variation, reduced puddle metalness and adjustable
normal strength). At most six nearby active point/spot lights light the air.
Shadow maps are 1024 square and refresh in alternating slots. Lab rendering is
capped at 30 fps and pixel ratio 1.25; gameplay stays frozen.

`Базовый` restores the game's original global light intensities/materials and
disables the added lights/AO/mist. It keeps the sample geometry and unlit smoke
in place for comparison. `Новый` restores the experimental controls. Pause freezes
lab time, including noise, particles and lamp flicker; settings can still change.
The nine original scene indices remain stable; index 9 adds material samples.
Scene switching reloads the page to discard staged spells. Settings use the
separate `chubzLab2` localStorage key. Shared links include scene and settings.

Only `dev/lab/` and its generated `lab/index.html` contain these effects. No
player renderer/material/particle code is changed. The public game remains build
152. `vite.config.js` uses fileURLToPath so test builds also work on Windows.

This is a lab demonstration: the smoke/dust streams are deterministic staged
emitters, not a replacement for the game's FX system. Mist/particle lighting
uses a spatial approximation without shadow-map occlusion; it is not volumetric
ray marching or GI. Material stains and base darkening are artistic masks, not
baked AO. There is no DOF/pixelation experiment in this iteration.

Validation checks shader links, JavaScript errors, both A/B modes, shadow and
effect toggles, uniforms and animation pause. Visual tuning is deliberately left
to Roman's review (request of 30.11.2026). See THIRD_PARTY_NOTICES.md for Cinderwatch
attribution; that notice is embedded in the built lab HTML as well.
