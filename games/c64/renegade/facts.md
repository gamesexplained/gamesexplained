# Renegade — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in `work/entry.vsf` (`orientation.md`).

## Build

- Imagine Software, 1987, European disk (PAL). Three files: `LOADER`
  (`$0316`, 233 bytes) starts on load and loads `F` (`$4000`, 1,023 bytes),
  a fast loader that loads `RENEGADE` (65,018 bytes, `$0200`-`$FFF9`) and
  jumps to `reset_entry` `$A3CB`. One load; nothing is read from the disk
  again. The screen stays blank while it loads: there is no loading
  picture (*live*).
- The title text at `$9F15` reads `RENEGADE @1987 IMAGINE @1986 TAITO`
  (`@` is the font's copyright sign). No programmer, artist or musician is
  named anywhere in the file.

## Memory layout

| Thing | Where |
|---|---|
| Level maps, 16 rows of 80 characters | `$0200` (level 1), `$0700` (2, 3), `$0C00` (4), `$1100` (5, 7), `$1600` (6); page from `level_map_pages` `$972F` |
| Colour of each map character, rows 7-15 | `$1B00`, `$1BAA`, `$1C37`, `$1CE8`, `$1D32` (`$9E8B`/`$9E92` by level) |
| Level charsets, `$588` bytes each | `$1DCB`, `$231B`, `$2783`, `$2D0B`, `$2F5B` (`$9E7D`/`$9E84`), copied to `$F000` by `draw_level` |
| Animation tables, 4 sets x 64 words | `$3423`, `$34A3`, `$3523`, `$35A3` |
| Frame lists (105) and frame records (243 x 8 bytes) | `$3623`-`$400D`, `$400E`-`$47A5` |
| Sprite shapes | 280 at `$47C0`-`$8DBF`, 20 more at `$E700`-`$EBFF`; all 300 used by some frame record |
| Per-level tables (colour, energy, hits, waits, scores, handlers) | `$8DC0`-`$8ED6`, pointers `$60`-`$71` step 4 or 8 a level |
| Wave scripts | pointers `$8F0F`, scripts `$8F1D`-`$8FE8` |
| Fighter table, 4 slots x 20 bytes | `$9055`-`$90A4` (player, then three enemies) |
| Code | `$90B9`-`$C17A` |
| Music driver variables, drums, songs, patterns, instruments | `$C300`-`$CFFF` |
| Big letter sprites (pointer = ASCII code) | `$D000`-`$D7FF`, RAM under I/O |
| Title and hi-score charset | `$D800`-`$DFFF`, RAM under I/O |
| Sprite buffers A and B, swapped every build | `$E000`, `$E400` (`$9F` = 0 or 4) |
| Mirror table (pixel pairs reversed) | `$E300` |
| Play screen; level charset; HUD font | `$EC00`; `$F000`-`$F587`; `$F588`-`$F7FF` |
| Hi-score screen; title screen | `$F800`; `$FC00` |

## Timing

- `main_loop` (`$A40D`) waits for two frames a pass, four when the screen
  scrolls a whole character: the game moves at 25 updates a second.
- The clock starts at 2:15 (`timer_reset` `$A07E`, digits from `$A070`)
  and counts down once every 50 frames (`timer_tick` `$A08A`). At 0:00
  `wait_frame_timer` (`$9195`) jumps to `time_over` (`$A4AB`): TIME OVER,
  and a life is lost.
- Level 6 (inside the warehouse) does not reset the clock: `setup_level_5`
  (`$A35F`) pauses it during the redraw and lets it run on, so the time
  left on level 5 is all there is for both.

## Controls

- Joystick in port 2 moves (`read_input` `$90EB`; the fire bit is shifted
  out and never used in play).
- Keyboard row 7: `←` attacks to the left, `2` attacks to the right, `1`
  jumps (`$2B` from table `$90DA`; `player_handler` `$A962` swaps the two
  attack keys when the player faces left, so each key always hits the
  same side of the screen). Holding `2` or `←` in frames 0-7 of a jump
  turns it into a flying kick (`jump_handler` `$AD33`).
- SPACE turns the music on and off (`$39`); RUN/STOP pauses (`$2C`).
  RUN/STOP with RESTORE goes back to the title (`nmi` `$A3C5`).
- Fire starts the game from the title pages and enters letters on the
  hi-score page (`wait_fire_250` `$9522`, `game_over_hiscore` `$9576`).

## Graphics

- Play area: multicolour text, 38 columns, background `$D021` = 0,
  `$D022` = `$0C`, `$D023` = `$0F` (`irq_top` `$A11D`). Map rows 0-8
  (screen rows 7-15) take their colour from the level's per-character
  table; rows 9-15 one colour per level (`level_lower_colour` `$9E99`).
  The HUD below line `$EA` uses `$D022` = 9, `$D023` = 7 (`irq_bottom`).
- *live* The Maps page's renderer, run in Python on `play-round1.vsf`'s
  memory at its scroll position (`$1D` = 42), matched the emulator's
  screenshot `reference/stage1-subway.png` in 37,029 of 40,960 pixels of
  the play area. Every differing pixel is under a sprite or in the two
  border columns of the 38-column mode. The screen RAM rows 7-22 of
  that snapshot equal map columns 21-60 in all 640 cells.
- Fighters: each frame record names up to three 21-line shapes. With two
  they are stacked; with three the first two are stacked on one hardware
  sprite, which `irq_multiplex` (`$A1D2`) moves down and points at the
  next shape halfway through, and the third sits beside them. Four
  fighters use the eight sprites in pairs, sorted by depth
  (`depth_sort_sprites` `$9CD6`). Shapes facing left are mirrored at run
  time through the table at `$E300` (`copy_frame_shapes_mirrored` `$9A13`).
- Sprites are multicolour; shared colours `$D025` = `$0A`, `$D026` = 0
  (`vic_init_table` `$91EA`); each fighter's own colour comes from the
  level's colour table `$8DC0`.

- `build_sprites` (`$9C56`) takes each fighter's odd-pixel bit from bit 7 of
  `$9066,x` with X = slot*3, the sprite-list index, not the fighter-table
  index. Enemy slots 1-3 therefore read `$9069`, `$906C` and `$906F`: slot 1's
  handler low byte, flags (bit 7 = dying) and recovery counter. Run on the
  kit's 6502: slot 2's `$3A,x` moves from 84 to 85 when slot 1's `$906C` is
  `$80` (traced, 2026-12-22).
- The motorbikes of level 2 are set 1 type 1 action `$0D` (rider, 1 frame)
  and type 2 action `$0D` (bike, 3 frames), from `bike_respawn` `$B770`.

## Mechanics

### Levels

`$20` counts 0-6; the pages number them 1-7.

| Page | `$20` | Place | Enemy set `$1F` | Enemies (wave script) | Ends |
|---|---|---|---|---|---|
| 1 | 0 | subway platform | 0 | 6 gang, then the boss | boss beaten |
| 2 | 1 | pier, the bikers | 1 | riders on motorbikes | the script's last record, after its riders (`bike_wave_done` `$A2F8`) |
| 3 | 2 | pier, the gang | 1 | 8 gang, then the boss | boss beaten; starts with no redraw, tune or clock reset (`advance_level` `$A359`), so level 2's clock runs on |
| 4 | 3 | red-light street | 2 | 9 women, then Big Bertha | boss beaten |
| 5 | 4 | warehouse forecourt | 3 | 5 with knives | the player is walked to the door (`walk_player_to_exit` `$A265`) |
| 6 | 5 | inside the warehouse | 3 | 4 with knives and the boss with a gun | boss beaten |
| 7 | 6 | Lucy | 3 | Lucy alone | the rescue (`rescue_end` `$A2B2`) |

- A boss's death (`dying_anim` `$A4D8`) ends the level at once,
  whatever enemies are left.
- After level 7 the game starts again at level 1 with the score and
  lives kept, one extra life, and the loop counter `$1E` one higher
  ("L=" on the screen). Each loop adds `level_energy_per_loop_table`
  (`$8DF7`) once more to every enemy's energy (`spawn_from_script`
  `$A53E`), and the boss's base energy is `$80`, `$A0`, `$C0` for loops
  1, 2 and 3 on (`boss_energy_by_loop` `$8DDC`); the subway boss has
  `$60` on the first loop.
