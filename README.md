[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/usahasampingan/mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/usahasampingan/mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls: The ASCII Roguelike

An original browser ASCII roguelike. One adventurer, `@`, crosses a seeded mountain pass of **nine connected regions**, one keyboard turn at a time. Each seed sets a single quest — recover a relic, break a curse, or drive out a beast. A true clue points the way, the gear you find opens the road past chasm, ice, dark and wind, and the pass **changes behind you** on the way home: rockfall seals the old road, a new trail opens, foes move. Death ends the run, and the run reports its outcome.

Ordinary encounters are the heart of it: bump a foe and choose — **Fight, Sneak, Use gear, or Retreat** — each with a real trade-off. A torch drives off beast-kind, a rope snares, rations heal mid-fight, and sneaking past a foe you cannot beat is sometimes the smartest move.

## How to run

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome. No build step, no network requests, no libraries — vanilla JS and ASCII drawn in code.

Move with arrows / WASD / HJKL (one key, one turn); wait with `.` or Space. In a fight press `1` Fight, `2` Sneak, `3` Gear, `4` Retreat. Press `R` after a run ends for a new seed.

## Layout

- `game/index.html` — page, layout, colours, HUD panels
- `game/src/config.js` — constants: regions, gear, foes, quests
- `game/src/random.js` — seeded RNG
- `game/src/world.js` — the pass: generation, turns, hazards, encounters, the changing pass
- `game/src/render.js` — draws the map, HUD, encounter and outcome overlays
- `game/src/input.js` — keyboard turns
- `game/src/shots.js` — stages the four screenshot scenes by playing the real game
- `game/src/main.js` — startup, `?seed=` and `?shot=`

An original game — all ASCII drawn in code, no borrowed art, no outside assets. MIT licensed.

<sub>Entered on [make.fun](https://make.fun/?ref=eqbg0791&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
