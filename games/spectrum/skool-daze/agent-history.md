# Skool Daze — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 12 December 2026: the run to Platinum (claude-opus-5-5)

**Setup and orientation.** One session in a hosted Linux container,
Aaron's standing yes to every question at the start (web lookup, the
pull request, kit-ask issues). ZEsarUX 13.0 passed 47 of the kit's 50
emulator checks. The TOSEC tape has a turbo block; the emulator plays it
as sound (`--realtape`), and the game first runs its own code at `$6900`
after a 26-byte hand-over stub at `$5EE0` that moves the loaded blocks
into place (`orientation.md`). A breakpoint armed from power-on slowed
the emulator so much that one long `run` outlived the client's socket
timeout; stopping first at the loader (`$802F`) and arming the
hand-over breakpoint then fixed it.

**Coverage.** Annotated in a SkoolKit control file (`work/skool-daze.ctl`)
to 100 %, exported with `symbols_export.py --ctl`. The skool map shares
pages `$98-$AC` with the characters' buffers (offsets `$60-$7F`): a
character's row is a page number, which is why the comments speak of
rows as `$9B` or `$A9`. The ROM's system variables,
the BASIC stub and the stack (`$5C00-$5EDF`) and the variables page
`$7F00-$7FFF` are excluded with reasons in `game.json`.

**Verify.** The sample (seed 20261212, 65 comments) was checked by a cold
second session of the same model: 10 wrong, 15.4 %, over the mark. The
worst was a GOTO route read as starting from the bottom floor, and the
walls at columns `$26` and `$39` taken for staircases. All 10 were fixed;
an audit is recommended (`facts.md`, "The listing's error rate").

**The port.** All 339 routines and entry points written again in
JavaScript (`port/src/`), each checked against the game's code on its
own, then the whole main loop in lockstep from 136 saved moments of play.
Porting found 26 more comments wrong in a detail, among them those on
the bell (`$6752`, whose count takes L from its caller), the signal test
(`$631E`), the nearest floor (`$6E96`), the nearest blackboard
(`$7128`), standing on a boy (`$F5AB`) and the teacher's second look for
Eric (`$7C97`) (`accuracy`, step `play`). Two things cost
time:

- **Pacing.** The port executes no instructions, so each stretch of code
  is priced from the game (`port/cost.json`). The bell, the tunes and the
  lines box run in contended RAM below `$8000`; priced without contention
  they ran too fast. Measured on the kit's Spectrum, a
  stretch of them takes 1.518 (lines 1.365) times its uncontended
  T-states while the picture is drawn, and the page now applies that.
  Over two games the page's clock stayed within 0.04 % and 0.19 %.
- **The walk and run test.** `test_play.js` first counted columns moved in
  60 frames with P held, and with CAPS SHIFT and P. It failed with both
  at 4 columns: the ROM's key repeat (a delay of 15 frames, then a key
  every 5) beats against Eric's 9- or 4-pass move timer, and a bell in
  the window freezes the frame count. Counting passes per column over
  three columns, after the first move, separates them: 18.0 walking, 7.7
  running.

**The special playtimes.** They never come up in the demonstration
(`special_playtime` runs only in a game). Each was reached on the game's
own code by letting the demonstration run a different number of passes
before SPACE (60 gave mumps, 62 Einstein, 200 the pea-shooter), then
holding U after the story. The consequences in `facts.md` ("Live tests")
come from those runs, and the six screens on Discoveries from the same
runs (`reference/story-*.png`).

**The pages.** How it works, Discoveries, Graphics and Map (`levels.html`,
`"levels_tab": "Map"`), and the Play tab built from the port. Sounds on
the pages are recordings of the game's routines on the kit's machine,
held edge for edge by `test_pages.js`, which also holds every byte block a
page carries to the listing.

## The reader review

Reader: a fresh `claude-opus-5-5` session, started as a subagent with
`kit/skills/core/75-review/reader.md` as its brief; its report is in
`work/reports/reader-review.md` (17 findings that fail a reader, 11 hard
sentences, 7 findings missing from the leads, 5 leads cut short, 10 of
taste).

