# Delta — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 1 October 2026, one session

- **Boot.** The image is a Reflex crack. Getting to the game meant
  passing the crack's depacker, its intro (SPACE), and two unpacking
  layers relocated to `$0334` and `$0100`; the entry `$1770` came from
  reading the last layer's final `JMP`. The hand-over at `$1770` was
  chosen for the listing because play swaps graphics blocks between
  `$4C00` and `$F0E0`.
- **Web.** Every page fetch was refused by the session's network policy
  (403 from the proxy). Features were built from web-search summaries and
  the game's own screens.
- **Annotation** ran in one long stretch by region. One retyping batch
  marked `$2C4F`-`$3020` as unused and wiped real code; it was
  re-disassembled and relabelled (the bullet movers, `orbiter_draw`).
- **Names corrected late**: `$1240` was taken for frame lists and is the
  hit points; `$11AE` was taken for the shop and is the panel ship's spin;
  icon 6 was taken for a freeze and is the slow-down; the routines first
  called scenery hits are the weapons' hits, found by reading the screen.
  That last one came out of verifying: no `$D01F` read anywhere, so the
  question became how the game knows a shot hit.
- **Tune numbers.** `facts.md` first named the tunes from the values the
  callers store in `$117D` ($0C game over, $0D completion, 1 next
  player). The page's music player, built on the driver's own numbers,
  disagreed; `sfx_queue_service` does `DEY` before `set_tune`, so the
  request is the tune plus one. Facts were corrected (game over 11,
  completion 12, in play 0).
