# Jetpac's port

The game written again in JavaScript, routine by routine, and the Play page's machine around it.

- `src/core.js` makes `P` and states the conventions every routine keeps; each `src/g-*.js` adds
  a group of routines (drawing, sound, the objects' handlers, the main loop and the menu).
- `page/runtime.js` is the page's 48K: the clock, the interrupt, the keyboard, the Kempston
  interface and the beeper. `page/port-results.html` and `page/differences.html` are the page's
  two sections about the port.
- `play.template.html` is the page; `scripts/build-play.js` writes `../play.html` from it with
  the sources, `cost.json` and the memory `scripts/pack-data.js` packs (the game's data with its
  code left out, and `../rom-excerpt.json`, the ROM's bytes the game reads).

## Tests

Run from this folder. Every one needs the 48K ROM, which is never committed: `test/lib.js`
takes SkoolKit's copy (`python3 kit/scripts/tools.py --platform spectrum get-skoolkit`, or
`pip install skoolkit`). Nothing else from `work/` is needed: the machine is rebuilt from
`listing.json`, though `test/lib.js` takes the whole of BASIC's memory from `work/entry.sna`
when it is there.

| Test | Holds |
|---|---|
| `node test/t-draw.js` | the drawing routines, each on its own, against the game's |
| `node test/t-objects.js` | each object handler, on records from play |
| `node test/t-levels.js` | the handlers on levels 1 to 7 |
| `node test/t-lockstep.js [seed] [passes] [menu] [level] [launch]` | the whole program in lockstep with the game, from the hand-over |
| `node test/t-battery.js [passes]` | eight lockstep sessions: one and two players, keys and Kempston, the pause, rockets sent up |
| `node test/t-page.js [frames]` | the page's machine on the page's memory beside the whole memory, every stretch costed, and the pace against the game |

`../test_play.js` holds the published page on a clean checkout, with the ROM bytes the page
carries; CI runs it.

## The pace

`cost.json` was fitted on the battery's sessions, timed:

```
for n in 1 2 3 4 5 6 7 8; do node scripts/time-stretches.js --session $n; done   # ../work/rows/s<n>.jsonl
node scripts/fit-cost.js cost.json ../work/rows/s{1,2,3,4,5,6}.jsonl --test ../work/rows/s7.jsonl,../work/rows/s8.jsonl
```

## How long a pass takes

`scripts/pass-length.js` plays the port from the hand-over with a seeded player and prints the
median frames per pass for each number of aliens alive: the figures How it works and `facts.md`
give for the aliens slowing down.

```
node scripts/pass-length.js [seed] [frames]   # seed 5 and 20,000 frames when not given
```