- Level 2 starts with fewer riders on the first loop: `load_wave_script`
  (`$AF95`) skips (4 - `$1E`) records of the script.

### Fighting

- Player attacks (`player_attack_records` `$8FE9`): front punch, damage
  3, 50 points; back attack, damage 8, 100; flying kick, damage `$10`,
  100. Points on the screen are ten times the BCD the code adds (the
  score is printed with a fixed trailing 0).
- `$905A` is a knockdown budget in damage points (`level_hits_to_knockdown_table`
  `$8E0F`): `damage` (`$A841`) subtracts the blow's damage and knocks the
  fighter down when the budget is smaller; a hit in the air, on the floor,
  held by the collar or in action 2 knocks down at once. The player starts
  each level with energy `$80` and a budget of 15 (`level_start` `$9FE0`).
- Enemy attacks (`$9019`): punch 4, kick `$10`, the knife `$FF` and the
  boss's bullet `$FF`: one knife or bullet empties the player's energy.
- A knockdown with no energy left kills; energy reaching 0 alone does
  not, except from a sitting punch (`sit_punch`, `killed` at `$AC70`).
- The bullet's hit test (`projectile_hit` `$B6F7`) has no height test:
  jumping does not dodge it. Only the enemy kick (`$B44F`, not type 1) and
  the bike (`$B874`) check height.
- The level-6 boss also shoots while closing in, under `$24` pixels away
  (`enemy_ai` `$B1BD`-`$B1D5`).
