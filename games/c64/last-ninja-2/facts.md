# Last Ninja 2 — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`. Level
addresses are Central Park's unless another level is named; the other
levels have the same routines at other addresses, under the same labels.

## Build

- The PAL disk, both sides, protection removed (`game.json` "build").
  Side 1: the boot program, `(C)1988 SYSTEM 3`, `1A`-`3B`; side 2:
  `4A`-`7B` (`media.json`).
- The engine is entered at `$16B8`; `LoadNextLevel` (`$16AF`) loads A
  (`LoadFileAB`, `$1000`, name "nA*" at `load_name` `$11E3`), calls
  `$4E00` to draw the title card, plays its tune (`TitleWaitForFire`,
  `$1714`), loads B over it and goes through `CheatPatches` (`$177C`) to
  `EnterLevel` (`$17B2`), a `JMP $0D00` that `LevelEntryFirstRun`
  rewrites to `JMP $3FF3`, the level's entry. *live*
- Before level 4 the engine prints INSERT SIDE B / THEN PRESS FIRE
  (`SideBPrompt`, `$1738`). *live*
- The loader's `JSR $FFDA` at `$16F1` was meant to be SETNAM (`$FFBD`)
  for the drive's "I" command, whose one byte is the `$49` operand at
  `$16EA`. `$FFDA` is inside the KERNAL's SAVE vector; the call runs
  into RDTIM and SETTIM and returns. The command is never sent; loading
  works (*live*, every level of both sides).

## Memory layout

| Thing | Where |
|---|---|
| Engine: loader, unpacker, panel, text, clock, score, interrupts | `$0D00`-`$3FFF` (`parts/engine`) |
| A level's music driver and tune | `$4000` up to `SceneHeader` (each level file), `$4000`-`$4DFF` (each title file) |
| A title card's code | `$4E00` (`DrawTitleCard`) |
| A level's scenes, code and data | from `SceneHeader` (Central Park `$4C72`) to the top of memory |
| Item flags, 40 of them; lives at item 26 | `$03D8`-`$03FF`; lives `$03F2`; saved copy `$03B0`-`$03D7` |
| Score digits, clock digits | `packed_score_digits` `$1CC3`, `clock_digits` `$1C9A` |

## Timing

- The game tick is CIA 1's timer, latch 19,456 (19,457 cycles, about
  50.6 a second on PAL); `$E2`/`$F0` count it.
- `GameplayIrqDispatcher` (`$1E80`) runs once a frame. With the music on
  (`$AA`) it sets `music_state` to 1 when it is 0 (`$1F59`-`$1F60`) and
  calls `music_play` (`$1F76`); `$B2` counts frames in sixes and on the
  sixth skips the call unless `$AB` is set. `$AB` is set at start-up
  (`$0E79`-`$0E83`) when the raster interrupt at line `$130` happens,
  that is on a PAL machine.
- The clock adds a second every 50 frames (`$1F83`-`$1F8B`), with no PAL
  test, and stops while `$02B7` (pause) is set.

## Controls

`ScanAndNormalizeInput` (`$925F`): port 2 into `$7C`; if `$DC01` is not
`$FF` with no row selected (a stick in port 1), every key reads up.
Keys act on the edge: F1 (`$9292`) flips `$AA` and on switching off
zeroes `$D400`-`$D417`; F3 (`$92B2`) and F5 (`$92E3`) step `$0279`
through items 5-16 held; F7 (`$9312`) flips pause `$02B7`; Space
(`$932A`) steps the weapon `$89` 0-4, not while `$0280` (a star in
flight); J (`$9357`) steps `$03F3` 0-2 and shows MODE; RUN/STOP alone
(`$0267` = `$7F`) sets the death latch `$B6`. Moves:
`InterpretNormalizedControls` (`$A519`), delays 4 and 8 ticks
(`player_action_delay_by_heading`).

## Mechanics

- Energy 44 each (`InitializeLevelStatus`, `$9026`); `DamagePlayer`
  `$B441`, `DamageEnemy` `$B45F`.
- Lives: `LoseLife` (`$9239`) DECs `$03F2`; with none left
  `DeathState` (`$8E2B`) spends item 8, the hamburger (`$03E0`), or
  shows GAME OVER. `SaveLevelState` (`$1C53`) turns a held hamburger
  into a life (`INC $03F2` at `$1C58`).
- Score (`$1CCB`/`$1CCF` add packed BCD at hundreds/tens): new area below
  `$12` 1,500 (`EnterArea`, `$8DC2`); object other than item 8, 500
  (`ObjectEngine`, `$BF46`); each point of damage dealt, 10
  (`$AA8A`); a knock-down 250, an enemy down for good 250 more
  (`DamageEnemy`); a level 5,000 (`$8EEB`); the end 50,000
  (`PlayEnding`, Final Battle `$8C7B`).
