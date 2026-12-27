# Delta — verified technical facts

Current truth for this game. How the understanding developed is in
`agent-history.md`. Every fact names the routine or table it comes from
(names as in `symbols.json`). Unless marked *live*, a fact comes from
reading the code in `work/entry.vsf`, the hand-over snapshot that
`orientation.md` describes. *Live* facts were checked in VICE x64sc
(v3.13.1 release, PAL) on 1 October 2026; the tests are listed at the end.

## Build

- The image is a crack by the Reflex Cracking Squad with its own packer
  and intro (`orientation.md`); the game's entry is `game_entry` `$1770`.
- No version string. The title texts the game stores say
  "(c)MCMLXXXVI" and "(c)1986 THALAMUS" (`title_texts` `$F7B0`); the
  title screen the player sees is a picture that says MCMLXXXVII and
  (c)1987.
- `$9FF4` holds the PETSCII text `S:DEMO DELTA`, a disk-drive command to
  scratch a file called DEMO DELTA, left in memory by the developer's
  tools; nothing reads it (`leftover_9ff2`).

## Memory layout

All of RAM is used. VIC bank 1 (`$DD00` = `$96`), screen `$4400`,
character set `$4800`; `$01` = `$35` during play (`bank_io_only`).

| Range | What |
|---|---|
| `$0400`-`$07C9` | sound-effect player and its 21 effects (`sfx_play_frame`, `sfx_rec_a`, `sfx_rec_b`) |
| `$0808`-`$0FFF` | icons, title keys, controls, high-score table code; game state `$0F00`-`$0FFF` |
| `$1000`-`$12FF` | variables: band chain, stars, per-slot enemy tables, scores, purchase state |
| `$1300`-`$13FF` | sprite animation lists (`anim_lists`) |
| `$1400`-`$3FFF` | game code: start-up, raster bands, multiplexer, hazard rows, character-drawn fire, ship, weapons, banner, deaths |
| `$4000`-`$43FF` | sprite shapes 0-15 (title text, interlude pictures); variables `$43C0`-`$43F7` |
| `$4400`-`$47FF` | the screen (sprite pointers at `$47F8`) |
| `$4800`-`$49FF` | the character set, 64 glyphs (extended-colour mode) |
| `$4A00`-`$7FFF` | sprite shapes `$28`-`$FF`: banner, logo/rocks, hazards, scenery, icons, panel, explosion, ship, enemies |
| `$8000`-`$9FFF` | attack waves, enemy movers, enemy fire, pause, stage changes, sound queue, difficulty tables |
| `$A000`-`$BBFF` | wave data: hit points, paths, colours, segments, wave records, velocity lists, stage wave lists |
| `$BC00`-`$CFFF` | Rob Hubbard's music: player `$BDE4`-`$C38D`, instruments, 13 tunes, patterns |
| `$D000`-`$DEFF` | under the I/O area, read with `$01` = `$34`: hazard animation tables and spawn lists (*live*: `$01` = `$34` at `$20C5`) |
| `$E000`-`$EB7F` | the second set of hazard shapes, exchanged with `$4C00`-`$577F` |
| `$EB80`-`$FFFF` | stage words, title pictures, high-score table, stage tables, font, masks, vectors |

## The frame

- The main loop (`main_loop` `$17C9`) only waits for raster line `$E4`
  and runs the sound (`sfx_queue_service` `$9D60`). Everything else runs
  in a chain of raster interrupts.
- `irq_handler` `$1800` (hardware vector `$FFFE`) saves the registers
  and jumps through `$1000/$1001`; each band handler sets the next
  band's line and handler (page `$18`) and ends at `irq_exit` `$1768`.
- Play frame, from `$1888` (line `$2E`): 38 columns, then
  `irq_band_top` (screen on, extended colour), the multiplexer, the
  hazard-row bands, `irq_band_bottom` (line `$F3`, the icon row) and
  `irq_band_frame_top` (line `$F9`: `enemy_fire_setup`, pause, stars,
  panel). *Live*: in play the handlers `$1888`, `$180E`, `$18A0`, `$18D0`
  each ran 50 times in 50 frames; on the title `$180E`, `$1864`, `$18A3`,
  `$18A6`, `$18A9`, `$18AC` every frame and `$185E`, `$1861`, `$18C5`
  on alternate ones.
- NMI points at an RTI (`nmi_rti` `$FFF8`): RESTORE does nothing
  (*live*: pressing it in play changed nothing).

