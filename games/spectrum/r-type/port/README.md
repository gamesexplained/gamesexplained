# R-Type's port

The game written again in JavaScript, routine by routine, and the Play page's machine around it.

- `src/core.js` makes `P` and states the conventions every routine keeps; each `src/g-*.js` adds
  a group of routines (the main loop and the title, the ship and its weapons, the aliens, the
  scroll, the drawing, the interrupt, the sound), and each `src/g-level-N.js` the small routines
  level N brings with it from the tape, keyed by their addresses.
- `page/runtime.js` is the page's 48K: the clock, the interrupt, the keyboard, the Kempston
  interface, the beeper and the tape. `page/port-results.html` and `page/differences.html` are
  the page's two sections about the port.
- `play.template.html` is the page; `scripts/build-play.js` writes `../play.html` from it with
  the sources, `cost.json` and the memory `scripts/pack-data.js` packs: the engine's data from
  `../parts/engine/listing.json` with its code left out, each level's header (`scripts/levels.json`)
  and data (`../parts/level-N/listing.json`, its code left out too), and `../rom-excerpt.json`, the
  ROM's bytes the game reads (`scripts/rom-excerpt.js` writes it from SkoolKit's copy of the ROM).

## Tests

Run from this folder. Every one needs the 48K ROM, which is never committed: `test/lib.js`
takes SkoolKit's or ZEsarUX's copy under `tools/`. They start from the moments
`../scripts/route.js` saves in `../work/` from the contributor's own tape (`node scripts/route.js
all`, from the game's folder).

| Test | Holds |
|---|---|
| `node test/t-draw.js`, `t-scroll.js`, `t-util.js`, `t-irq.js`, `t-sound.js`, `t-weapons.js`, `t-aliens.js` | each routine on its own against the game's, on the moments play calls it (`test/check.js`) |
| `node test/t-levels.js [level ...]` | each level's aliens through the whole level, and its boss |
| `node test/t-lockstep.js [seed] [passes] [level]` | the whole program in lockstep with the game, from the hand-over or from a level |
| `node test/t-battery.js [session ...]` | 13 lockstep sessions: the four control sets, the pause, the continues, a best pilot, every boss destroyed and the next level loaded |
| `node test/t-page.js [frames]` | the page's machine on the page's memory beside the whole memory, every stretch costed, and the pace against the game on each level |
| `node test/t-reads.js [frames]` | the page's machine with its memory watched: no read of a byte the page leaves out, from the hand-over and on each level |

`../test_play.js` holds the published page on a clean checkout, with the ROM bytes the page
carries and the listings in place of the tape; CI runs it.

## The pace

`cost.json` was fitted on the battery's sessions, timed (W is `work/rows`, from the game's
folder):

```
for n in 1 2 3 4 5 6 7 8 9 10 11 12 13; do node port/scripts/time-stretches.js $W/s$n.jsonl $n; done
node port/scripts/fit-cost.js port/cost.json $W/s{1,2,3,5,6,7,8,9,10,11,12,13}.jsonl --test $W/s4.jsonl
```