- Walking over a drop edge (level 1's right end, onto the tracks; level
  3's left end, off the pier) makes the fighter fall and die whatever its
  energy (`check_position` `$A612`, `fall_arc` `$A6E4`). The walking
  bounds come from `level_walk_bounds` (`$8EF7`).
- An enemy knocked to the floor can be sat on (`check_sit_on_enemy`
  `$AA52`): punches then take 6 energy and score 100 each. A boss with
  energy `$21` or more throws the player off after 9 updates
  (`boss_throw_off_rider` `$AB0B`).
- An enemy reeling from a hit can be grabbed by the collar
  (`grab_collar` `$AB66`): knee strikes take 8 energy and score 100 each,
  and the fifth strike, or an empty bar, throws it. Big Bertha can never
  be grabbed; other bosses only below energy `$21`.
- Grabbed from behind, the player loses 1 energy an update; the elbow
  backwards (`held_elbow` `$ADE9`) knocks the holder down and frees him, the
  kick forwards does 8 damage and leaves him held; an empty bar knocks him
  down (`hold_player` `$B327`).
- The two nearest enemies are given stand-off points on opposite sides
  of the player (`set_approach_any`, `$B05E`), so they attack from both
  sides.
- Only the warehouse boss shoots (`boss_strike_or_shoot` `$B645`, its
  animation set is the only one with the gun).
- Kill scores per level are in `level_score_table` (`$8E6F`): gang 400 to
  3,500, bosses 7,000 to 10,000.

### Lives and the end of a game

- Two lives at the start (`init_once` `$9DFC`), drawn as faces in the
  HUD. A life is lost on a death or on TIME OVER (`lose_life` `$A4B8`);
  the level then starts again from its beginning. With none left,
  `game_over_hiscore` (`$9576`) takes initials with the joystick and fire.
- The rescue gives 10,000 points and a life.

## Data tables

- Hi-score table `$9558`: five 3-byte BCD scores, 50000 down to 10000 on
  the screen, names `ASD`, `MKT`, `IGH`, `FOR`, `ISL`.
- Seven per-type tables, four bytes a level, and two of eight
  (`$8DC0`-`$8ED6`); `advance_level` (`$A318`) moves their pointers on.
  The table for level 7 runs into the next table: its row of each is the
  first row of the table after it.

## Sound

- One driver for music and effects (`$B8B3`-`$C176`, tables `$C300`-
  `$CFFF`). `music_play` (`$B989`) runs from the interrupt every frame
  and plays the voices; `sequencer` (`$BF74`) reads the next row when its
  count reaches the tempo `$0158`. In play `main_loop` calls it once a
  pass (every second frame); while a jingle plays (`wait_music_end`
  `$91A9`) and on the hi-score page (`irq_title` `$9669`) once a frame.
- Notes are stored as keyboard characters laid out like a piano on the
  QWERTY rows (`music_note_keys` `$C5E7`: `Q 2 W 3 E R 5 T 6 Y 7 U I 9 O 0
  P @ - * £ ↑ HOME DEL`, SPACE a rest); shifted keys (`$C5CE`) pick one of
  24 drums. A pattern is a 16-byte header and three tracks of characters.
- Five tunes (`start_tune` `$BF1B`, A = tune, X = frames a row):
  0 level start (tempo 3), 1 level complete and rescue (3), 2 life lost
  (4), 3 hi-score entry (4), 4 the music in play (tempo 2, every second
  frame, so a row every four frames; restarts itself, 2,042 frames a
  loop). The title pages are silent. With the music off (SPACE) no tune
  plays, jingles included (`$39`).
- Effects are requested through `$0150` (voice 2) and `$0151` (voice 3):
  `$0E` punch, `$0F` back attack and kicks, `$10` enemy kick, `$11` a
  riderless bike stops, `$12` hits while held, knee and knife, `$13` the
  gunshot; `$0D` (the bikes) has a zero envelope and the test bit, so it
  is silent. Effect numbers `$00`-`$0C` are never requested.

## The listing's error rate

- Sample 1612: 80 comments drawn with `kit/scripts/sample.py` (20 from the
  four generated families of 300, 243, 105 and 105 comments, 60 from the
  664 written ones), checked by an agent on `claude-opus-5-5` that wrote
  none of them. 9 were wrong, all written ones: 11.2 % of the sample (95 %
  interval 6.0 % to 20.0 %), 7.0 % weighted by the strata. Eight were a
  detail wrong in an otherwise right comment (a register's role, a table
  count, which routine reads a field); one, `face_target`, had its main
  claim wrong. All 9 were corrected, and the generator templates that
  wrote two of them. The rate is over the mark, so a full audit and a
  second sample are recommended (`TODO.md`).

## Live tests

- Every level reached by forcing `advance_level` from `play-round1.vsf`
  (`orientation.md`); screenshots in `reference/`.
- Map renderer against the emulator: see Graphics.
- Charset copy: in `play-round1.vsf`, `$F000`-`$F587` equals the level-1
  charset at `$1DCB` in every byte but `$F500`, which keeps `$FF`; `$F588`
  holds `$69`, the level charset's byte `$588`, where the loaded file has
  `$05`.
- Music and effects: `test_music.js` runs `music.html`'s players against
  the driver run directly on `kit/cpu/cpu6502.js` over the listing.
- Fighters: `graphics.html` draws each frame by running the game's own
  `build_sprites` (`$9C31`) on the kit's 6502; `test_graphics.js` checks
  every animation of every set gives sprites.
