# The Great Escape — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 12 December 2026, one run on claude-opus-5-5 (Platinum)

- **Orientation.** ZEsarUX 13.0's `smartload` refused the TOSEC file
  name with its commas and brackets ("Unknown file format") and loaded
  the same file renamed. Speedlock decrypts as it loads, so where each
  block went was read from the loader's `IX` and `DE`, sampled during
  the load, not by matching bytes.
- **Port first.** The Play tab's port was written routine by routine
  beside the game (`port/test/dev.js`, the game's own routine standing
  in for each one not yet written), from the main loop outwards: rooms,
  items and the timetable; the guards' and prisoners' behaviour; the
  map, searchlights, doors and walking; then sprites and the menu. The
  listing's comments on code were written from what the port had to do
  to stay identical, which is why the sample found few errors of
  behaviour and more of naming.
- **Rare events.** Idle and random play never reach escapes, keys,
  bribes or the tunnels, so `port/test/force.js` sets up 33 moments
  (items put in the hero's hands, the hero moved by the port's own
  routines run on the game's memory) and runs both from there.
- **Wrong turns.** The two pictures at `$DA29` were first called unused;
  they are the morale flag's, chosen by the game counter's bit 1. The
  doors `$F05D` unlocks at exercise time were first called the main
  gates; they are the two gates on route 14 to the exercise yard. The
  How it works tune first drifted 20,236 T-states from the game over a
  round, because the time between notes was taken as one figure; it is
  two (the flag moving or still), and the drift is 1,125.
- **Widgets held to the code.** Each widget on How it works was written
  to be run against the game's routine on the kit's Z80: the escape
  screens for all 289 pairs of hands, 17,500 cases of a guard's sight
  (first off at the edges of a byte, until the page did the game's byte
  arithmetic), the 640 notes of the theme and the five beeps.
- **Discoveries.** Six finds, each reproduced in idle play on
  `kit/spectrum/machine.js` or read from the bytes the page carries:
  the hero giving up on the sixth morning, the parcels' fixed order,
  the random numbers from tile pictures, the write to the ROM, the
  Fuller routine and the font without O. David Thomas's annotated
  disassembly (dpt.github.io/The-Great-Escape) recorded three of them
  first, and the pages say so. The bugs that need a forced setup stay
  in `facts.md` as corner cases.
- **Reader review** (`75-review`, claude-opus-5-5, briefed cold with
  `reader.md`; findings in `work/reports/reader-review.md`). Fixed: the
  stale banner (a rebuild); the parcels' consequence, that the compass
  comes no earlier than the fourth morning; the gate leaving the papers
  and the uniform in hand (checked in lockstep); escapes scoring
  nothing; the menu seen once a load; the purse named in the opening;
  the exercise yard's gates in the timetable's prose; the people the
  timetable moves named in words; the second voice's 0; the guard in
  the middle square; the wake-up heading; the quiet corners' bare
  numbers cut; singular counts on the Map; the phone layout of both
  Discoveries charts. Left for later, in `TODO.md`: a recording that
  reaches the uniform (the re-wear and key rewards are reachable by
  input, but the uniform lies behind a locked door), the searchlight
  frame, whether the gate route can get home, labels on the Map, and
  the Graphics tab's selector and bell. The David Thomas finds kept off
  the pages (unused rooms, tiles, objects; graphic glitches) stay off:
  his pages show them with pictures, and repeating them adds nothing a
  reader of his would not have.

## Wide view on the Play tab (13 December 2026)

Aaron asked for a wide view like Where Time Stood Still's. `port/page/wide.js`
draws the camp round the window, piece by piece, on a copy of the machine
taken at $9DAB (sprites about to be drawn), with the game's own routines.
The first version copied the machine earlier ($9D93) and ran
drop_offscreen, bring_in_characters and animate_all again for each piece.
That gave seams: which men a piece brought in depended on who already held
its seven slots, on the random numbers, and on what a slot's last occupant
left in it, so two pieces disagreed about a man standing across their edge.
Taking the copy after the pass has moved everyone, and bringing the men out
of play in once a copy, seven at a time, settles each man once for every
piece. One more seam came from laying those men over the picture wherever a
byte equalled the bare tile, which a drawn byte sometimes does; the bytes
nothing drew are now found by drawing the same sprites over the tiles
inverted. A sweep of 38 saved states found the own piece equal to the
game's buffer on 12,448 passes and no difference between two grids of
pieces laid 11 and 9 tiles apart on 1,067 comparisons. `test_wide.js`
holds the page to the same checks on one play-through.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.

## 30 December 2026: the hero's day, the rooms by kind and the solution on the camp

The plate on How it works that listed the timetable's events became a
recording of a day with the controls left alone, played by the port and
drawn on the whole camp beside the game's window. The Map tab's room
buttons were grouped by kind, each with its picture, with the way in
marked on the camp. The Solution tab gained the route on the camp.

The route was played read by read through the Kempston interface, which
corrected the page twice: in the tunnel the hero crawls backwards when
pushed back the way he came and the opening ignores him until he turns
round, and one guard never leaves the yard. The recording is
`port/test/solution-route.json`, and `test_solution.js` replays it to the
end screen. Working out each room's way in found that rooms 6, 26 and 27
can never be entered.