## Text

The game's alphabet (found by letter differences in one pass, `30-text`):

| Code | Character |
|---|---|
| `$00`-`$19` | A-Z |
| `$1A` | . |
| `$1B` | (c) |
| `$1C` | space |
| `$1D`-`$26` | 0-9 |

Glyphs: `banner_font` `$FC60`, 20 bytes each (39 glyphs), drawn at half
width into sprites by `banner_draw_step` `$3B80`; the panel's score
digits are separate 8-byte glyphs at `score_digits` `$FB20`.

Strings: `title_texts` (BY / STAVROS / FASOULAS / (c)MCMLXXXVI /
(c)1986 THALAMUS), the high-score table (STAVROS, ANDREW, GARY,
THALAMUS), TOP SCORES, DEMO, SHOOT ALIENS AND COLLECT WEAPONRY, GAME
OVER (`title_texts_b`); DELTA MISSION COMPLETE, PLAYER n, FASTEN YOUR
SEATBELT, GAME OVER (`messages` `$FB70`); the stage words (`stage_words`
`$EB80`).

## Stages

32 stages (`stage_advance` `$91EF`; after stage 32, `game_completed`
plays tune 12, shows DELTA MISSION COMPLETE and starts again at stage
1 with the next difficulty). Each banner is three words from
`stage_words`, chosen by `stage_banner_table` `$F880`; *live*: poking the
stage-clear state in stage 1 brought up "ENTERING ROCKS OF DEATH /
STAGE 02".

| Stage | Banner | Stage | Banner |
|---|---|---|---|
| 1 | WELCOME 10 YEARS LATER | 17 | LEAVING CITY OF SECRETS |
| 2 | ENTERING ROCKS OF DEATH | 18 | ENTERING ROCKS OF DUST |
| 3 | LEAVING ROCKS OF DEATH | 19 | LEAVING ROCKS OF DUST |
| 4 | ENTERING CAVES OF ILLUSION | 20 | ENTERING SUN OF DREAMS |
| 5 | LEAVING CAVES OF ILLUSION | 21 | LEAVING SUN OF DREAMS |
| 6 | ENTERING FURTHER SPACE | 22 | ENTERING STORM CLOUDS |
| 7 | ENTERING ANCIENT TEMPLE | 23 | LEAVING STORM CLOUDS |
| 8 | LEAVING ANCIENT TEMPLE | 24 | ENTERING ANCIENT CITY |
| 9 | ENTERING SEA OF DREAMS | 25 | LEAVING ANCIENT CITY |
| 10 | LEAVING SEA OF DREAMS | 26 | ENTERING ROCKS OF DEATH |
| 11 | ENTERING ASTEROID STORM | 27 | LEAVING ROCKS OF DEATH |
| 12 | LEAVING ASTEROID STORM | 28 | ENTERING FURTHER SPACE |
| 13 | ENTERING JELLY OF DREAMS | 29 | ENTERING HIDDEN TEMPLE |
| 14 | LEAVING JELLY OF DREAMS | 30 | LEAVING HIDDEN TEMPLE |
| 15 | ENTERING FURTHER SPACE | 31 | ENTERING FURTHER SPACE |
| 16 | ENTERING CITY OF SECRETS | 32 | ENTERING FINAL CITY |

The words LOST and DRAGONS are in the table but no stage uses them.

The ENTERING stages (except FURTHER SPACE) have hazard rows: one or two
rows of large two-sprite shapes that scroll in along the top and bottom
of the play area (`stage_hazard_table` `$F900`: row count, colours,
spawn-list page). The rows come from spawn lists under the I/O area
(`hz_spawn_lists` `$D300`), a new hazard every eighth frame
(`hazard_rows_step` `$2080`), animated from `hz_anim_lists` `$D200`
(`hazard_frames_step` `$9480`), moving 3 pixels a frame. The LEAVING
stages, FURTHER SPACE and stage 1 have none. Between stages the
hazard shapes in the VIC bank are exchanged with the second set at
`$E000` (`stage_gfx_sequence` `$9580`), 128 bytes a frame.

## Attack waves

- Each stage is a list of groups (`stage_waves_a` `$B800` for stages
  1-22, `stage_waves_b` `$B900` from stage 23), each an index into the
  8-byte `wave_records` `$AB00` (`enemy_spawn` `$811F` decodes them: hit
  points, animation, colour, side, points, path, start Y, delay).
