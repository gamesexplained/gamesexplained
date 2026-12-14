# Hunter's Moon — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

One run, on claude-opus-5-5, aiming at Silver, from Thalamus's own disk
image (`hunters_moonthalamus_1987pal.g64`).

- **Orientation.** The game is one Trilogic V2.9 packed file; its unpacker
  restores all of memory and returns to `$190C`, the cold start. The
  snapshot after that return is the listing's source. The disk's extras
  (a demo, four pictures) are separate programs the game never loads.
- **Annotation.** The engine (`$1900`-`$4426`), the module at `$8000` and
  the two sound drivers were read routine by routine. Two traps cost time:
  the reader looped on undecodable bytes until it got a single-byte
  fallback, and seeding code from the entry points retyped the data at
  `$0FC8`-`$1021` as code (`types.txt` re-applies the fix after any seed).
  Renames that lowered the tracked bytes needed `symbols_export.py --force`.
- **A wrong belief, corrected.** The start-level trick was first described
  as read at power-on. A live test showed the keys are read as the title
  returns to start a game; port 1 up gave level 10, right level 5. The
  comments and `facts.md` were fixed.
- **Sample.** 60 comments drawn (seed 31203), 7 wrong in a detail, all 7
  fixed together with the comments that repeated the same beliefs. The
  checker meant to run on claude-fable-5-2 was out of credit, so the check
  ran on the model that wrote the comments; the accuracy row says so.
- **Pages.** The How it works page runs the game's own sound drivers and
  the loopspace pattern on the kit's 6502. The Levels page builds every
  level's city with the game's own routines (`workers`, `cells_place`):
  the first try left the workers' counters as the listing's snapshot had
  them mid-play, and the cities came out wrong until the counters were set
  as the level's set-up sets them (`$378D`). Level 1's second city then matches the
  snapshot's map brick for brick; the first is half built, since the
  snapshot was taken a few seconds into play, after more steps.
- **Graphics.** The ship's four sprites draw in sprite-number order, lowest
  in front; drawn the other way the fourth layer (a light-blue disc) hid
  the ship.
- **Left out.** The disk's `HUNTER'S PIC` is a picture the menu offers, not
  a loading picture: the game loads with the menu's text on screen, so the
  Graphics tab has no loading-picture section.
- **Reader review** (claude-opus-5-5, `work/reports/reader.md`). Fixed:
  the level-128 dump showed zeros where the listing leaves `$FFFA` as a
  gap (the page now shows the six bytes the game writes) and named the
  record's turn periods as speeds; the enemy table's comment and the How
  it works prose said the new enemies start in the third system, where
  the bytes at `$827C` give ATTACKERS to the second (the disassembler was
  not running, so the comment was corrected in `symbols.json`,
  `listing.json` and the annotation batch, and needs re-applying in the
  project before the next export); the ending's moon was drawn in the
  wrong shared colours; the Levels page now marks the starcells and says
  why level 1's first city is half built; the 4-key start is marked as
  read from the code. Left, in `TODO.md`: pictures for the steering
  widget, the shot table, the enemies and the bonus rounds; labels on the
  character sheet; the gates drawn as their 3 by 3 block; the music
  driver's test player run on the page; the SID filter.

## After the pull request

The PR's sound check (`kit/c64/sid_check.js`) found the button "The level is
won" silent. That was true to the game: a won level asks only for effect `$16`
on voice 1 (`$3CD7`), and `$16` is noise with the gate off and an envelope of
zeros, so it cuts the voice and plays nothing. The button was removed, and the
page now says what `$16` does. The comments at `$2B9D`, `$3CD3` and `$802E`
called it a sound and were corrected. The message-box and pause-menu buttons
now ask for `$16` on voice 2 as well, as the game does (`$805A`, `$947D`).

The contributor then asked for four changes to the tabs. The How it works page
moved from `index.html` to `mechanics.html`, and `index.html` became an
Overview of the game, its release and its reception, researched on the web on
4 December 2026 (sources listed on the page). The Music and Sound sections
moved to a Music tab, `music.html`, and `test_sound.js` now reads the players
from there. A Controls tab, `controls.html`, lays out the controls from the
listing's comments on `read_input`, `steer`, `shots`, `title_controls`,
`starmap_choose`, `pause_menu`, `offduty` and the game-over screen.
`game.json` lists the tabs and sends the old `index.html#...` links on to the
sections' new pages. On the Graphics tab, a survey of the 128 level records
found that every level uses the one character set and a black background, and
differs in its colours: 27 sets of the two shared colours and the colour RAM
value, ten of the eleven level types (type 1 is never used), 11 flashing
cities and 19 darkcell levels. The characters plate now has a level picker and
a button for each colour set, and the gates plate marks the level's type.
