# Solomon's Key — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- C64-Wiki, "Solomon's Key", https://www.c64-wiki.com/wiki/Solomon's_Key,
  read 2026-12-21. The page mixes the U.S. Gold original (this image's
  release) with the later "Nostalgia" re-release; rows below say which
  they come from. Its screenshots were saved to `reference/wiki-*.png`.
- The game's own screens (title, attract cycle, bonus-items table), read
  live in the emulator 2026-12-21; captures in `reference/`.

The image is the Dominators crack of the U.S. Gold release: Probe
Software Ltd., published by U.S. Gold, 1987, music by David Whittaker
(C64-Wiki infobox; the title screen shows `(C) TECMO LTD 1986` and
`(C) PROBE SOFTWARE LTD 1987`).

## Features

| Feature | Status | Where |
|---|---|---|
| Single-screen rooms; one static screen per room | live | round 1 play, `reference/play-round1.png` |
| Objective: get the key, then reach the door to advance | open | key visible in round 1; the key→door transition not yet played through |
| Walk left/right (joystick port 2) | live | sprite walked ~60 px right and up a step in 40 frames (`work/cc-*.png`); also walked left through a dug gap (`work/rb-3-walkL.png`) |
| Jump (up, or up+direction) | open | wiki lists it; my mid-hold reads showed no Y change, but the player was under a ceiling — conditions not yet isolated |
| Conjure up / remove a block in the facing direction (fire) | live | reproduced from `work/fbtest` state: block left of the player removed, player walked into the gap (`work/rb-1…3*.png`); first session's `work/dig-*.bmp` show the same. Not reproduced from `play-round1.vsf`'s position — which blocks can be removed is open |
| Conjure/remove diagonally downwards (fire+down) | open | wiki lists it; not yet exercised |
| Not all blocks can be removed | open | wiki; StrategyWiki says the grey blocks cannot be destroyed (second-hand, read 2026-12-21, not confirmed in the code); consistent with fire doing nothing at some positions |
| Blocks can also be destroyed by jumping up into them | open | wiki solution tip |
| Fireballs: shoot with C= once collected; destroy monsters | open | wiki; the three slots in the bottom panel are empty at start, so C= was not exercised |
| Monsters can be locked into blocks | open | wiki |
| Bonus items: points (100 to 100000), extra life, fire, big fire, fire grows, scroll, extra range, destruction, time x2 / x5 / 50% / 100%, fairy | live | the game's own bonus-items table, shown in the attract cycle (`reference/attract-bonus-items.png`); effects not yet exercised |
| Invisible items revealed by conjuring a block at their place and removing it again | open | wiki |
| Caught fairies give an extra life; FAIRY counter in the bottom panel | live (counter visible) / open (effect) | `reference/play-round1.png` bottom right "FAIRY 0" |
| Time limit per room; bonus time counts down | live | BMS in the top panel counted 10000→6510 over minutes of probing |
| Top panel: PL (player), SCR (score), BMS (bonus time left), PTS (bonus points) | live | every play capture |
| Bottom panel: lives as yellow idol icons (five at round 1 start), three fireball slots, ROUND n, FAIRY n | live | `reference/play-round1.png`; the idol icons read as "9999" at a glance — they are icons, not digits |
| Title attract cycle: logo screen (blinking PLAYERS = ONE/TWO line vs the copyright lines) → bonus-items table → high score table, roughly 10–20 s each | live | `reference/title-logo.png`, `reference/attract-bonus-items.png`, `reference/attract-highscores.png` |
| C= on the title toggles PLAYERS = ONE / TWO (1–2 players in turns) | live | `reference/title-logo.png` vs `reference/title-players-two.png` |
| FIRE on the logo screen starts the game; FIRE on the other attract screens does not | live | `work/fe-9/fe-10*.png` |
| High score table with name entry; default table filled with SOLOMON entries at ROOM 3-1 | live (table) / open (entry) | `reference/attract-highscores.png`; entry after game over not yet reached |
| Built-in level editor | traced | the editor code is in this image and all 14 keys are read (`facts.md`, Level editor): F1-F4 move the cursor, N/P change the value, * writes the cell, F/B change room, C clears the activation flag $5A, space erases, Q exits the loop, 1/2 set attribute bits $40/$80; the stick moves the cursor and fire writes. Activation fully solved: entering ASSISTANCE as the high-score name sets $5A=1 (check $0D5C), and holding RUN/STOP sets $13 bit 7 (keyboard_merge $199F, matrix row 7 col 7 per the c64-reference) — the editor loop runs when both hold, matching the wiki's RUN/STOP note; not yet exercised live end-to-end (needs a game over first) |
| 33 levels on the C64 | open | review quoted on C64-Wiki; the room system holds 36 records named 1..30, HI×4, TP, HS (`facts.md`, Room data), and the main loop wraps room progression at 34 — how this maps to the documented 33 levels is open |
| Hidden extra rooms in levels 5, 14, 22, 30 (cast a spell on the key at room 3-3 first) | open | wiki solution section |
| Music by David Whittaker; sound effects and background music | traced | driver identified in the code: IRQ-driven tick $C135 → sequencer $C154 → voice steps, tune init $C000 from $119C, tune table $C720, SFX starter $CA78 from $11A8 (`facts.md`, Sound); the note data format is still open |
| Cheats: POKE 2213,234 and POKE 2214,234 (lives); restart with SYS 2063 | open | C64-Wiki, marked "not tested" there. SYS 2063 = $080F is exactly the game's init entry the depacker jumps to (`orientation.md`) — a useful cross-check; the POKEs not tested |
| Keyboard controls (cursor keys walk/jump, per the wiki's control list) | traced (reader) / open (mapping) | the play-mode reader `play_input_read` $1982 (from the main loop $0857) merges joystick port 2 and keyboard matrix bits into the input state $13 via `keyboard_merge` $199F and the tables $19B7/$19BF/$19C7 (`facts.md`, Controls); which keys map to which actions is not yet read |

## Beyond the documentation

- The attract cycle doubles as the game's instruction screens: the
  bonus-items table names every collectable with its point value, and the
  high score table shows the room format ("ROOM 3-1").
- During play the hardware sprites are multiplexed across four raster
  bands (a frame capture, `work/frame-play.json`, shows `$D015` written
  `$80`→`$83`→`$C3`→`$80` with sprite X/Y, pointer and colour writes at
  lines 41–209); a single register sample sees only one band, which
  initially read as "software sprites". The bands are switched by the
  game's four-band raster interrupt (see `facts.md`, Timing). Which
  sprite draws which creature is open. The room itself is the multicolour
  bitmap at `$6000`.
- The room data is a single blob at $8000-$941B (36 records × 143
  bytes, 13×11 cells each; the live room buffer $0510 matches record 0
  byte for byte), and the game carries a built-in room editor activated
  by entering ASSISTANCE as the high-score name (`facts.md`, Room data
  and Level editor).
- The crack leaves its depacker resident on the stack page $0100–$0180
  during play (identical bytes in entry/title/play snapshots); the game's
  own stack stays above $01E7.

## Open questions

- Which blocks can be removed, and why did fire do nothing from
  `play-round1.vsf`'s position while it dug cleanly from `fbtest`?
- Which multiplexed sprite draws which creature (the player walked ~60 px
  while the single-sampled sprite 7 moved 4 px — one sample sees only one
  raster band)?
- Does this crack patch the game's code (trainer-style)? Only this image
  is available; comparing with an original release would settle it — a
  question for the contributor.
- The three bottom-panel slots: fireball stock, presumably — confirm when
  a fireball is collected.
- Which room-cell values mean which objects (the key, door, items,
  creatures) — the markers are in the cell blob at $8000 but not yet
  decoded; cell values 1, 2 and $0A are the solid ones (cell_flags
  $23C0).
- What the cell attribute bits 6/7 (set by editor keys 1/2) mean in
  play, and what the second entry condition $13 bit 7 is (the wiki says
  RUN/STOP activates the editor).
- Where the play-mode input reader lives — the decoded readers
  joystick_read $3CB0 and keyboard_scan $3E42 both belong to the editor
  path, yet play responds to port-2 input.
- What the TP and HS room records (34/35, outside the progression wrap
  at 34) contain — the attract screens live in the room system.
- The "HI" rooms (after levels 5, 14, 22, 30): the wiki warns they
  crash the game — whether this crack patched that is open.
