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

## 21 December 2026: the Overview rebuilt to the Overview rules

The Overview (`index.html`) was rebuilt to `kit/skills/core/70-minisite/overview.md`.
The old page rested on Wikipedia, C64-Wiki, MobyGames and Lemon64; every score,
date and quotation now comes from a magazine scan on the Internet Archive,
read off the page image and linked to that page: Zzap!64's preview of November
1987 (pages 143 and 145, a profile of Walker), its review in issue 34 (page 69),
Walker's own "Walker's Way" in issue 36 (page 50), Commodore User 53's review
(page 49) and Walker's player's guide in the same issue (page 100), Power Play's
review (page 28), ACE 13's 100 top games (page 52) and Zzap!64 73's budget review.
`scan_find.py` found each page; the text layer of Zzap!64 34's first scan was too
garbled to match, and the 600 dpi copy of the issue was used instead.

Corrections: Power Play's verdict was 6 out of 10, not 60 %; ACE first rated the
game 863 in issue 6, and issue 13 listed it in its 100 top games. The Wikipedia
facts with no primary source behind them (Thalamus's founding year, Fasoulas's
other two titles) left the page, and the credits for Robin Levy, Dan Phillips and
Paul Cooper now say they rest on MobyGames.

A new section sets five claims beside the code: the preview's 127 levels (there
are 128, and the last record ends in the processor's vectors), its parallax
starfields (four characters redrawn every frame), the review's three starcells a
level (one to four; 62 levels hold four, counted from byte +7 of each record),
Walker's keys 2, 3 and 4 (they work, and joystick port 1 presses them too), and
his Atari ST (the 64's text screen still holds an assembler's report for $0500).
Walker's guide on the bonus round was checked against `bonus_timer` and the code
at `$3894`: a round survived to the end of its time counts as won and gives the
craft.

## The Play tab (24 December 2026)

chunkypixel asked for a Play tab. No disk image was at hand and none was
needed: the listing's memory, started at `$190C` on the kit's C64, goes
through the title, play, starmaps, bonus rounds and the ending. The port was
written from the listing before anything ran beside the game.

**The shape of the program.** The interrupt flies the ship, moves the shots
and swaps the screens, while the main loop builds the world and polls flags,
10 to 17 times a frame once its work is done. The two share some fifty bytes,
listed in `port/src/core.js` (`IRQ_BYTES`), found by recording which bytes the
interrupt writes and the main program reads. Nearly every stretch draws a
random number too. The lockstep copies the machine to look ahead at each, so
260 frames took 21 seconds; run on to its next stop in place, it takes 2, with
the same 171,712 comparisons. That needs every turn of a waiting loop to be a
checkpoint.

**What the lockstep found in the port:** fire held at the start gives speed 2,
and the port had it the other way round; the ending's screen has five sets of
stars; a brick at column 0 writes to the chips' addresses, where nothing is
stored; and the ending leaves by the cold start from inside its interrupt, so
the first checkpoint had to come an instruction after the stack reset.

**A difference that was the game's.** On a bonus round, workers past the
eighth moved. The port was right by the comments and the game was not: the
register its loop counts in is changed by the routine that draws the workers
left (`facts.md`, "Bugs").

**The panel cut short.** With every byte the same at every checkpoint, the
lower panel showed two of its eight sprites. The interrupt sets them at line
240 for line 247, and the page charged its handler some 30 cycles too many.
The handlers that place sprites now count their own cycles.

**The listing.** 15 comments were wrong and corrected: `$1AF9`, `$2055`,
`$20AF`, `$243D`, `$285B`, `$802E`, `$957F`, `$2F86`, `$2DE3`, `$313C`, `$3C3F`,
`$3C61`, `$3F3F`, `$8769` and `$8EBD`. Six more were completed: `$2B9D`,
`$35B6`, `$3ED7`, `$305A`, `$2C43` and `$08FA`. How it works said
that a brick crumbles over five frames; it is six steps.

## The pages again (26 December 2026)

chunkypixel asked for every page but the Overview and the Play tab to be
brought up to the guidance on demonstrations. `mechanics.html` became
`how-it-works.html`.

**One engine for all of them.** The Play tab's port runs without its clock in
`port/page/lab.js`: the interrupt's routine four times a frame, then the main
loop's routines once each. It draws the whole world, or any part of it, where
the game shows 40 by 25 characters. The first whole-world pictures of all 128
levels, side by side, showed what the listing had not: the heart of level 75,
and sparkling gaps in the unbreakable walls of levels 30 and 86.

**An error on the published pages.** The Levels and Graphics tabs drew the
third colour the wrong way round, purple on ordinary levels and white on
darkcell ones. The listing's comment was right. A frame of level 1 on How it
works had shown the white all along; the level's picture beside it gave the
difference away.

**Darkcells** had been taken for a colour scheme. The characters they are laid
with are blank in the listing, and stay blank while a level runs.

**Wrong at first.** Level 128's third worker was going to be a secret about a
spoilt level; run with `$F8` and with 0 it flies the same path. The starmap's
fire did nothing in the first version, because the game reads it only while
the stick is held.