- Up to seven enemies at once (sprites 1-7). Each follows a path
  (`path_lists` `$B500`) of segments (`path_segments` `$A880`) that run
  velocity lists (`velocity_lists` `$B000`) of (dx, dy) steps, mirrored
  as the record says (`enemy_move_1` `$82CC` and six copies).
- Hit points: `wave_hits_table` `$A100` → `$1241`-`$1247`; 0 or 1 dies at
  the first hit, `$FF` cannot be destroyed. An enemy can change into a
  new form instead of dying (bit 7 of its segment's byte 3).
- When slot 1 holds an indestructible enemy and slot 7's enemy is
  destroyed, the whole wave explodes (`enemies_wave_timers` `$9024`):
  shooting the leader destroys the escort.
- An enemy that flies off the top or bottom counts as destroyed, for no
  points; only one that leaves at the side has escaped (`enemy_move_1`).
- Records `$0B`, `$0F`-`$11`, `$33`, `$41` and `$68` share their hits: 16 or 32
  on any of the seven destroy them all (`enemies_wave_timers`).
- Credits: when a group ends and none of its enemies escaped, a group
  marked to carry a credit (most are) adds one (`wave_spawn_step`
  `$8010`, `$80B5`); a group marked with bit 6 takes one away.

- *Recorded* (the game's code run in the kit's machine with nobody
  playing, `levels.html`; played again by the port and by the game's own code
  with the video chip's cycles, with no difference in any stage;
  `port/scripts/record-waves.js`):
  - stage 1 ends with a boss, record `$0D`: slot 7 has 8 hit points and
    parks at X `$CF`, Y `$8C` while six indestructible escorts circle it.
    The group waits for all seven (`$1298`) and the escorts never leave, so
    the stage ends only when the boss is destroyed; destroying slot 7 while
    the wave timer `$129E` runs and a weapon has hit (`$129D`) explodes the
    escort (`enemies_wave_timers`, `$904D`);
  - across the 32 stages, 36 of the 424 groups stay on screen until shot;
    the rest fly off on their own;
  - the shop is one of records `$45`-`$4D`, 30 shops in the 32 stages;
  - an enemy shows the empty sprite `$9B` for its first one to three frames
    and at the end of its explosion, and at no other time.

## The shop

- The shop is a group like the others (`$1288`, bit 4 of the record's
  byte 2): its sprites are the weapon icons, flying through the play area.
  In stage 1 it is the second group (`stage_waves_a` entry 1, record
  `$45`). *Live*: it arrived about 150 frames into stage 1.
- An icon's price is its number, 1-7 credits (`shop_try_buy` `$2261`).
  Icons the player can afford are light blue, the rest grey
  (`icons_update` `$0808`).
- Touching an icon that costs more than the credits, or a second icon in
  the same shop, counts as being hit (`$1087`): the grey icons are
  deadly, and one purchase per shop. *Live*: touching icon 5 with 2
  credits set the hit flag.
- Buying spends all the credits: the price, and the rest is paid out as
  100 points each (`shop_spend_step` `$2298`). *Live*: icon 4 bought
  with 7 credits left a score of 300, credits 0.
- The bought icon blinks 14 times (8 frames each) in the bottom row and
  then takes effect (`icons_update`). *Live*: icon 4's frame alternated
  `$87`/`$8D` and `$0F03` became 1 after the blink.
- A group whose record has bit 6 of byte 4 set takes a credit away when no
  enemy of it escapes (`wave_spawn_step` `$80BB`, `credit_lose` `$9ED4`).
  *Traced* through the wave lists at `$B800` and `$B900`, and the same in the
  recorded waves: records `$4E`, `$59`, `$5B`, `$5E`, `$60`, `$79`, `$7A`,
  `$7B`, `$93`, `$95` and `$97`, in stages 4, 9, 10, 13, 16, 18, 21, 23, 24,
  26 and 28.

## Weapons

| Icon | Price | Variable | Effect |
|---|---|---|---|
| 1 speed | 1 | `$0F00` 0-3 | ship speed 1, 2, 4, 8 pixels; buying at 3 wraps to 0 (`icons_update`, `ship_speed_set`) |
| 2 fire rate | 2 | `$0F01` 0-2 | laser bolts allowed on screen: 1, 2, 3 (`ship_fire` `$349A`) |
| 3 extra weapon | 3 | `$0F02` | each shot also fires one up, one down and one backwards (`ship_fire_extra` `$3502`, `extra_shots_move`) |
| 4 double laser | 4 | `$0F03` | two more beams, level with the ship and two rows below (`double_laser_fire` `$3E88`) |
| 5 orbiter | 5 | `$0F04` | a satellite that circles the ship through 16 positions (`orbiter_step` `$3E5E`, `orbiter_draw` `$2C51`) |
| 6 slow-down | 6 | `$0F05` | the attack wave moves and spawns only every second frame (`wave_step` `$2C22`) |
| 7 shield | 7 | `$0F06` | absorbs three hits, with 16 frames of safety after each (`shield_step` `$3880`) |

Icon 0 shows the credits (`$107C`). The owned weapons also change the
enemies' fire: the orbiter brings bombs, the shield makes them steer after the
ship when both are owned (alone it changes nothing), and the double laser
and slow-down change the aiming (`enemy_fire_setup` `$9100`). The boss of
stages 19 and 30 (record `$6E`) sends bombs that steer whatever is owned. All weapons
are lost when the ship dies (`ship_death_weapons` `$397E`).

Each weapon also wears off. `anim_frames_update` `$0901` (run by
`icons_update` in play; skipped while `$1112` blanks the icon row between
stages) counts, on every second frame, a fine counter per icon
(`$0F30`-`$0F36`, from `$FF`) and a coarse one (`$0F37`-`$0F3D`, loaded
from `$0F3E`: `$30`, `$20`, `$0E`, `$10`, `$18`, `$08`, `$10`); when both
run out the level at `$0F00`-`$0F06` drops by one (`$0965`-`$0971`) and,
if a level is left, the coarse counter is reloaded. *Traced in the kit's
6502 simulator* (the game's bytes from `listing.json`, `icons_update` run
once a frame with all seven owned, speed at 3 and fire rate at 2): slow-down
lost after 4,096 frames, extra weapon 7,168, double laser and shield 8,192,
orbiter 12,288; fire rate one level per 16,384 frames, speed one level per
24,576. At 50 frames a second, 82 seconds to 8 minutes 12 seconds.

Credits never outlive a shop. While the shop group is up, `$12FA` holds
`$1288`; once it has gone, the first frame with credits and no payment
under way (`$368D`-`$36B7`) copies the credits to `$12FB` and starts
`shop_spend_step`, which takes them off one at a time and adds them to the
score's tens digit, 100 points each as shown. *Traced in the kit's 6502
simulator*: 5 credits after a shop with nothing bought fell to 0 and added 5
to `$11D5`. *Live*: with
all seven poked on, one press fired the laser, the three-way burst, both
beams and the orbiter (`reference/weapons-poked.png`).

The laser: up to three bolts, each a pair of characters moving one cell
a frame (`lasers_move` `$356F`), fire delay 8 frames, one press per
shot (`ship_fire`).

## The character set and its colours

The character set at `$4800` is inverted and the screen runs in
extended-colour mode (`$D011` = `$5C`). Colour RAM is black everywhere
(`clear_screen` `$0DDD`), so every set bit is black; a clear bit shows one
of the four background colours `$D021`-`$D024`, picked by the top two bits
of the character code, and those four colours cycle every fourth frame
(`colour_cycle_step` `$1DDD`, `play_colours_set` `$363B`). The blank
character `$2E` is solid; each star glyph has a single clear bit and the
three layers use codes `$30`, `$6F` and `$B1` to take three different
colours; the enemy fire and the player's weapons use the codes with both
top bits set (`$C0`-`$FF`) or clear (`$32`-`$34`). Every enemy shot and
bomb is a four-pixel ball cut out of the glyphs beneath it with one mask
table (`shot_masks` `$FF70`, eight positions across two cells).

## Hits

Every shot in the game, the player's and the enemies', is drawn with
characters, and every hit between a sprite and a shot is found by
reading the screen under the sprite, not by the video chip:

- an enemy is hit when one of the four cells under its sprite holds a
  glyph of `$32`-`$3F`, the player's weapons; the glyph's low nibble
  says which weapon, and that one is used up (`enemies_hit_by_weapons`
  `$2B0A`, `weapon_hit_handlers` `$2B7C`); the orbiter (glyph `$35`) is
  not used up;
- the ship is hit when the cell under its middle holds a glyph below
  `$2E`, the enemy fire's glyphs (`ship_hit_by_fire` `$2BBC`);
- sprite against sprite (the ship and the enemies, the hazard rows, the
  shop's icons) uses the video chip's collision register `$D01E`, read
  in the bands (`wave_step` `$2C22`, `ship_touch_icons` `$2BD2`).

## Enemy fire

Three kinds, all drawn with characters (`enemy_fire_decide` `$9208`):

- aimed shots, six at most, travelling along a row at a speed set by the
  angle to the ship (`move_enemy_shot_0`-`5`, glyphs rebuilt each frame
  by `draw_enemy_shot_n` with masks, so the stars show through);
- bombs, two at most, 2x2 characters aimed at the ship, and steered
  after it when `$0FA5`/`$0FA6` is set
  (`move_enemy_bomb_0`/`1`, `bombs_home_step` `$98C0`);
- bullets, seven at most, the character `$ED` moving in one of eight
  directions (`bullet_move_0`-`6`).

New fire must keep the total in flight (shot 5, bomb 10, bullet 1)
under the stage's budget (`fire_budget_levels` `$9F08` 11-36 by
`fire_budget_by_stage`); each enemy fires when its counter reaches the
fire rate (`difficulty_fire_rate` `$9F00`). The pseudo-random numbers
for the boss and the fire come from walking the game's own code at
`$3000` as a table (`enemy_ai_step` `$99AC`), one step every second
frame. The walk is a loop of eight: 88, 64, 1, 68, 80, 8, 116, 85. `$8F` is
loaded as 88, so no other number is ever drawn; from 126 of the 128
places the walk ends in that loop, and 96 points at itself.

## Scoring and lives

- Points per enemy: 5, 7, 10, 15, 20, 25, 50 or 100 (`$11D8`), shown ten
  times larger: the panel prints a 0 after the five digits. *Live*:
  each enemy shot added 5 internally and 50 on screen.
- An extra life each time the score's ten-thousands digit goes up
  (`extra_life_check` `$9CD6`), at most 9 lives. *Live*: poking that
  digit from 0 to 1 raised the lives from 3 to 4.
- Three lives each (`game_start_scores` `$1600`).

## Difficulty

`difficulty_set` `$9D35` loads one of three 32-byte tables
(`difficulty_by_loop` `$FA20`) by the number of completed passes
through the game, capped at two: the enemies fire sooner and more fire is
allowed on screen on later passes.

## Controls

- Joystick in either port: both are read and ORed (`read_joysticks`
  `$3375`).
- Keyboard control (F3 on the title): W up, X down, A left, D right,
  RETURN fire (`read_keys` `$0C40`).
- Title: F1 one or two players, F3 joystick or keys, F5 sound effects or
  music in play, SPACE shows the options, fire starts (`irq_title_keys`
  `$0C90`). *Live*: F1, F3 and F5 toggled `$12CA`, `$0FFC` and `$0FFD`
  and the three option sprites appeared (`reference/title-options.png`).
- RUN/STOP pauses; fire resumes; T during the pause quits to game over
  (`pause_check` `$9A30`). *Live*: RUN/STOP set the pause flag and the
  sprites stayed put for 25 frames; fire cleared it.
- Two players take turns, the turn passing at each death
  (`swap_players` `$1650`). *Live*: turns alternated and each player's
  lives were kept.
- The attack-mode demo plays recorded input: 63 joystick bytes
  (`demo_input` `$9F40`), one every eight frames, read by pointing the
  joystick read at `$0F90` (`demo_joystick_patch`). *Live*: at the read,
  the operand was `$0F90` and the first byte `$17`.

## Sound

- Two players share the SID. `sfx_play_frame` `$0406` runs 21 effects of
  two 8-byte records each (pitch scripts, sweeps, alternating
  waveforms). `music_play` `$BDE4` is a Hubbard-style driver: 13 tunes
  (`music_tune_table` `$C4F4`), 109 patterns, 22 instruments with
  vibrato, pulse sweeps, drums and filter sweeps.
- In play the default is the effects (`$0FFD` = 1); F5 on the title
  switches to the in-game music. Tunes are requested through `$117D`,
  which holds the tune's number plus one (`sfx_queue_service`, `DEY`
  before `set_tune` `$C357`): tune 0 when play starts and at each
  player's turn (request 1 at `$16FA` and `next_player_tune`; with the
  effects on, that request only gives the voices back to the effects),
  tune 11 on the title (called directly at `$17C3`) and at game over and
  name entry (request `$0C`), tune 12 when the game is completed
  (request `$0D`, `game_completed`). Tunes 1-10 are in the driver and
  nothing requests them.