- **Extra life.** A draft of the page said every 100,000 points on the
  panel; the digit comments (`$11C1` is the panel's hundred-thousands)
  put it at every 10,000.
- **Minisite.** The music driver runs in the page as a 6502 interpreter
  over `$BC00`-`$CFFF`, checked register by register against the
  simulator. Stars, shot masks and the shop were ported and tested; the
  stage decoder was tested against the 32 banners. A flight-path viewer
  for the waves was started, but the trace recorded from `wave1_start`
  held no live enemies for 260 frames, and the viewer was left for later
  (`TODO.md`). The page's `.strip` class collided with the site
  stylesheet's and was renamed. The banner font drawing matched the
  screenshot pixel for pixel once the multicolour pairs were mapped
  (01 white, 10 grey, 11 dark grey).

## 2 October 2026, the page split

- At the contributor's request, the single page became five tabs after
  the Ghostbusters layout: Overview, The 32 stages, How it works, Music
  and sound, Discoveries, with the shared styles and widget code in
  `reference/delta-page.css` and `reference/delta-page.js`. New sections:
  the game, its makers and the copy studied (makers from web search
  summaries; page fetches were still refused), every stage in a table,
  the scenery rows, enemy fire, the sound effects, open questions.
- A section id equal to a widget's id (`music`) let the music player
  replace its whole section; the section was renamed.

## 4 October 2026, the attack waves tab

- The Attack waves section moved from How it works to a tab of its own,
  `waves.html`, in four sections.
- The `path_segments` comment said bit 7 of a segment's fourth byte
  mirrors the velocity list. The mover copies it to `$1219` at `$8369`
  (1 when set, X being 1 from `$8326`) and starts the form change at
  `$8449` only when `$1219` is not 0, so it is the change-form flag, as
  `facts.md` already said. The comment was corrected.

## 4 October 2026, the attack-wave player

- Chose to record the game's own wave code rather than port it: Delta runs
  from the hand-over in `kit/c64/machine.js`, starts on one press of fire,
  and plays its groups in the order VICE shows.
- With nobody playing, stage 1 never ended: its last group (`$0D`) is a
  boss with an escort that never leaves. The stand-in shots had to go in
  through a hook at `$9024`, because `enemies_flags_clear` wipes the hit
  flags each frame; had to skip exploding and final enemies, or each hit
  restarted the explosion; and had to set `$129D` as a weapon hit does,
  or the escort never exploded.
- VICE's runs from `wave1_start` restarted the wave list several times:
  the parked ship was rammed (VICE reports sprite collisions, the kit's
  machine does not). Both runs then got `$2C44` = 0 so collisions never
  hit the ship, plus the trainer's two patches. The snapshot `stage2_rows`
  turned out to hold stage 1's wave list under stage 2's banner, being
  made by forcing the stage clear, so stage 2 was played into in VICE.
- The enemy sprite pointers are at `$30` + slot (read by the multiplexer
  at `$2A99`), not at `$B8` or `$C6`, which are the scenery rows'.
- "Invisible" was checked across all 32 stages: the empty sprite `$9B`
  shows only for an enemy's first one to three frames and at the end of
  an explosion.

## 4 October 2026, stages 4-14 against VICE

- One VICE pass from `wave1_start` recorded stages 4-10 and saved a
  snapshot at each stage's first frame (`delta_stage04`-`delta_stage11`);
  stages 11-14 and 15-20 then started from those snapshots.
- Stage 7 first read as five groups different. VICE was one, then two,
  then three samples ahead of the machine: in heavy frames the raster
  interrupts run past line 228, the main loop misses its call at `$17D0`
  where both sides sample, and two game frames pass between samples. The
  enemies themselves matched once that was allowed for. `compare2.js`
  allows a skipped VICE sample and counts it (30 in stages 1-13, 27 of
  them in stage 9), and stops a group where the stand-in shots begin,
  since those start a fixed number of samples in.
- Stage 14 is the first real difference: in group `$32` two enemies leave
  the top edge on the same frames in both runs, but VICE frees them in
  the other order, a frame apart, so later enemies take other slots. Left
  off the page; recorded in `TODO.md`.
- Stages 15-20 from `delta_stage15`: 16, 17 and 18 matched. Stage 15
  differs only where the stand-in shots, timed in samples, left a
  different enemy alive between two runs of the same group. Stage 19's
  boss group repeats stage 14's symptom at the top edge, and stage 20 has
  an enemy entering on the right a frame apart; the VICE run's state had
  also drifted from the machine's since stage 14. 16-18 went on the page;
  14, 15, 19 and 20 stay off.

## 4-5 October 2026, stages 20-32

- Stages 20-32 ran in VICE from `delta_stage20`; the two-hour limit
  stopped the run in stage 31, and stages 30-32 ran again from
  `delta_stage30`. (The script also gained a stop for the wrap round after
  stage 32, and no longer re-saves the snapshot it starts from.)
- 21-24, 26-28 and 30-32 matched. Stage 20 failed exactly as in the run
  carried over from stage 14, so its difference is the stage's own, not
  drift. Stages 20, 25 and 29 each have an enemy entering on the right a
  frame apart; letting a group's start line up a sample either way did not
  make them match (the other slots then disagree), so the tolerance was
  taken out again.
- Stage 15, again: the blame on sample-timed stand-in shots was wrong
  (stage 15 has no skipped samples). The VICE script now times the shots
  in game frames from VICE's cycle stopwatch anyway, which is the right
  clock. The real difference was the shot group's last enemies, still
  exploding as the next group began, freed in a different order. The
  comparison now leaves those leftovers out, as it already leaves out
  everything after the shots begin; stage 15 then matched in both VICE
  runs, and no other stage's result changed.
- Stage 19 was not a timing difference. At the stage's first frame VICE's
  memory and the machine's differed in about 900 bytes, the random
  pointer `$8F` among them ($40 against $50): every VICE snapshot from
  stage 15 on descends from VICE's own play of stage 14. Writing the
  machine's memory into VICE at the stage's first sample crashed it, the
  stage banner's interrupt chain being half in RAM and half in the video
  chip; at `irq_band_first` (`$1888`) on the boss group's first frame it
  ran, once `$01` was put back to `$35` (the machine's image holds `$17`
  there, not the port). From that state VICE played the boss group
  exactly as recorded.
- Stages 14, 20 and 25 the same way: each matched from the machine's state
  (14 and 25 from their first group, 20 from list 210). Two of the
  injections first stopped at a `$1888` reached outside the raster
  interrupt (stack pointer 19 against 13), so `inject.py` now also waits
  for the machine's stack pointer. Stage 29 still differs from the
  machine's state: VICE drifts within list 90 and an enemy then enters a
  frame apart in another slot, so that one is a real timing difference.

## The enemies section (8 October 2026)

- Asked for one card per enemy on How it works, after Wizball's aliens.
  `work/page/enemies.py` builds `reference/enemies.json` from the wave
  recordings: a single-sprite enemy is keyed by its animation position
  (record byte 1 plus its first path segment's byte 2, into `$1300`),
  which agreed with the recorded frames for every enemy outside the three
  seven-sprite ones (records `$58`, `$68`, `$9A`-`$9D`), keyed by record.
  22 enemies; stage 29's wave list, read from `$B900`, adds none. The
  frames change every 4 frames in 80,364 of 81,534 changes recorded; the
  rest are path segments switching lists.
- Shapes come from the recordings, not the memory image: frames `$00`-`$02`
  and `$07` (at `$4000`) differ, the game rewriting them in play.
- The draft said enemy 1 flies the player's own ship, from the listing's
  notes on `$1300` and `$6700`. Stage 1's screenshot and the shapes
  themselves showed otherwise: `$A3`-`$A8` are a spinning ring, the
  enemies of list `$0B`, and the winged ship is `$A9`-`$AF`, list `$12`,
  which `ship_reset_position` gives sprite 0 (its note had called `$12` a
  colour). The four notes were corrected in `symbols.json` and the listing
  rebuilt from `work/entry.vsf`, which reproduces the earlier listing
  record for record.

## Typed data no label reached (22 October 2026)

#455 made the ledger count typed data that no label reaches, and the
listing then left out 282 bytes (#462). 128 of them, `$F4E0`-`$F55F`,
were block 9 of the logo/rock store, past the 1,024 bytes that
`store_logo_rocks` reaches; a line comment there describes it. The
other 154 already had comments and only needed the listing rebuilt.

The Reflex crack's `delta.prg` was not available to this session, so
the hand-over was remade from the C64 Preservation Project's G64 of the
Thalamus disk (`orientation.md`). It matched the listing in every byte
of code and data and differed in 1,014 bytes of variables and sprite
buffers. Those were written back from the earlier listing into a copy
of the snapshot, `work/entry.vsf`, so the rebuilt listing keeps every
byte it had and takes only the 282 new ones from the archived disk; the
unpatched snapshot is `work/entry-thalamus.vsf`.

## Tabs brought to the current layout (20 November 2026)

The tabs now follow the layout the other recent C64 games use:
Overview, Gameplay, Controls, Levels, Waves, Graphics, Music,
Discoveries. `mechanics.html` became `gameplay.html`, and its Controls
section became `controls.html`; `game.json` keeps both old addresses in
`redirects`. "The 32 stages" is now Levels, "The attack waves" Waves and
"Music and sound" Music. The new Graphics tab plays the 14 animation
lists at `$1300` and draws every other sprite shape as a still,
including both hazard stores. The game is one cracked file with no
loading picture, so the tab has none.

## The Overview rebuilt from the sources themselves (22 December 2026)

The October Overview rested on search summaries, because the network policy then refused every page. This session could read archive.org's scans, so the Overview was rebuilt to `kit/skills/core/70-minisite/overview.md`: the reviews in Commodore User 42, Zzap!64 24 and Computer and Video Games 66 and the Delta Patrol piece in Computer Gaming World 45 were read off the page images; Fasoulas's own account came from his 1987 Microhobby interview (issue 141, p. 4), Hubbard's from a 1998 e-mail interview, and his later career from Pelit. The Lemon64 user rating went, as a claim about the present.

Checking the magazines' claims against the code turned up something the first run had missed. Commodore User and Zzap!64 both said the weapons wear off, and the pages said only that they are lost when the ship dies. The table at `$0EFF` (the weapon levels `$0F00`-`$0F06`, indexed 1-7) is counted down by `anim_frames_update`; run in the kit's 6502 simulator from the listing's bytes, every weapon dropped a level after 4,096 to 24,576 frames. Commodore User's claim that flying past the shop loses the credits was traced the same way: after every shop the credits are paid out as points (`$368D`-`$36B7`, `shop_spend_step`). Both are now in `facts.md`, `features.md` and a new Gameplay section, `#wear`. Whether the icon flashes before a weapon wears off, as Commodore User said, was not settled: a run of `icons_update` alone showed no change in the icon's frame before the drop.

The Overview's two code sections moved out, as the rule asks: the rebuilt frame and its raster bands to Graphics `#screen`, and the Discoveries summary into the lead of the new "What was said" table; `game.json` redirects both old ids.

## The Play tab (23 December 2026)

The contributor asked for a Play tab and uploaded their image of the
Thalamus disk. The committed listing starts at `$1770` as it stands, so
the port was written from it alone, 296 routines in eight files, before
anything was run beside the game. The title and the demonstration matched
on the first run, and so did the first nine sessions of play.

**What the lockstep found** were two slips of the game's own that the port
had put right without knowing: the lost row distance at `$92FB` and the
flag read for the wrong enemy at `$92AA` (`facts.md`, Corner cases).

**The original crashed** in a session that forced purchases, with a read of
the BASIC ROM at `$8151`. Traced back, it was the credits wrapping below 0
after a game over in the shop, and it came again with only what a player
can do. A second crash in the same session was the session's own doing: it
had put the ship above the top of the play area, where its weapons are
drawn over `$43D4`.

**The picture.** The page's first frames differed from the C64's on one line
of the title, for a missing `NOP` in a delay, and because the page let the
video chip stop the processor in the middle of an instruction where the
kit's C64 stops it after.

**The disk.** Its programs are EORed with `$C7`. Undone, `GMA4` ran on the
kit's C64 from 2064 to `$1770` and left the same bytes wherever the listing
has code. No emulator was installed.

## The pages brought up to the newer guidance (26 December 2026)

The contributor asked for the Gameplay tab to become How it works, for
Levels and Waves to be one tab, and for more demonstrations. Sixteen now
run on the port. The wave player was moved as it was, without stage 29, as
they asked.

**One claim was wrong.** The pages said that the shield brings the bombs.
Counting them with each weapon owned showed that it is the orbiter.

**The random numbers** turned out to be a loop of eight, seen when their
walk was drawn as a picture.

**The crash** had been shown only with lives and credits set by hand. A
player written for the purpose, looking ahead 75 frames on the port, earned
the four credits with the joystick alone, and the C64 crashed. Most of its
games did not, which showed that the title has to stop a four-frame counter
at 0.

Dropped from Discoveries: the copy studied and the open question, which
About shows.

## Stage 29's attack waves (27 December 2026)

The contributor asked whether the port could give the one recording that was
missing, more accurately than playing the emulator again. It could: the port,
recorded in the same way, made the other 31 files again without a difference.

**Why stage 29 had differed from VICE.** The game's own code on the kit's C64,
now with the cycles the video chip takes, showed what VICE had shown: list 90
two samples short, and its last enemy in slot 6 instead of 7. The stand-in
shots were counted in turns of the main loop, and the loop misses two frames
there, so the shots began two frames late. Counted in frames of the picture,
every enemy of all 32 stages is the same.

**Two faults in the checking.** The first comparison counted stages from 0 and
began each group a frame late. Later, three stages differed by a frame because
a late turn of the main loop was written down twice.

**Started at stage 29**, the port brought two enemies in six frames late: the
wait between two enemies (`$1290`) was left over from the jump. Play leaves it
at 0.
