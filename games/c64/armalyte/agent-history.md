# Armalyte — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 7 October 2026: the Silver run

One agent did the work, from 13:23 to about 18:00 UTC, with a checker
agent for each of the two comment samples in `60-verify`. Aaron Bell
(`air`) asked for the run and answered `kit/START.md`'s questions:
Silver, the disk from archive.org, web lookup yes, the pull request and
issues by the agent, one agent.

### Setting up and orienting

- The environment already set the commit identity (`GIT_AUTHOR_NAME`,
  `GIT_AUTHOR_EMAIL` and the committer pair) to Aaron as
  `air@users.noreply.github.com`. Those variables override `git config`,
  so setting the address in the clone alone did nothing; every commit
  passes the `18724+air@users.noreply.github.com` form in the
  environment instead, which is the form his commits on `main` use.
- I asked the identity question as "what name should the commits show",
  copying `START.md`'s line about asking for a login and a name. Aaron
  pointed out that the step's point is to make sure the commits are the
  contributor's, which here meant showing the identity the environment
  had set and asking for a yes (`kit-feedback.md`, Maintainer asks).
- Both disk sides came from the C64 Preservation Project collection on
  the Internet Archive. Side 1 boots to a disk menu, the engine unpacks
  to `$0400-$FFFF` with the KERNAL banked out, and side 2 holds eight
  level files and the ending, each packed and loading at `$0801`.

### Finding what each load writes

- The first plan was to fill memory with `$AA`, run a level load, fill
  with `$55`, run it again, and compare. Both loads hung: the snapshot I
  started from had been saved without the drive's state, so the game's
  fast loader, whose drive-side code lives in the 1541's memory, had
  nothing to talk to. Reattaching side 2 did not help. Snapshots saved
  partway through the boot cannot continue a load; the loads had to run
  in one session from a hard reset, which is how the hand-over snapshot
  of every part was then made.
- Instead of filling in VICE, I ran each level file's own unpacker in
  `kit/c64/cpu6502.js` from the snapshot, with the two fills, and
  compared what it wrote: `$0200-$8000`, `$9700-$98FF` and `$D000-$D6FF`
  (RAM under the I/O chips), with a mover at `$9680` then copying parts
  of it into place. The simulated level 1 matched the real snapshot.
- A simulated long run of play (to record which code runs) stopped
  taking interrupts. A lost life restarts the level from inside the
  interrupt and resets the stack, so the simulator's interrupt, which
  ran each handler to its RTI, never returned. Taking interrupts the way
  the processor does, by pushing and jumping, fixed it.
- A run with the infinite-lives poke froze after a few seconds: the
  anti-cheat check banks the KERNAL ROM in over the engine when the
  `DEC` that takes a life has been changed. That became a fact and a
  page section.

### Annotating

- The engine was traced from its entry points and the routines the
  executed-address maps of every level showed, and annotated in level
  1's disassembler session; `symbols_export.py --from` copies the
  engine's part out of it. The level data was annotated by a script that
  decodes each level's tables (map, tiles, waves, paths, script, bosses)
  and writes one comment per entry, so a mistake in one of its templates
  is repeated in all eight levels.
- The two boss tables had their names swapped in all eight levels: the
  table I called the mid-boss's was the end boss's. Found while writing
  the facts, by reading where `level_script` indexes them. Renaming two
  labels into each other's names needs a temporary name first, or the
  disassembler refuses the duplicate.
- The script's stop times were described in units of six frames. A live
  run of level 1 to its end, with no input, showed the bosses blow up
  on a timer and the stops last eight times longer: the script runs once
  a scroll step of eight frames, so a unit is six steps, 48 frames. The
  template was corrected and every level regenerated.
- Each level's sixteen spare bytes hold a message padded with spaces
  and `$FE`; the template wrote the same padding for every level, and
  level 3's has four `$FE`. It now counts them.
- `$DD0D` appeared in the engine's register census, but only the ending
  reads it.

### Verifying

- The generators were described everywhere (listing, facts, features)
  as ticking every 60, 50, 40, 30 or 18 frames. A live check had
  measured "about 460 frames" for the 480 predicted for eight ticks with
  no generators, and the gap was let go. Writing the energy widget meant
  reading the routine again: it compares the counter with the table
  value and ticks on `BCS`, so the counter runs from 0 to the value and
  a tick comes every value + 1 frames: 61, 51, 41, 31, 19. Measured
  live: ticks at 61 and 122 frames, and 19 and 38 with four generators.
  Eight ticks are 488 frames.