- Register census: the game writes `$D400`-`$D406` (indexed, all three
  voices), `$D416`, `$D417`, `$D418`; it never writes the filter
  cutoff's low bits (`$D415`).
- **Mix-E-Load** (the original tape, the Ultimate Tape Archive's
  `Delta.tap`, 505,231 bytes, SHA-256
  `4e83b918920ac9d65431427eee90c60871ecc28081e7d275a6c3fa9490c287d7`;
  VICE 3.10 with vice-mcp 3.14.0, 11 November 2026). The tape's loader
  calls the program at `$CCDD` (from `$ED4F`), and it runs while the
  rest of the game loads. Its bytes at that moment: `$05`-`$06`, `$0400`-
  `$0FFF` (screen, sprite pointers, character set, twinkle sprites),
  `$BF00`-`$CFFF` (option lists, tables, music driver, program) and
  `$E000`-`$E830` (the scrolling message, ended by `$FF`). One pass of
  its main loop (`$CF67`) a frame plays the tune and reads the joystick;
  every fifth frame it draws a lead phrase and a bass transposition at
  random (`$CE6B`). The SID registers after each of 2,001 passes with
  joystick moves equal VICE's, and two pictures equal VICE's in every
  pixel (`test_mix_e_load.js`, the Music tab). Bug: to put a twinkle past
  x 255 it adds one to `$D010` (`INC $D010` at `$CEC1`) instead of
  setting the bit, and never clears it, so about a third of the twinkles
  are drawn off the screen. "HELLO TAZZS" sits unread at `$BFF4`.