Fixed:

- The pea-shooter story button threw: the page carried the story bytes
  to `$FFE7` and the story runs to `$FFFC`. The block now carries the
  whole page, and `pages-browser.js` presses every button of every widget
  on all five pages at 1200 and 390 px.
- The bell is 4,601 toggles and about 2.86 seconds, not 4,352 and 2.7:
  `record-sounds.js` now sets L to `$F9` as `next_lesson` leaves it. The
  heading says what the player sees instead of a length.
- Mr Creak's letter works in phase 1 as well as 2 (`creak_check_due`
  `$F8F6`): How it works and Discoveries now say so, and `facts.md`.
- "The lower 16 KB" is the ROM: now "the first 16 KB of RAM". "A fifth
  lower" is now "a musical fifth lower (the frequency falls by about a
  third)".
- How Eric reaches each floor's shields was missing. Traced in the port's
  code: a plain jump reaches the top floor's row, a jump from a
  knocked-down boy's back the middle floor's, and only a pellet rising
  off a teacher lying on the floor the bottom floor's, on its fourth and
  last rise. The reader's reading was right; the inlay says the same
  three ways. Now on How it works and the Map.
- The jump bug lands in `eric_jumping`'s last instruction, the `JR NZ` at
  `$F561`, then runs into `eric_on_a_boy`: Discoveries, `facts.md` and the
  listing comment at `$EAEB` corrected. Three more listing comments
  corrected: `wait_for_u` (`$F778`) and `$6AD9` said U answered a teacher
  or the safe, where it answers little boy 10's story; `next_lesson`
  (`$66E6`) tied the special playtimes to the flashing shields, where any
  phase of a game will do.
- The sixteen lines reasons now say what earns each, and "sees" is
  defined (`teacher_sees` `$6E3C`). The standfirst counts eighteen boys
  and teachers. "Three phases" in The game now matches the game's phases.
- The timetable widget gives columns and signals in decimal with the
  room named, explains its colours, and labels the Revision Library
  periods as one room.
- Discoveries: what Eric can do in a story (hold off the ending until
  the bell; a pellet stops a character's list while he lies knocked
  down); the pellet's reach (safe within 5 columns, 6 to 12 not); Mr
  Withit's capitals table beside the other two; the "oor" field's facts;
  the teachers' board titles; the jumps into an instruction the game
  makes on purpose.
- Graphics: picture 6 of the boys is "sitting on the floor". Map: a layer
  for where Eric can write, chairs drawn larger, room columns as ranges,
  and why boys sit facing left. How it works: Eric must write on a clean
  board, and where the boards are.
- Captions that described the recording or checking are cut, on How it
  works and Play; the checking stays in `facts.md`. "school", "staff
  room", "falling note" and "sweep" now read "skool", "staffroom" and
  "falling whistle" for the jump.

Declined, one line each:

- C6, the battles "otherwise in date order": they are not (Waterloo 1815
  comes before Borodino 1812, and Gettysburg 1863 before Balaclava 1854),
  so the page states only the twelve-byte field and the "oor".
- E3, the bell's waveform is a solid bar: at 4,601 toggles in one strip
  of 960 pixels any drawing is; the widget's text gives the count.
- E5, the timetable's 64 buttons fill a phone's screen: a layout change
  for a later pass, noted in `TODO.md`.
- E10, the floating Contents button covers the Play screen on a phone:
  the site's template, filed as a maintainer ask.
- C1, running in corridors earns no lines: kept as a lead. The inlay
  panels in `reference/` do not say it, the instructions page could not be
  fetched again on 12 December 2026, and the page would have to quote it.
- C3 and C4 (the nearest boy takes the blame; Angelface punches only
  little boys 1 to 7): listing comments not tried in play; leads in
  `TODO.md`.
- Eric's picture 4 keeps no label: the code that would set it was not
  found, and a guessed name would be worse than none.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
