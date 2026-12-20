# Aurora Vale Grand Prix

[![make.fun competition](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/783283/make-fun-flight-game-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/783283/make-fun-flight-game-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

Entry for the make.fun bounty **Make the best flight game**:
https://make.fun/bounty/best-flight-game-20261220-1200

Dawn over a snowbound alpine valley, aurora still fading overhead. You
race **VEX**, an AI bot pilot, through 12 glowing gates — up the valley,
over the frozen lake and the lit cabin village, back down the west wall —
then land on the home strip. First to touch down wins.

## Play

Serve `game/` with any static HTTP server and open `index.html`
(no network requests, no build step):

```sh
cd game && python3 -m http.server 8080
```

- **Mouse** steers (bank and climb), arrow keys / A,D also work
- **W / S** throttle, **Shift** boost
- **C** chase / cockpit camera, **P** pause, **M** mute, **R** restart

Full instrument panel (airspeed, attitude, altitude, throttle), compass
ribbon, course minimap with both aircraft, live race standings, stall
warning, and procedural WebAudio: propeller, slipstream, gate chimes
climbing a scale, and a quiet dawn pad.

## Layout

- `game/index.html` — page shell
- `game/src/world.js` — seeded valley: terrain, peaks, pines, cabins, gates, strip
- `game/src/bot.js` — VEX, the rival AI pilot
- `game/src/render.js` — perspective canvas renderer (sky, aurora, terrain, aircraft)
- `game/src/hud.js` — instruments, minimap, standings, screens
- `game/src/audio.js` — synthesised engine, wind and chimes
- `game/src/main.js` — flight model, race logic, input
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — four real renders of the game

MIT licensed; see `LICENSE`.
