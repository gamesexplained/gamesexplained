# Chiller — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

**Diamond** (22 October 2026): Gold, and the Play tab is Platinum, with
`test_play.js` holding the published page to the game's code in CI.
Gold since 29 September 2026: the steward, unorig, went through the How
it works page section by section and the copy is `human-edited`: sections
reordered, the false "unreachable cross" bug replaced by the missing
ending, the jump widget replaced by a picture of a real jump, the level
format folded into the screen section, and the shooting claim softened to
what the code shows. A Play tab runs a JavaScript port of every routine,
checked in lockstep against the game (357 of 366 sessions identical; the
other 9 hit the line-16 interrupt race), with a level picker and cheats.

Next: Review Painted scenery against the original collision surfaces before extending the forest remix to other locations.

## Open

- The page's music player plays the game's filter through reSID 0.16's
  6581 cutoff curve, one measured chip; real 6581s spread well either
  side of it. Hearing the tune on a real C64, or measuring a recording
  of one, would say where this game's setting lands on the chips it
  shipped with.

## Resolved on the way to Gold, with evidence

- **The way-back screenshots' "2S" and "SS", and the stray fence.** The
  counter is the crosses taken in the whole game (25 and 55 there), and
  the game's 5 is drawn like an S (`facts.md`, "The MAGIC CROSSES counter
  counts the whole game"). The fence patch on the cinema going home does
  not appear when the game reaches that screen with
  no pokes (the port on the kit's C64, through `port/jump.js`), so it came
  from the crosses the screenshot run poked beside the boy, not from the
  game (24 October 2026).

- **Can every cross be reached?** Yes. The three lowest crosses, on the
  way back, were each taken on the game's own code by walking left along
  the ground, and the steward played all ten levels through, taking every
  cross. After the last level the game loads the forest again: there is no
  ending. See `facts.md`, "Every cross can be taken, and the game has no
  ending".
- **The enemy path scripts, decoded.** Direction bytes (0 up, 1 down, 2
  left, 3 right) ended by `$FF`, at `path_scripts` `$4A00`-`$4A8F`,
  stepped by `path_step` `$CC12`. Nine scripts serve the ten screens'
  fifty slots. Steppable on the Maps tab; see `facts.md`,
  "Enemy paths, decoded".
- **SHIFT as a jump key, tested.** The emulator's key-injection tools
  have no name for SHIFT, so `work/verify_shift.py` held the KERNAL's
  own shift flag `$028D` at 1 directly, re-poking it every frame against
  `SCNKEY`'s own overwrite: the boy jumped. `features.md` and `facts.md`
  updated from traced to live.

- **Which release is this?** The first, withdrawn *Thriller* release: its
  tune data matches the steward's V1 transcription in unorig/Chiller byte
  for byte (`facts.md`, top). The re-release's in-play tune is playable on
  the page from `reference/music-v2.json`.

## Still to establish (open, not absent)

- What `$1000`-`$1FFF` and `$6BCD`-`$6FFD` held: most likely RAM nothing
  had written to, saved with the program (copies of one pattern with
  scattered bit flips; `facts.md`). Not provable from the image alone.
- Which screen `$4B00`-`$4DFF` (a 40-column colour map matching none of
  the ten) and the unused tile set at `$4E00`-`$50FD` belonged to.
- Why `$4A90`-`$4AEA`, a 90-step path that drifts upward, was left unused.
- Whether `(ANTISOFT)` is the cracking group ASI (Antisoft Inc.) named on
  CSDb: the CSDb release and group pages need reading
  (<https://csdb.dk/release/?id=91658>).
- Which of the crawling and hunched enemies, if any, are the manual's
  ghouls (the ghost, zombies and bats are matched by eye; `discoveries.html`).
  The inlay's OCR text on the Internet Archive may tie names to screens.
- How the shot was meant to hit: `joy_move` `$C700` moves it, and the
  kill's end survives at `$CE02`, but the code that wrote the hit mask
  `$CF4D` is gone (`facts.md`).

## Working notes

- Snapshots: `work/play-idle.vsf` (play, no input; the analysis image),
  `work/entry.vsf` (stopped at the `$0818` copier). Both are also in the
  emulator's snapshot folder, and `vice_snapshot_load` takes the name.
- The emulator can be held with `vice_ping` still saying running; if the
  boy does not move on the stick, restart it (`tools.py stop vice`,
  `tools.py vice`). See `tool-vice-mcp`, "The sequence that works".
- The helper scripts are in `work/` (gitignored): `feat_*.py` (input and
  screenshots), `text_*.py` (the font, cards, cross references),
  `sweep_*.py` (strings, registers, twins, the tune), `orient_cpu.py`
  (where the CPU runs), `reach.py` (the cross reachability search),
  `verify_reach4.py` (the live fall-through-open-space check),
  `verify_shift.py` (SHIFT held by poking `$028D`), `render_1000.py`
  (`$1000`-`$1FFF` drawn as sprites), `scripts.py` (the enemy path
  scripts, from 50-coverage), `browser_check_levels.js` and
  `check_reach_widget.js` (the Maps tab, headless Chrome).
- Run shell commands one at a time and put anything longer than a line in
  a file: the terminal is the contributor's interactive zsh.

## Loading picture and tune

- A new section awaits the steward's pass: the cassette's loading picture, with the
  loader's border stripes, on the Graphics tab (section 03).

From the reader review of 21 December 2026 (left for a later pass):

- Maps #map enemy routes: the default caption (forest, slot 0) says placement "was not checked live"; settle it (clamp at `$C930`) and draw routes over the screen's map.
- Play: Space is "fire" in #game and "jumps" in #differences; check the key map (Space maps to joystick fire) and give one answer on Play and Controls.
- Gameplay #energy: define a pass (about 15 a frame, so roughly 750 a second, fewer with more enemies) and give times beside counts; say what one jump costs.
- Discoveries #odd speed-up: state what follows from the lives rule as fact, keep the doubt in #unsure; record the edge refund and `$CF76` counts in facts.md.
- Overview #release: say who objected and what happened, instead of pointing at the sources; Music points back to it.
- Music #music: "both tunes are tuned for NTSC" rests on one measured tune; fill the empty Handler cell ($82, $91, $AC).
- Discoveries #unused: rewrite the shot paragraph as four short steps, with the forced run animated.
- Graphics #enemies: name each animation (ghost, zombies, bats...).
- Unused content: draw the tile set at `$4E00`-`$50FD`, run the path at `$4A90`, lay out the colour map at `$4B00`.
- Maps legend: the boy's cross swatch is yellow, the text says blue.
- Controls #jump: "stand on a crumbling ledge too long" against facts.md "every 8th step on one"; check whether standing wears it.
- Discoveries #completion: picture the three low crosses.
- Missing from pages: the untimed main loop slowing with enemies; tile rules (side-only floors, `$62`-`$65` sinking); the cinema card's stray "N." at `$41B5`.
