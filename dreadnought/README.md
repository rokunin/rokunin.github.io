# Dreadnought Ascent

A vertical slice: lift a 1.6 km capital ship off its launch cradle and fly it to a stable
orbit in one continuous scene, with no loading screen. Plain ES modules and three.js, no build step.

## Run

Serve this folder with any static server and open it:

```
cd dreadnought && python3 -m http.server 8080
```

## Controls

| Key | Action |
| --- | --- |
| `R` / `F` (or hold `Space`) | Lift thrusters up / down |
| `W` / `S` | Main engines up / down |
| `↑` / `↓` (or `E` / `Q`) | Pitch the bow up / down |
| `X` | Cut all engines |
| `C`, `1`–`4` | Cycle camera / chase, ground, stern, bridge |
| Mouse drag, wheel | Orbit and zoom the chase camera |
| `T` | Time warp ×1 / ×2 / ×4 |
| `Backspace` | Restart on the pad |
| `H` (hold), `M` | Show controls / mute |

## Architecture

```
src/
  config.js          every tunable number; the only place dimensions live
  main.js            composition root: sim → env → systems → draw
  core/              loop (fixed-step sim), input (keys → intents), env (per-frame shared data)
  sim/               pure flight model, no three.js, runs in Node
  render/            renderer + post, lighting, and one folder per visual system
  ui/, audio/        DOM HUD and procedural WebAudio
vendor/three/        three.js r187 and the addons in use (MIT)
```

### Rules

- No source file is longer than 250 lines. Split by responsibility, not by line count.
- `sim/` never imports three.js or touches the DOM. `render/`, `ui/` and `audio/` never write to the sim state.
- Numbers that describe the world or the ship come from `config.js`.
- Comments say what a block is for; they do not narrate the code.

### Coordinates

- **Sim space**: planet centre at the origin, motion confined to the XY plane. The pad is at
  `(0, PLANET.radius)`, so "up" at launch is `+Y`; the ship flies downrange toward `+X`.
- **Render space**: same axes, origin riding with the ship (floating origin). A sim point `p`
  renders at `(p.x - ship.x, p.y - ship.y, p.z)`. The ship group always sits at `(0, 0, 0)`.
- **Ship frame**: `+X` bow, `+Y` dorsal, `+Z` starboard. `group.rotation.z = state.heading`.
- `state.heading` is the inertial angle of the bow from `+X`, counter-clockwise.
  `state.pitch` is the same angle measured from the local horizon.

### System contract

Every system is a factory `createX(ctx)` returning `{ update(frame) }`.

```
ctx   = { scene, camera, renderer, canvas, ship }     // ship = { group } (absent for the ship itself)
frame = { dt, time, state, env, camera, cameraMode, timeWarp }
```

`frame.dt` is real render time in seconds; `frame.state` is the read-only sim state:

```
t, pos{x,y}, vel{x,y}, heading, pitch, pitchRate, pitchCmd,
mainCmd, mainThrottle, liftCmd, liftThrottle        // 0..1; Cmd is requested, Throttle is actual
altitude, speed, vSpeed, hSpeed                     // of the ship origin, relative to the planet
density, q                                          // air density kg/m^3, dynamic pressure Pa
accel{x,y}, gLoad                                   // felt (non-gravitational) acceleration, and it in g
apoapsis, periapsis                                 // altitudes above the surface; apoapsis may be Infinity
landed, crashed, phase                              // phase is one of config.PHASE
```

`frame.env` (see `core/env.js`): `up`, `prograde`, `sunDir`, `planetCenter`, `padPos`, `padUp`,
`air` (0..1), plus `shake` (written by the camera rig) and `cloudFog` (written by the planet system).

### Rendering notes

- The renderer uses a logarithmic depth buffer. A custom `ShaderMaterial` that should depth-test
  must include the `common` and four `logdepthbuf_*` shader chunks. Backdrop passes (sky, planet
  disc, stars) set `depthTest: false`, `depthWrite: false` and a negative `renderOrder` instead.
- Output is HDR: emissive values above 1 bloom. Tone mapping happens in the final pass, so
  custom shaders write linear colour and must not tone-map themselves.
