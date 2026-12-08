# Salt Mirror Final — Brine-Crust Derby

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/xeraaGH/salt-mirror-final/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/xeraaGH/salt-mirror-final/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Bounty: https://make.fun/bounty/best-soccer-game-20261207-1600

A 7-a-side soccer final played at dawn on a white salt flat, Indigo Harvesters
against the Vermilion Kiln. The pitch is the opponent nobody picked: sprinting
and slide tackles crack the salt crust, cracked tiles flood turquoise, and on
that brine slick the ball skids through, tackles slide long, and turning goes
loose. Every so often the lagoon claims a whole flank. You can hear it coming
in the commentary before the touchline turns to glass.

## Play it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network requests, no libraries. `game/index.html` is plain
static files and plays offline in desktop Chrome. A match lasts three minutes,
shown on the clock as ninety.

- **WASD / arrows** move, **Shift** sprints — and sprinting cracks the crust
- **J** or a mouse click passes; the mouse aims, so point at the man you want
- **K** plays the through ball into the channel (best down a flooded lane)
- Hold **L** (or hold the mouse) to charge a shot, release to let it rise
- **Space** tackles, or knocks the ball past a presser when you have it
- **Q** switches man, **E** calls a second presser, **P** pauses, **M** mutes,
  **R** restarts, **1/2/3** pick Rookie / Pro / Final on the title screen

## What's in the match

Formations that shift as a block with the ball, two-man pressing, goal-side
marking, forwards bending runs into channels, a keeper who arcs off his line,
rushes loose balls and dives at where a shot crosses rather than where it is.
Stamina that punishes permanent sprinting. Throw-ins, corners swung in over
the brine, goal kicks, and free kicks with a three-man wall. Posts that ping.
A crowd that swells when the ball crosses the line, wind off the flat, and a
commentary ticker that notices the brine before you do.

## Source layout

One job per file, named for the job:

- `game/src/config.js` — pitch geometry, kits, formations, difficulty
- `game/src/crust-brine.js` — the signature mechanic: crust, cracks, seeps
- `game/src/players-ai.js` — team shape, pressing, pass lanes, keeper brain
- `game/src/match-sim.js` — ball physics, tackles, set pieces, clock, stats
- `game/src/render-pitch.js` — salt flat, lagoons, markings, goals
- `game/src/render-players.js` — kits, run cycles, dives, confetti
- `game/src/hud-commentary.js` — scoreboard, crust meter, banners, panels
- `game/src/audio-synth.js` — every sound synthesised, crowd and wind included
- `game/src/input.js` — keyboard and mouse, queued taps, charged shots
- `game/src/main.js` — boot, loop, screen flow, screenshot staging

`node sim-test.mjs` runs three full AI-vs-AI matches headlessly and checks
that goals, passes, tackles and flooding actually happen and nothing NaNs.
`node main.ts` (with `MAKEFUN_OUTPUT_DIR=out`) hands the game in the way the
bounty asks: `game/`, `screenshots/` and a `dossier.json`.
