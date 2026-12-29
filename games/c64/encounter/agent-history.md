# Encounter — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 2026-09-20, session 1 (Claude Fable 5.1), Silver run

- Installed vice-mcp v3.11.0 (GUI) and regenerator2000 0.9.20 under
  tools/. The MCP server was not registered in the agent session because
  it started after the session, so everything went through
  `kit/c64/vice.py` and `kit/c64/r2000.py`.
- Orientation: autostart, F7 held 2.5 s, play snapshot. Reloading the
  play snapshot through `vice_snapshot_load` came back corrupt ($01=$37,
  CPU in the KERNAL scroll routine); re-autostarting was the fix.
- The first screenshot's enemy counter was read as E11; decoding the
  wide font showed it was E15. Screenshots of a stylised font are not
  evidence; the alphabet table is.
- The prior-art repository (air/encounter-eng) was consulted for hints
  only. Its packer identification (CardCruncher) was not re-verified;
  its +$3000 relocation and $9C00 init were confirmed with checkpoints.
- The $7000 block was first labelled a second character set; the sprite
  pointers showed it also stores sprite images, and the view rows only
  use codes $00 and $FF from it.
- Coverage burn-down split across six sub-agents on disjoint ranges
  (code $9C00-$AA6F, $AA70-$B0FF, $B100-$B4FF, $B500-$B8E0, $B8E1-$BFFF;
  data $1400-$17FF, $4000-$9BFF), each with its own annotations log.
- Agent 3 corrected my reading of `$D018` = $8E: it selects the charset
  at $7800, not $7000. The "second character set" at $7000 became sprite
  storage, and the view turned out to use dynamically built characters
  at $4000-$5FFF, which I had taken for runtime scratch.
- I first excluded $1800-$3FFF from coverage as an unused copy; the
  shape-pointer tables at $9600/$9700 pointed straight into it. The 224
  shape scripts live at $1E00-$3EEB and were labelled per script.
- The emulator's keyboard-matrix tool reports SPACE as row 7 column 4
  but the game never saw it; the key-press tool did. Two rounds of
  "the pause does not work" were the tool, not the game.
- A stopping checkpoint reported registers that did not belong to the
  checkpoint (A = 0 at the pause check); hit counts were the instrument
  that worked, as the kit says.
- Verify: the demo played for four minutes with hit counters on every
  mechanic routine and the raster stage as control. Poking the enemy
  count to 1 made it open the gate and fly the warp, which settled the
  shield award and the warp path live. The NTSC test hung the machine at
  $DBE8 as the code predicted.
- Minisite: the frame was rendered in Python first and compared with the
  screenshot before the JavaScript was written. The fire-script widget
  showed garbage until the stepper at $A97A was read again: the script
  starts one byte after the offset.
- Retro: four kit edits, changelog 0.0.7.

## 2026-09-23, session 2 (Claude Opus 5.5), minisite work with the contributor

- The character viewer in section 03 looked like noise. The frame's 15
  characters sit 32 codes apart ($05 += $20), and every other code in
  $4000-$47FF still holds the load image of the shape scripts ($4000 + n
  = script byte $2000 + n, all 1,900 bytes). A Python port of $AD76 then
  rebuilt rows 2-9 and all 15 characters of the snapshot byte for byte
  from four objects found by search; the page now runs the same port.
  The yellow disc in the frame is a shot (family 1, size 0, texture 2),
  not the saucer's arrival flash the page copy named.
- For the top-down replays the object table was recorded from a running
  game once per pass at $A04C (work/record.py), with saucer types forced
  at $A441 and a missile forced through $33. Ports of $B5A1, $B6A2/$B729,
  the bounce at $AC86 and the four saucer handlers were checked against
  every recorded pass (work/verify_moves.py). Two readings of the code
  turned out wrong: the missile weaves while far and flies straight
  when near (the listing had it the other way), and $44 is the saucer's
  move timer, not a pause. The bounce geometry, noted as not worked out,
  fitted all recorded bounces first time.
- Hit counts over whole frames showed the main loop takes two frames a
  pass (500 passes in 1,000 frames). Session 1 had written "frames" for
  every count kept in the loop; facts.md now says passes.
- Recording traps: vice_autostart does not resume a paused machine, and
  a title screen left alone starts the attract demo within seconds, so
  a "game" started too late was the demo ($71 = $10, $68C8 = $20).
  The missile run ended in a game over after five hits and carried on
  into the demo; the clip is cut at pass 520.

## 2026-10-22, typed data no label reached (Claude Opus 5.5)