- The first independent check, of 80 comments (seed 20261007), found 13
  wrong: 5 of the 60 written by hand and 8 of the 20 written by the
  level script, all eight from the path template. The common cause was
  rate. The main loop (`$A1A0`) runs the enemy paths and wave spawning
  when `$68` is 0 and the animation and the pod checks when it is 1, and
  the interrupt flips `$68` every frame. So the path steps, the
  animation, the anti-cheat check and the pod checks each run every
  second frame (the pod checks every fourth for each ship), where the
  comments said every frame. I had read each routine and never the
  branch above the call. The whole listing was audited for the class by
  following every reader of `$68` (`opcodes.py --refs`), 16 engine
  comments and all 640 path comments were corrected, and a second
  sample was drawn from what was left.
- The other errors in that sample were details: objects 16-19, which I
  had called escorts, are the four enemy shots; the NMI vector in play
  is the RTI at `$A07B`; and the boss's break-up starts those four
  objects in their burst state.
- The second check, of 80 comments drawn after the corrections (seed
  20261008), found 5 wrong, all hand-written. Two came from one cause:
  I had read the title font's punctuation as ASCII, but `$2C` is a full
  stop, `$2D` a comma and `$2E` a colon, so the credits read "CREDITS:"
  and "PRODUCED BY:" and the default high-score name is "...". The
  near stars were the one reader of `$68` whose comment the first audit
  had left at "every frame". The others: the wipe in the front end's
  protection clears `$E000-$FFFF` and only one page at `$A000` and one
  at `$B000`, since only the first store's operand is stepped; the
  scoreboard sprites are not evenly spaced; and a table of colour-RAM
  places was called screen places.

### The page

- The level browser first opened at column 0, which is empty space in
  every level, and levels 4 and 7 stayed black at every column. They
  have no scenery: every map entry is tile 0 and tile 0 is blank. Level
  7 even carries level 1's tiles, byte for byte, which its map never
  uses. The page now says so on the canvas.
- The draft said that shooting a battery pod more than 32 times gave
  nothing more. The copy pass checked it against `pod_next_type` and
  found the opposite: the type wraps round, to 0 with forward fire's
  look, so for one round the pod looks like forward fire and gives only
  an unshot pod's invulnerability. The page, the notes and the listing
  say so now.
- `build.py` turned the disk image's file name in `orientation.md`,
  `armalyte_s1[thalamus_1988](pal)(!).g64`, into a link to "pal" on the
  About tab, because its link markup ran inside code spans. Fixed in
  `build.py`, with a test.

## 7 October 2026: the music

The Silver run annotated the music driver and left the player to
`TODO.md`. Aaron Bell (`air`) asked for it the same evening, and for the
kit to require one: `70-minisite` and the Silver row of `AGENTS.md` now
say that a game with music gets a player for every tune it stores.

- The driver is short (`$C000-$C4B1`) and keeps all its state in its own
  page, so the port lays the engine's `$C000-$CFFF` out at its own
  addresses and the test compares the variables as well as the SID.
  The four tunes matched the game's code on the first run, every write
  in order.
- The random tunes found one difference: a track made of commands alone,
  a fade and then the restart, restarts onto pattern `$FF` and reads
  that pattern's address from past the table, out of memory the port
  does not hold. No tune has such a track, so the random tracks now end
  on a pattern, and the port's comment says so.
- The first draft of the page said that instruments 1 and 2 fall in
  pitch. Their arpeggio sets the frequency from the note table every
  frame before the fall lowers it, so they sit one step of the high
  byte below the pair instead; only instrument 5, with no arpeggio,
  falls.

## 7 October 2026: Walker's Warbles

Aaron Bell asked what the disk menu's third entry was, having read that
the Silver run had not followed it. It is a music demo of Martin
Walker's, and because a part folder with no analysis holds the whole
game at Bronze, and because the kit's new rule gives every tune a
button, it was worked through to 100 % coverage and a player of its own
(`parts/warbles`, section 16).

- It is not a file: `c1541 -extract` on side 1 writes three files and
  none of them is this. What loads it is the menu's own loader, and
  that was not traced; the "DEMO LOADER" string left at `$9FF5` is
  tempting and proves nothing. The KERNAL's file-name pointer, checked
  while the demo ran, gave a length of 8 and an address whose bytes the
  unpacking had already cleared, so it does not corroborate the name
  either. Both facts files say the route is not known rather than
  guessing it.
- The demo is not loaded over the engine, so `part.json` has no `"over"`
  and the part is its own 64 KB. Coverage then started at 97.1 %
  because the template's defaults assume a game's layout: the screen at
  `$0400` was undescribed (no `video.screen`), the ledger's own "start"
  label spanned 197 bytes of the KERNAL's zero page, and the program's
  real entry at `$1825` could not be called `start` because the name was
  taken. Excluding `$0000-$03FF` with carve-outs for the four zero-page
  bytes the demo uses, `$0291` and the KERNAL's IRQ vector fixed it.
- The driver turned out to be the game's own, two years earlier: set
  side by side instruction for instruction, the two differ only in
  addresses except where `parts/warbles/facts.md` lists. The tie bit is
  the interesting difference. Armalyte's driver ties a note to the one
  before it; this one ties it to the one after, which it manages by
  reading the previous note's stored byte before overwriting it. Both
  read the same byte in the same place; which note the bit belongs to is
  a matter of which way round you read the loop.
