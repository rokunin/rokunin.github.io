# Аврора — remote repair

A small cinematic browser game. The Soviet military orbital station «Аврора» is damaged; the
operator sends little four-legged repair robots out of a service hatch and guides them over the
hull through the station's external surveillance cameras. Each jump is a thruster sequence to
repeat plus a timing bar; each repair is one to three console mini-games (welding, rewiring,
oscilloscope sync). Three robots, four damage sites. The design interview is in
[`DESIGN.md`](DESIGN.md) (in Russian).

Plain ES modules and three.js (r187, vendored), no build step. Everything visible is built in code:
geometry, painted hull textures, thermal blankets, foil, the Earth; all sound is synthesized with
WebAudio except the voice lines in `assets/voice/`: the station computer and the operator (voices
made with ElevenLabs Voice Design) and Mission Control's automated broadcast. The game is in English;
the Cyrillic markings on the hull are part of the station.

## Run

Serve the repository (or this folder) with any static server and open `aurora/`:

```
python3 -m http.server 8080   # then http://localhost:8080/aurora/
```

## Controls

| Task | Desktop | Touch |
| --- | --- | --- |
| Thruster sequence | `Q` `W` / `A` `S` (or click the nozzles) | tap the nozzles |
| Push (pressure bar) | `Space` or click | tap the bar |
| Weld | drag along the crack from the marker | drag with a finger |
| Rewire | click tiles, or arrows + `Space` | tap tiles |
| Sync | drag or scroll the knobs, or arrow keys | turn the knobs |
| Speed up the reserve robot's run back | `Space` or the button | the button |
| Mute | `M` | — |

## URL switches

- `?quality=low|mobile|desktop` — force a render profile (picked from the pointer type otherwise).
- `?start=N` — begin at route step N with everything before it done (see `src/game/route.js`).
- `?bot` — the mini-games play themselves; used by the automated screenshot runs.

## Architecture

```
src/
  main.js            composition root and frame loop
  config.js          tunables that are not layout or route data
  core/              clock (awaitable game time), loop, input, device profile, math
  render/            renderer and post chain (bloom → tone map → camera-feed pass),
                     lighting with earthshine, Earth/stars/sun backdrop, particles and sparks
  station/           layout numbers, procedural textures, modules, truss and arrays,
                     combat module, antenna, greebles, hatch, the four damage sites
  robot/             model, IK legs with a trot gait, welding arm, jumps and tumbling
  cameras/           surveillance camera list and the pan/tilt servo rig
  ui/                amber console overlay, AR markers, teletype, pages, mini-games
  audio/             WebAudio engine, effects, drone music, voice queue and the three speaker chains
  game/              route data, the director (async script), actions, repairs, finale, session
```

### Rules

- The director is an async script on the game clock: every motion and transition is awaited,
  so changing `clock.scale` fast-forwards the whole show (used for the reserve robot's run back).
- Station geometry and the route read the same numbers from `station/layout.js`.
- The backdrop (stars, sun, atmosphere, Earth) rides with the camera, is drawn first in the
  opaque list by negative `renderOrder`, and never depth-tests; nothing in it may be marked
  `transparent`, or it would be drawn over the station.
- Mini-games receive callbacks for their effects on the world (damage stages, robot wobble, voice)
  and never touch the scene themselves.
