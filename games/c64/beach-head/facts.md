# Beach-Head — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

Access Software disk, version 1, the protected original. Files: BEACH-HEAD
(compiled BASIC loader), MAIN (BASIC, $0801-$196B), SPRITES/SPBLOCK
(sprite store, loaded at $3F00, moved to $E000-$FDFF by
sprite_store_move $3F80), HICODE ($6580-$BFFF), LOCODE ($1E00-$3FFF),
TOPTEN and FILTER (sequential files MAIN reads and writes).

## Memory layout

| Thing | Where |
|---|---|
| MAIN, the BASIC menu, top ten and filter screens | $0801-$196B |
| Panel and menu text screen | $0400-$07E7 |
| LOCODE: sound, interrupt, sprite mover, timers, panel, shared routines | $1E00-$3BFF |
| Filter cutoff settings (8 bytes, one per stage plus explosions) | filter_settings $2040-$2047 |
| Colour buffer, copied to colour RAM by the interrupt | $3C00-$3F1F |
| Stage character set, screen, sprite pointers, sprite shapes (VIC bank 1) | $4000-$47FF, $4800-$4BE7, $4BF8-$4BFF, $5000-$657F |
| HICODE: title, the six stages, patches | $6580-$95F1 |
| Game variables | $9600-$97CF |
| Row address tables | $9800-$987C |
| Beach column pointers | $9900 (low), $9A00 (high) |
| Packed pictures and their character sets | map $9B00, passage $A1B2, sea view $A66E, fortress $AA48, title $AFEC |
| Beach object lists, 3 bytes per object | $B3B2-$B8E5 |
| Shared scenery character set, beach extras | $B8E6, $BD20 |
| Message table (screen codes) | text_table $BDCA |
| Skill tables, 17 × 4 bytes | $BED8-$BF1B |
| Sprite store: per-stage lists, then packed shape records | $E002-$E337, $E342-$FDC0 |

## Timing

- The raster interrupt at line $CE runs once a frame: the velocity mover
  ($2E00), the joystick latch ($3132) and 40 frame timers ($314C,
  counts $9688+n, flags $96B0+n, reloads $96D8+n).
- The stages' main loops do not wait for a frame: each runs its checks
  as fast as it can and leaves the pace to the interrupt's movers and
  timers.
- $3000 writes 0 to $DC0E, leaving CIA 1's time-of-day clock set for 60 Hz
  mains; on PAL every wait timed on it runs 1.2 times as long.
- *live* (16 December 2026, PAL): CIA 2's time-of-day clock gained about
  8.3 seconds in every 500 frames (10 s), five sixths of real time.

## Controls

- Joystick in port 2 (latched by the interrupt into joystick_latch).
- Commodore key pauses (check_pause_key $37E2); the pause waits 48 frames,
  then ends when the key is down again.
- CTRL ends the game (check_abort_keys $380C, $381E): result code 2, no
  score entry.
- Menu keys in MAIN: 1-8 start, F filter settings, B border colour, T top ten.

## Graphics

- Each stage unpacks a picture with unpack_picture $3414 (the first byte
  of every picture, always 9, is skipped) and its character set with
  $3499.
- Sprite shapes are packed records in the store: a first byte $40 means
  (offset, value) pairs up to $FF over a cleared shape; $00 means 63 raw
  bytes follow (copy_sprite_shape $3656). Each stage's list names its
  shapes from $40 up; stage 6 copies 86 shapes, filling $5000-$657F.
- The beach scrolls a 256-column map: each column's objects come from the
  lists at $B3B2 through the pointers at $9900/$9A00.

## Mechanics

- Skill: $2D68 writes the skill tables ($BED8-$BF1B, entry skill - 1)
  into instruction operands across the game.
- Scores are BCD; adders $3772-$3787 add 100 to 9,000. MAIN turns the
  BCD bytes into a number (lines 800-860), so every score is a multiple
  of 100.
- Passage ship through: 3,000 (award_passage_ship $2400). Recon plane:
  2,000. Battleship: 2,000 (pay_battleship_sunk $928A). Carrier: 10,000
  (finish_carrier_sinking $7CF1). Ships over four: 2,000 each, in steps
  of 100 (count_extra_ship_bonus $2410). Beach: bunker 800, enemy tank
  1,000, machine gun 400, tower 600 (check_shell_hits_object $856F).
  Fortress target: 2,000 ($88F2). Fortress destroyed: 10,000 × (skill + 1)
  (award_fortress_bonus $6684).
- The fortress cannon is a countdown, not aimed fire: delays 255, 220,
  180 or 120 frames by skill ($BF18), then swings shape by shape
  (step_fortress_cannon $87AF).
- Idle timeout: check_idle_timeout $39DF ends a real game with result
  code 2 when CIA 2's clock reaches one minute without stick movement.
  *live* (16 December 2026): from `play-recon.vsf`, whose clock already
  read about 15 seconds, the game ended after about 3,000 frames, $9608 = 2,
  and MAIN showed the scores, the title and the menu. A full minute of the
  clock is about 72 s on PAL.
- A tank the fortress gun destroys restarts the whole beach with the next
  tank, and wait_lower_spawn_reload $9513 lowers spawn_skip_reload by one,
  so each later beach places more objects (animate_cannon_shot $880F).
- Copy protection: $1F4F, $1FD4 and $6697 compare bytes the loader leaves
  at $029E, $03FF and $07FF; a mismatch points the VIC at the wrong memory.

## Data tables

See the memory layout. text_table $BDCA holds 24 messages; CLEAR (offset
$D0) and DIRECT HIT ($D6) are never printed.

## Sound

No music. Sound effects only, made by LOCODE routines ($1E00-$2400),
each stage setting the SID filter from filter_settings $2040+X via
$35C2. The hidden F menu changes the cutoffs and saves them to FILTER.

## The listing's error rate

Sample seed 1612: 60 comments drawn from 1,114, checked by
claude-opus-5-5. 7 were wrong in a detail (11.7 %, 95 % interval 5.8 %
to 22.2 %; the checker may have missed some): a routine's start address
one instruction late, a loop's byte count, a shell's end that holds only
for a miss, a sprite said to be set by a routine that sets only the
first shape of each pass, two sprite widths, and a cannon shape called
vertical one step early. All 7 were corrected, with 13 other sprite
comments that repeated the pass claim, one that repeated the width, and
34 that said "once a frame" of routines the main loops call, which run
once a pass. An audit of every comment is recommended.

## Live tests

- 16 December 2026, VICE 4.0.0 (x64sc, PAL), from `play-recon.vsf`, no
  input for 4,500 frames: idle timeout fired, result code 2, back to the
  menu.
- 16 December 2026, from `menu.vsf` during the demo's beach: stick and
  fire ended the demo and gave the player the beach.
- Each stage's screen, reached by setting PC to its entry from the map's
  main loop: `reference/*.png`.
- The splash's shapes last about 2, 4, 8, 16 frames ($67-$6A; the 32 set for $6B is
  replaced by 14 at once), then 14, 12, 10, 8, 6, 4, 2 ($6B-$71) (grow_shell_splash,
  fade_shell_splash, shorten_splash_step).