- Its test (`tests/warbles.js`) left three instructions unrun after the
  sixteen tunes and 200 random tunes: the path a relative arpeggio
  takes, which none of the demo's 32 instruments uses. Randomising all
  32 instruments as well as the tracks and patterns reached them, and
  the test says why it does that.
- Both players then broke: each port declares `createDriver` at the top
  of the page's one script, so the second hoisted over the first and the
  game's player showed an empty track. Each port now stands in a block
  of its own. The Chromium check found it; nothing in the tests would
  have.
- The demo's screen claims 2.5k for a tune of several minutes and 26
  raster lines of interrupt time. Both check out: the longest tune packs
  into 2,342 bytes with its driver and tables, and the demo's own gauge
  read 17 to 19 lines most of the time and reached 27.
- The harness fell back part way through this stretch. Asked directly,
  the session reports its configured and current model as
  `claude-opus-5-5[1m]`, which is proven, and the model that served its
  latest turn as `claude-opus-5`, which is not. A fallback is per turn,
  so which turns of the curio's coverage and verify it covered cannot be
  told from here. What the kit should do about a fallback nobody was
  told about is a maintainer's decision, not a run's, so it was put to
  Aaron Bell. He decided that the run stays recorded as
  `claude-opus-5-5[1m]`, since that model did the work, and `game.json`
  is unchanged.

## 28 October 2026: the bosses

- Aaron Bell asked for a section on the bosses. The page had only their
  timers, hits and payouts (section 5), so section 4 was added: a viewer
  that runs any of the fifteen fights, with what each boss does.
- The fight is the engine's boss routines written again in JavaScript.
  `test_bosses.js` runs them beside the engine's own code in the kit's
  6502 simulator, four runs a boss, and compares every object table each
  frame. Then the viewer's whole run was compared with fifteen fights
  recorded in VICE, object by object, and its pictures with the
  emulator's screens (99 % of pixels, 98.9 % at worst; the rest is
  mostly the stars, which the viewer does not draw).
- Writing the port corrected three notes. `enemies_space_out` (`$AA64`)
  tests only the enemies' shots; the note said any enemy moving up or
  down. `enemies_fire` (`$A664`) takes the highest-numbered object that
  may fire and never object 0, and modes 0 and 1 fire at a target above
  and below, not level with it. `boss_spawn` (`$AD89`) releases only on
  the core's marked path steps. The listing comments and `facts.md` were
  corrected in place.
- One recording meant for the level 8 end boss was the second
  mid-level fight, at tile column 242, which the jump to column 241 had
  landed just before, and its scenery was stale. Poking the tile column
  leaves the screen's ring buffer (42 character columns, about eight
  tile columns) holding the old map, so a fight that starts within about
  nine tile columns of the jump shows the wrong scenery. Jumping to ten
  columns before each fight fixed both.
- Three things were tried live by writing fire characters on the screen
  in a fight: a released enemy ignores them, a super weapon's character
  counts one hit on a boss part and is wiped, and the core ignores hits
  while a guard lives.

## 3 November 2026: the Graphics tab

- Aaron Bell asked for Graphics tabs on the older pages that no
  contributor had shaped. `graphics.html` draws every sprite of a chosen
  level from the level's listing: the ships, the drone, the pods, every
  enemy run of frames in each colour its types give it, the enemy shots,
  each boss's parts, the bursts and the players' fire characters, each
  stepped as `objects_animate` (`$F022`), `ship1_bank` (`$F407`),
  `drone_spin` (`$9F0E`), `ship1_invulnerable` (`$EA77`) and the ship's
  explosion table (`$EA18`) step them. A sheet of all 192 frames marks
  what uses each one.
- Building the sheet corrected two sets of notes. The routine at `$9F0E`
  was called a colour pulse: it steps the drone's sprite frame (`$07`
  goes into sprite 1's pointer at `$E4E7`), through `$0F`-`$15` and then
  `$0E`, so the drone turns; its colour is set once to 5. It is now
  `drone_spin`, and the level files' notes on frames `$0E`-`$15` say so.
  The level files' notes also called the enemy shots' frames (types 3
  and 4) and the frames of the enemies a boss lets loose "not used by
  this level's objects"; every level's notes now name them. The frames
  nothing shows are `$2A`-`$2D` on levels 1, 2 and 4-7 (`$2B`-`$2D` on
  level 3, `$2B` and `$44` on level 8), `$89` on level 7, and runs at the
  end of the banks of levels 4, 6 and 7, most of them blank.
- air then asked for what How it works and the Graphics tab said twice to
  be said once. The Graphics tab's screen section repeated How it works'
  Sprites section on the multiplexer almost word for word; it now links
  to that section and to Weapons instead. How it works drew nothing the
  Graphics tab draws.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
