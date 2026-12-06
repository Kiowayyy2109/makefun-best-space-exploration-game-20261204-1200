[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Kiowayyy2109/makefun-best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Kiowayyy2109/makefun-best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Ember Reach

A complete original space exploration game: you fly the survey vessel *Kestrel* through the Ember Reach — a red dwarf system with seven planets worth reaching, an asteroid belt to mine, two stations to trade at, and three lost relics to bring home. Fuel is the route decision: every burn costs, stations sell it back, and skimming the star is fast but cooks the hull. Scan planets, mine the belt, decode faint signals, and file the full survey at Wayfarer Gate.

Pure canvas 2D with procedural art, synthesized WebAudio sound, keyboard + mouse controls, no network requests, no assets — everything is drawn and sounded in code. Deterministic: the same seed always builds the same star system.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static file server. `?shot=1..4&seed=1` replays a scripted survey flight for screenshots.

## How to play

- **WASD / arrows** — thrust (burns fuel, drifts with inertia)
- **Click** a planet, station, relic or signal — autopilot flies there
- **F** — scan a planet or signal in range (survey + data)
- **E** — mine a belt rock in range (ore)
- **Q** — dock at a station in range (sell ore/relics, refuel, repair)
- **Space** — brake · **Wheel** — zoom · **1/2/3** — zoom presets · **R** — restart

Win by surveying all 7 planets, recovering all 3 relics, and returning to Wayfarer Gate. Lose by running dry adrift or breaking the hull.

## Layout

- `game/index.html` — page shell and HUD (resources, objectives, discovery log, minimap)
- `game/styles.css` — interface styling
- `game/js/rng.js` — seeded random numbers
- `game/js/world.js` — star system generation (planets, belt, stations, relics, signals)
- `game/js/ship.js` — ship physics, autopilot, damage
- `game/js/render.js` — all canvas drawing + minimap
- `game/js/economy.js` — fuel, ore, credits, data, hull
- `game/js/log.js` — discovery log
- `game/js/audio.js` — synthesized WebAudio sound
- `game/js/input.js` — keyboard + mouse
- `game/js/shots.js` — scripted demo flights for the screenshots
- `game/js/main.js` — game loop, survey actions, HUD, win/lose
- `main.ts` — entry program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