## Video register census

| Register | Use |
|---|---|
| `$D000`-`$D010` | sprite positions, rewritten in every band (multiplexer, panel, icons, title rows) |
| `$D011` | `$5C` in play: extended-colour mode, 25 rows, scroll 4; `$40` (blank) in the bands that rebuild the screen |
| `$D012` | the raster chain (23 writes) |
| `$D015`, `$D01C` | all sprites on and multicolour, once at start-up |
| `$D016` | 38 columns / scroll 7 at the top, `$17` for the icon row |
| `$D018` | `$12`, once |
| `$D019`, `$D01A` | raster interrupt only |
| `$D01E` | sprite-sprite collisions, read in three bands |
| `$D020`-`$D024` | border black; background and the three extended-colour backgrounds from the colour cycle (`colour_cycle_step`) |
| `$D025`-`$D02E` | sprite multicolours and colours per band |

Never written: `$D017`, `$D01B`, `$D01D` (no expansion, no priority
changes) and `$D01F` (background collisions): hits between sprites and
characters are found by reading the screen under each sprite (see Hits).

## Corner cases

- `enemies_wave_timers` writes `STY $029E` at `$9057`, one page below the
  wave timer `$129E` that the neighbouring code uses; nothing reads
  `$029E`. Probably a slip; the effect is that the timer is not cleared
  there.