- Knock-downs before an enemy stays down: the high nibble of
  `enemy_heading_profile` (`$B5AC`) into `$D6`: Central Park 2 (area 2:
  1), Street 3 (its tables have 16 areas), Sewers 4, Basement 5, Office 6,
  Mansion 7, Final Battle 15, which never puts one down for good.
- An enemy's energy on return: ticks since it fell / 32 − 2, clamped
  0-44 (`RebuildEnemyMeterFromElapsedTicks`, `$B2CC`).
- The weapons are items 1-4, the sword, the staff, the nunchakus and the
  shuriken: carried from The Last Ninja Remix's facts, whose item
  pictures name them; consistent here with Central Park's check for
  items 2-4 and the Street's for item 1 (`ResolveLevelCompletion`).
- GAME OVER (`RestartAfterGameOver`, `$8D5E`) restarts the level;
  `InitializeLevelStatus` restores lives, items, score and clock from
  the copy saved when the level began, so a level can be retried without
  limit.
- J's setting `$03F3` starts each level at 1, the middle: every level's
  `EngineEntry` sets the saved copy `$03CB` to 1 (`$8D3C` in Central Park)
  before `InitializeLevelStatus` copies it in.
- Damage tables `player_attack_enemy_damage` (`$AAB0`): levels 1-4 the
  same, 5-6 weaker, 7 1-3; byte-identical to The Last Ninja Remix's.
- `ResolveLevelCompletion` (`$8ECF`): Central Park checks items 2, 3, 4
  and 9 (`$95C6`), The Street items 1 and 10; a missing one asks ARE YOU
  SURE ... PRESS Y OR N, Y (`$0263` = `$FD`) goes on, N (`$0264` =
  `$7F`) returns. The other levels do not check. The volume fades while
  the player's energy is refilled (`$8F18`).
- The last lock: `CopyClockToCode` (Basement `$BA77`, Office `$B910`
  after GAME OVER) copies the clock's minutes and seconds to
  `$0297`-`$029A`; `ObjectShowCode` (Office `$B8DD`) shows them;
  `ObjectEnterCode` (Final Battle `$B337`) compares. A new game sets the
  four to glyph `$1C` (`$0ED2`).
- The end: `StartEndingFromKnockdown` (Final Battle `$9CC2`) or
  `StartEndingFromCandle` (`$B281`) set `$02B9`; `PlayEnding` adds
  50,000 and shows TOTAL SCORE and TOTAL TIME.
- `CheatPatches` (`$177C`): `LDA #$00 : BEQ` at `$1784` and `$1796`
  skip writing `$AD` over each level's `DEC $03F2` (`cheat_lives_lo`/
  `_hi`) and `LDA #$01 : STA $02AF` over each level's F1 toggle
  (`cheat_skip_code`, `cheat_skip_lo`/`_hi`, levels 1-6). The seven DEC
  addresses and six toggle addresses were checked against the levels'
  bytes (`CE F2 03`, `A5 AA 49 FF 85`). Nothing writes `$1785` or `$1797`.

## Sound

- Each of the 14 level and title files carries a Matt Gray driver at
  `$4000`: `music_state` `$4000`, `music_fade` `$4001`, `music_play`
  `$4002`, an uncalled `music_test_player`, and "(C)1988 MATT GRAY"
  (`music_credit`).
- 13 tunes: 7 title, 6 in play (The Mansion's and The Final Battle's are
  identical as loaded). The title drivers and the in-game drivers of
  levels 4-7 read pattern commands `$FF`, `$FE` (transpose) and `$FD`
  (arpeggio); those of levels 1-3 do not.
- Outside the drivers, only F1's silence, the fade at a level's end and
  the engine's volume writes (`$0E3D`, `$16D3`, `$1734`) touch the SID.
- The Music tab's player is held to the drivers write for write over
  6,000 frames a tune (`test_music.js`).

## Data tables

- Scene header: count, relocation word `$0800`, 32 two-byte area slots,
  pointers at header + `$43`, stored `$0800` higher until
  `RelocateScenePointers` subtracts it.
- Object records: 14 bytes from `object_record_00` (`$BFD6`).

## The listing's error rate

Sample `sample-2212` (seed 2212): 100 comments drawn from all fifteen
listings, checked by one checker agent on claude-opus-5-5 that wrote
none of them. 22 were wrong in a detail (22 %, 95 % interval 15 % to
31 %; weighted by strata 24 %). Most came from carrying The Last Ninja
Remix's comments: labels and comments naming Remix addresses, scene
pointers described without the relocation, and stores lists copied
from routines that differ. Every finding was read against the code and
held; all 22 were corrected, with the same claims elsewhere (1,405
comments and 3,386 labels regenerated). No full audit has been done.

## Live tests

- Every level reached in VICE by the game's own route (`orientation.md`);
  the title cards, credits and play screens in `reference/`.
- The Maps tab's renderer agrees with the emulator's play window pixel
  for pixel in six levels; in The Sewers the snapshot differs in 28
  pixels of row 6 (`test_levels.js`).