- #455 made the ledger count typed data that no label reaches, and the
  listing then left out `$8004`-`$800F` (#479): the CBM80 signature
  and seven spare zeros. A comment at `$8004` now owns them.
- The snapshots were remade by `orientation.md`'s route, and this time
  with the hand-over, `work/entry.vsf` at `$9C00`, which the run had
  not made. Against it `listing.py` found the depacked image's own
  screen at `$6000`: the status row and the console were already in
  place before the game's first instruction. A store checkpoint from
  the hand-over through the title and 45 seconds of level 1 counted no
  writes to the console rows, row 1 or the 16 spare bytes, 36 to row 0
  (the digits), and 305,819 to the view rows. So rows 0-1 and 18-24 are
  counted under `coverage.include`, the view rows and the KERNAL's
  screen at `$0400` are excluded, and the comments that called the
  console "runtime" and the templates at `$8120`-`$825F` a possible
  copy source are corrected: no code reads the templates.
- Two older gaps closed on the way: `s_6A1A`, the seventh hook stub,
  had no comment, and two others called it unreferenced, though `$AB9A`
  calls it; and `$ABEA`-`$ABEC`, a stray `JMP $0000` after a `JMP`, had
  no type.
- The status row's last field is the shields, `S4`, not a countdown
  `54`; `orientation.md` is corrected. The play snapshot has 17
  enemies, so the run-time variables differ from the old listing in 48
  bytes; no comment quoted their values.

## 2026-10-30, the sound section rebuilt (Claude Opus 5.5)

- The contributor reported that section 10's "voice 1 loop" did not sound
  like the game, that it did not use the site's player, and that most of
  the game's sounds were missing. The old player played the raw bytes of
  `$80C8` and `$80A0` as square and triangle tones; the engine is noise,
  and only the bytes from index `$93` are ever read.
- Every SID write was traced in VICE on 30 October 2026, playing a copy
  of the 1984 disk (a G64 from the C64 Preservation Project), whose 1158
  bytes the page's pieces run and read match the listing's byte for byte.
  The warp was recorded with the death check at `$AADC` patched out, so
  that the whole warp ran. From those traces each sound's pieces of code
  and the frames between the main loop's passes were taken; the page runs
  the pieces on the kit's 6502, and `test_sound.js` holds them to the
  whole listing.
- Corrected on the way, in symbols.json and facts.md: the warp's noise
  is `h*h + $100` from its progress, not random (`$A19E`); `$80A0` is a
  saucer's hum, a moving and a hovering loop, not the missile whine; the
  hum is not pitched from the range (`$A5F2`); the engine runs for any
  stick direction (`$A231`); the warp chord's top note is `$1121`.
- bounce.js and sid.js gained loops (a tune that repeats from a frame),
  and sid.js a ball line for noise, for the engine, the hums and the warp.

## 2026-11-02, Enemies and Levels tabs (Claude Opus 5.5)

- The contributor asked for the plain's replay higher up How it works,
  the enemies on a tab of their own with every saucer drawn in its
  flickering colours, each one shooting at the player from medium range
  as the game draws it, with its shot pattern on a map, the missile's
  pursuit traced while the player backs away and shoots, and the levels
  on a tab where the view can be turned.
- The pictures are the game's own: enemies.html and levels.html carry
  the view routines ($B920, $B9A5, $B1A1, $B77F, $B829, $B868, $B1EC)
  and the bytes they read, and run them on the kit's 6502 for each pass
  of a recording. The recordings are made by test_enemies.js, which runs
  the whole game from listing.json on kit/c64/machine.js with a scripted
  stick, so they are the same on every machine; the test makes them
  again and holds every recorded frame to the page's drawing.
- The test first flagged the scenery sprites as one pass late. They were
  not: the main loop places them at $A18B, after the frame the test
  captured at $A10F, and before the frame is shown. The capture moved.
- Found on the way: all sixteen saucer types are one shape ($42) in
  eight colour pairs; the level digit reads L1 until the first enemy is
  set up; the routines read $3EED, a byte the listing does not hold.
  facts.md has each.

## 2026-11-03, Enemies tab follow-ups (Claude Opus 5.5)

- Types 5 and 11 burst at point blank in their recordings: the stick
  closed to range code $C8 and the saucers wandered closer still, so
  the fan of 16 shots left from 11 units and hit within four passes.
  Their stick now holds the saucer between range codes $D8 and $DE,
  and the bursts leave from about 50 units. The game is unchanged.
- The Rules section was folded into the sections it belongs to. Moving
  its line on when a saucer gives up showed that "24 periods without a
  kill or a shot" was not what the code does: $58 counts 256-frame
  periods and is cleared by the level reset ($9FD4, also after a
  death), a kill, a missile's spawn, the warp and leaving the pause;
  firing does not touch it. facts.md and the page say so. The listing
  comment at $B45F still says $58 is never read; it is read at $A387,
  $A5F2 and $A78E.

## 2026-11-03, Play tab (Claude Opus 5.5)

- The contributor asked for a Play tab. The port is in port/src: every
  routine of the game written again in JavaScript, the title, the
  demonstration, play, the stargates and warps, the game over, the
  seven raster interrupts and the sound. port/test/lockstep.js runs it
  beside the game's code from listing.json on kit/c64/machine.js: five
  sessions (the title left cold, the demonstration, a warp, level 8, a
  game over) of 3,000 passes each, every byte the same at every
  checkpoint. port/test/t-irq.js holds each interrupt's writes to the
  cycle of its line, 11,889 of them.
- The page's pacing is a cost model (port/cost.json) fitted on the
  machine's timings of each stretch between checkpoints, with the busy
  loops' own cycles taken out first; on sessions it was not fitted on
  a pass costs what the game's does within 0.5 % on average. The
  interrupts are counted exactly, not fitted.
- The kit machine booted with $D011 at 0, which left the title blank:
  the game, run from BASIC, never sets it before play. lib.boot sets
  $1B. kit/c64/lockstep.js now accepts a raster wait's exit on the line
  of the game's last read of the raster, when an interrupt comes
  between the read and the exit.
- test_play.js holds the published page beside the C64: the title and
  the demonstration's first 2,600 frames, three moments of a level 5
  game for 600 frames each, the keys, the pause, F1 and the interrupts.
- Corrected in the listing: the PAL check also stops a PAL machine
  after a game over whenever its first read lands on line 0 or 256,
  since the countdown leaves $FF at 0 (seen on the kit's C64 with the
  clock moved); $DBE8 is past the screen's 1,000 cells in colour RAM,
  not past colour RAM; the sprite parked at X 503 runs on into the left
  of the screen and collides there ($C0 is 8); the seven junk bytes
  shift $0111, in the stack page.

## 2026-12-12, Overview tab (Claude Opus 5.5)

- Aaron asked for Overview pages for Mercenary and Encounter, after a
  research pass on Paul Woakes and Novagen (sources read on 10 and 12
  December 2026). The old index.html moved unchanged to
  how-it-works.html, and every one of its section ids redirects there;
  the tests that read the page and the Discoveries link to the title
  screen follow it.
- The new index.html is the Overview: the game, how Woakes began it, the
  American release and the lost royalties, Novaload, the reception, the
  later versions, and a pointer to Discoveries. Each section names its
  sources. The quotes were checked against the scans of Zzap!64 issues 5
  and 11, ST Action's pages 43 and 44, The One issue 41, and the
  Mercenary Site's pages; the Synapse and Atlantis releases against
  Atarimania.
- Zzap!64's ratings box reads Lastability 87 % on the page scan; the
  archive's OCR text gives 97 %.
- The shield claims were checked in the listing: only $9F8B, $A927 and
  $ABDF write the shield digit, so the missed-gate path at $A552 leaves
  it alone, and the manual's "When the gate appears, an extra shield is
  awarded" matches $A91D, where Zzap!64's "for entering a higher level"
  does not.
- Not settled: whether the 1984 cassette's loader is the routine of the
  first tapes or the one Woakes spent a week extending; the year of the
  Atlantis reissue; Your Commodore's and Amiga Joker's scores, which
  only Wikipedia gives, were left out.

## Names in place of addresses (13 December 2026)

The pages now write a routine or a table by its label, and the build
links each one to the Source tab. Every label the pages use (86) was read
against its comment and, where the two disagreed, its code. 29 labels
were renamed in `symbols.json` and the listing rebuilt with
`listing.py --recomment` (TODO.md lists them for the disassembler
project):

- `sprite_noise_d0` to `sprite_noise_db` ($7400-$76FF) are not sprite
  frames. `read_joystick_or_demo` replays the attract demo through the
  pointer $72/$73, which the zero-page image ($8B72/$8B73) sets to
  $7400, and the bytes there read as (joystick byte, passes) records,
  383 of them and 3,966 passes, up to $76FD. facts.md already said the
  demo script is at $7400; the listing's comment called the same bytes
  noise sprites. They are now `demo_stick_script` and
  `demo_stick_script_2` to `_12`, and facts.md's sprite list leaves them
  out.
- `missile_param_40_by_difficulty` is `missile_weave_ranges`: $40 is the
  range code at or above which `state_homing_missile` weaves the missile
  ($A84C, `cmp zpa_40; bcc`), as the Enemies tab says. The comment had
  it as unknown.
- The others now say what the data is in a sentence: `shields_digit`,
  `aim_chance` and `aim_chance_default`, `saucer_points`,
  `missile_points`, `enemies_left`, `saucer_colours`, `missile_speeds`,
  `scene_records`, `warp_top_speeds`, `edge_and_masks`,
  `edge_or_patterns`, `range_to_size_step`, `engine_pitch_loop`,
  `engine_loop_starts`, `hum_pitch_loops`.

Labels the port uses as function names (`finish_frame_mirror_ground`,
`pal_check_loop`, `player_move_reverse`, `player_blocked_bump`,
`irq_frame_counter_colour_flip`) kept their names, so the port and the
listing still match. 63 address chips became names; 73 stay, where the
sentence is about memory (the double-buffer layout, the title screen's
hidden rows, the colour RAM address the NTSC machine parks at), gives a
sound value rather than an address ($1414, $0800), or points inside a
routine.

## 29 December 2026: the Sound tab

The sound effects and the loading sound moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