- `$129F` is written (`$905C`) and never read.
- Buying the speed icon at its top level sets it back to the slowest
  (`icons_update`, `$08CE`); the code that might have done something else
  there is two NOPs.
- `$12D5` is read, its value written back unchanged (`$08D6`), and
  copied into the code at `$34B7`; nothing changes it.
- `unreached_cheat` `$BA00`: a routine nothing calls that would refill
  the lives on F3 and switch off the enemy fire's hits on F5; a trainer left in the
  code.
- Code no instruction reaches: `$175E` (bank the ROMs in and warm-start
  the KERNAL), `$3D13`, `$9D77`; tables nothing reads: `$A000`-`$A07F`.
- **A game over in the shop leaves the credits below nothing, and the
  next shop then crashes the C64.** The shop's icons stay in their slots
  through the game over, and `ship_touch_icons` (`$2BD2`) still tests
  them. The game over moves the sprites, the ship's among them, so an
  icon that the credits can pay for is bought (`$12F9` = 1). About a
  second later `clear_slot_tables` (`$14CA`) sets the credits (`$107C`) to
  0 for the title. `shop_spend_step` (`$2298`) goes on taking one away
  time `$11AA` is 0, one frame in four, until it meets 0 exactly, so it
  goes from 0 to 255. The title stops `$11AA` where it is: at 0 the
  credits then run down by one a frame, and at 2, 4 or 6 they stay at 0
  and the next game is safe.
  When a new game starts, `purchase_state_clear` (`$9C20`) stops the
  payment and leaves the credits as they are. In the first shop
  `icons_update` (`$0888`) lights as many icons as there are credits, with
  `STA $90,X`: with 239 the index wraps round the zero page and writes
  `$0E` over the processor port at `$01`, which banks the ROMs in under
  the running game. *Seen* on the kit's C64 (23 December 2026): with one
  life left and 4, 5 or 6 credits, the ship put on the shield's icon
  (price 7, which kills it); then only fire, for the name and for a new
  game 60 frames after the title came up. 255 credits at the title, 239 in
  the new game, and the crash one frame into its first shop, each time.
  *Reached by the joystick alone* (26 December 2026): the game recorded in
  `reference/delta-demos.js` (`crash`) loses its last life in stage 2's
  first shop with 4 credits, and starts again; the C64 stops in the next
  shop, on frame 3858 (`test_pages.js`).
  With 1 to 3 credits the payment ends in time, and a new game started
  400 frames after the title has 0 again.
- **A bomb sent at a ship further off in rows than in columns never sets
  off steeper than 45 degrees**, unless the ship is straight above or
  below. `enemy_fire_aim` halves both distances until the
  larger is small. On the path for more rows than columns, `$92FB` loads
  the columns' distance (`LDA $12DD`) where the rows' was, and both steps
  are made from it: 1 to 5 pixels a frame across (`$0F7E`, `$0F87`) and as
  many or one fewer up or down (`$0F93`, `$0F9C`). *Shown* by the port: with the rows' distance kept, it
  parts from the game at the first such bomb; with the load copied, it
  does not.
- **The test for an enemy that fires bullets looks at another enemy.**
  `$1201,Y` is meant for the enemy firing, but `sprite_to_screen_ptr`
  (`$2AD8`) has just loaded Y with the X high bit, so the test reads slot
  1, or slot 2 for an enemy at the right of the screen. *Shown* by the
  port in the same way.

## Live tests

| Test | Result |
|---|---|
| Hand-over and play snapshots compared byte for byte (`orientation.md`) | graphics swapped between `$4C00` and `$F0E0`; sprite shapes changed at `$4000`, `$4A00` |
| Raster handlers counted over 50 frames, title and play | listed under The frame |
| Lives at `$12CB`: memory diffed across a death | 3 → 2 |
| RUN/STOP in play, then fire | pause flag 1, sprites still for 25 frames, flag 0 after fire |
| RESTORE in play | no change |
| Score digit 2 poked 0 → 1 | lives 3 → 4, threshold 1 → 2 |
| Seven weapons poked on, one fire press | icon frames `8D 82 85 86 87 88 89 8A`, burst, beams and laser on screen |
| Stage-clear state poked in stage 1 | banner ENTERING ROCKS OF DEATH / STAGE 02, rock rows |
| F1, F3, F5 on the title | `$12CA`, `$0FFC`, `$0FFD` toggled; option sprites shown |
| Stopping checkpoint at `$20C5` in stage 2 | `$01` = `$34`, spawn page `$DD` |
| Stopping checkpoint at `$9960` in the demo | joystick operand `$0F90`, input `$17` |
| Ship placed on shop icon 4 with 7 credits | blink, `$0F03` = 1, credits 0, score 300 |
| Ship placed on shop icon 5 with 2 credits | hit flag set |
| Game over in the shop, then a new game (the kit's C64) | credits 239, crash in the first shop |
| Enemies shot in stage 1 | score up 5 per enemy (50 shown) |
| Two-player game, deaths | turns alternated, lives kept per player |

## Checks behind the pages

### play.html

- The port (`port/src`) holds 296 routines, one for each of the game's but
  `unreached_cheat`, with the copies for each enemy, shot and bullet made
  one. It was run in lockstep with the game's own code on the kit's C64
  from `$1770`, all of RAM (but the processor port and the stack), colour
  RAM and the video chip's and SID's registers compared once a frame: 24
  sessions of 16,000 frames on 23 December 2026, each the same throughout.
  They reach every stage and the ending. Between them they ran all but 40
  of the 9,467 instructions outside `unreached_cheat`, most of the 40 a
  bullet's move in a direction that slot never took.
- `test_play.js` holds the published page: 25 shorter sessions, the page's
  pace and its picture. On the title and in play its main loop goes round
  on the same frames as the C64's, and every picture of play compared is
  the same in every pixel. With every weapon owned the C64 drops a frame
  now and then; over 9,000 such frames the page was never more than six
  frames away.
- The page starts from the listing's memory. The contributor's image of the
  Thalamus disk (`media.json`) unpacks to the same bytes wherever the
  listing has code.

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### index.html

- Stage 1 in an emulator: the score panel at the top, the first formation, and the seven weapon icons with the credit count along the bottom.

### The demonstrations

- `reference/delta-port.js` is the port in a scene without the Play tab's
  clock (`port/page/scene.js`). `test_pages.js` gives it and the kit's C64 the
  same recorded game, a minute long: the sprites, enemies, fire, credits and
  score are the same on each of 2,848 frames, and 91 of 93 pictures are the
  same in every pixel, the other two but for one line (26 December 2026).
  Where the C64 drops a frame for a full screen, a scene does not.
- `test_pages.js` also holds what the pages say: the loop of random numbers,
  the bombs, the waves that cost a credit or go together, the aim, the
  ship's steps, the weapons' times, and the ending.
- An icon flashes for the last 510 frames before its weapon wears off, as
  Commodore User said (`$0F46`-`$0F4C`, run with the whole of play).

### levels.html

- The decoder was checked against all 32 banners read from the game; stage 2's banner was also brought up live in VICE.

### how-it-works.html

- The stars: checked against the game's code in the kit's 6502 simulator over 600 frames.
- Icon 4 bought with 7 credits, and icon 5 touched with 2, were also tried live in VICE.
- The weapons' lifetimes and the credits paid out after a shop: the game's code run in the kit's 6502 simulator (Weapons, above).

### controls.html

- The table and the title keys are the live tests under "Controls" above.

### graphics.html

- Every shape is drawn from the listing's bytes, and the animation lists from `$1300`-`$13FF` as the listing holds them.
- The enemy shapes recorded from the video chip in the wave recordings (`reference/enemies.json`) were compared with the listing: all 90 are the same bytes except shapes 0, 1, 2 and 7, which the game rewrites in play; those four are drawn as recorded.
- The play screen: rebuilt with the site's C64 renderer from a frame recorded in VICE: memory as the frame began and every write to the video chip and the sprite pointers, with the raster line it happened on.
- Compared with VICE's own picture of the same frame, 0 pixels differ.

### music.html

- Every frame the page runs one pass of its main loop on the kit's 6502 simulator, music, joystick, flashing column, twinkle and scrolling message included, and draws the screen from the program's memory.
- The buttons start each tune through `set_tune` at `$C357`, and every frame calls `music_play` at `$BDE4`, both executed by the kit's 6502 simulator over the bytes `$BC00`-`$CFFF` as the game loads them.
- Both run on the kit's 6502 simulator over the bytes `$0400`-`$07FF`, plus the music's note table at `$C226`, which the effects read their pitches from.

### The attack-wave player (levels.html)

- The attack waves of all 32 stages: every group, each enemy drawn with its own sprite and colour, with the state the code keeps for it.
- 31 of the recordings were made by Delta's own code, the bytes on the Source code tab, run in the kit's simulated C64 with nobody at the controls, and stage 29's by the port, which makes all the others again exactly (`port/scripts/record-waves.js --check`). Every enemy's position, sprite and state was written down once a frame from the start of the game (107,150 frames, about 36 minutes, 2,994 enemies).
- The game's own code on the kit's C64, with the cycles the video chip takes from the processor, gives the same 32 recordings (`--c64`): every enemy's place, sprite and state on every frame.
- Checked against VICE, all but stage 29: each stage was also played in VICE from a snapshot with the same stand-ins, and every enemy's position, life and hit points matched the recording on every frame of every group, up to where the stand-in shots began, and leaving out enemies of a group the shots hit that are still exploding when the next group begins: 538,864 enemy-frames with no difference.
- In the heaviest frames (56 times in these stages) the game's interrupts run past the main loop's once-a-frame call on a real C64, so VICE takes one sample fewer there while the enemies move on as usual. The kit's C64 misses frames in the same way when those cycles are counted, three of them in stage 29.
- VICE's own play reached stages 14, 19, 20 and 25 with different game state, the random numbers the enemies use among it, so those were checked in VICE started from the recording machine's memory at a group's first frame.
- Stage 29 had seemed to differ in VICE: an enemy in slot 6 instead of 7 at the end of list 90. That group is one of those hit by the stand-in shots, and the shots were counted by turns of the main loop, which misses two frames in it. Counted that way, the kit's C64 gives VICE's slot 6; counted by frames of the picture, it gives the recording. The stage has not been played in VICE again.
