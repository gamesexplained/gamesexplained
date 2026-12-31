# Verified Facts — Nodes of Yesod (ZX Spectrum 128K)

Every claim below was verified directly against the 128K tape image (`Nodes of Yesod (1985)(Odin Computer Graphics)(128K).tzx`, SHA-256 `d477c39d473ce6f03775442f880339a7afbc6dd6a3d0c67daa510719720d44be`), the hand-over snapshot `entry.sna`, the three 100%-covered parts (`main`, `bank-04`, `bank-06`), and live execution in `kit/spectrum/machine.js`.

## Memory & 128K Bank Architecture
- **Tape structure (`media.json`)**: 7 items total — `NODES 128` (27 B BASIC: `10 LOAD "" CODE : 20 RANDOMIZE USR 20480`), `block 4` (4 B `$FF` sentinel), `n1` (256 B 128K loader at `$5000` with 72 B active Z80 code calling ROM `LD-BYTES` at `$0563`), `block 7` (6,912 B loading screen into bank 7 `$C000-$DAFF`), `block 8` (36,864 B main game at `$5B00-$EAFF`), `block 9` (16,384 B bank 6 at `$C000-$FFFF`), `block 10` (16,384 B bank 4 at `$C000-$FFFF`). Hand-over executes `OUT ($7FFD),$10; JP $5B00`.
- **Bank-call trampoline (`bank_call_trampoline`, `$99EA`)**: 26 call sites in `main` invoke `CALL $99EA` followed by 3 inline bytes (16-bit target address in `$C000-$FFFF` + 8-bit bank number `4` or `6`). The trampoline advances the return address by 3, disables interrupts, pages the requested bank via `$7FFD`, calls the target, and restores bank 0 (`$10`).
- **Recycled startup code (`startup_init`, `$5B3D-$5B6E`)**: On boot, `$5B3D` copies 10 sprite-pointer patch bytes (`$5B5D-$5B66`) to `$C7C4`, builds the 256-byte horizontal bit-reversal lookup table at `$FE00-$FEFF`, and jumps to `main_init` (`$9C2B`). During play, `$5B3D-$5B6E` (50 bytes) is overwritten and reused as the 5-room monster-persistence ring buffer (`monster_engine`, `$7B90`).
- **IM2 interrupt handler (`im2_isr`, `$98AB`)**: Uses a 257-byte `$FF` vector table at `$9B2A-$9C2A` routing to `$FFFF` (`JR $FFF4` -> `JP $98AB`). Drives bank-6 audio ticks (`$C03C`, `$C015`, `$C030`) at 50 Hz and advances the mission clock.

## World, Rooms & Exploration Mechanics
- **256-room wrapping lunar grid**: Room IDs `$00-$FF` encode `(row << 4) | col` across a 16×16 wrapping map (`$00-$0F` = 16 Lunar Surface screens; `$10-$FF` = 240 Underground Caverns). Room templates live in `room_template_map` (`$B500-$B5FF`) and property flags in `room_flags_map` (`$B600-$B6FF`).
- **48 item-eligible rooms**: Exactly 48 rooms have bit 7 set in `$B600-$B6FF` (item coordinates at `$AFE9`). On each new game, `set_up_new_game` (`$8385`) distributes 32 alchiems (8 each of Blue, Red, Magenta, Green — sprites `$62-$65`) and 6 extra lives / gravity-stick refills across these 48 rooms.
- **39 edible-wall rooms**: Exactly 39 rooms have bit 1 set in `$B600-$B6FF`. In these rooms, the Lunar Mole chews through cavern walls in 192 steps using `mole_dig_table` (`$6097-$6156`) via `mole_dig_coroutines` (`$97C3` / `$9808`).
- **6 surface mole holes (`surface_mole_holes`, `$603C`)**: Rooms `$02`, `$06`, `$08`, `$09`, `$0C`, and `$0F` are where the mole pops up on the surface (`$5FD4-$601E`). Charlie catches it by touching it (`$5B85-$5BBE`), and it can be let out only underground (`$5E4D`).
- **4 candidate Monolith locations (`monolith_entrance_rooms`, `$8733-$8736`)**: Selected at game start from `$5B09` (`R & $0F`): entrance room is one of `$4C`, `$B4`, `$BC`, or `$C7` (stored at `$A6B8`), and the Monolith itself lies directly below in `room + $10` (`$5C`, `$C4`, `$CC`, or `$D7`, stored at `$A6C0`). The winning alchiem color (`0..3`) is stored at `$A6CB`. Collecting 8 alchiems matching `$A6CB` opens the floor (`$8592`) in the entrance room.
- **Special rooms**:
  - **6 Teleporter rooms (`$837F-$8384`)**: `$F0`, `$F1`, `$F6`, `$F7`, `$6C`, `$6D` (displays `"teleporting"` from `$A2D2`).
  - **Low-gravity shafts**: Rooms `$16` and `$26` halve Charlie's fall step (3 px/step instead of 6 px/step).
  - **Updraft somersault shaft**: In room `$66` a jump becomes a somersault up the shaft (`$5D65-$5D84`), and landing refills the fall counter (`$A066-$A06F`), so no fall there kills.
  - **Fall-damage threshold**: Falling for `$20` (32) ticks kills Charlie on landing ("splat").
  - **Floor-openable rooms**: Rooms `$43` and `$65` (plus the active Monolith entrance room).

## Player, Monsters, Scoring & Bugs
- **Lives & Gravity Sticks**: Charlie starts with 3 lives (`$5B12`, capped at 9 at `$A213`) and no gravity sticks (`$850E` stores 0 in `$9D8E`, bits 0..2 of which hold the count; collecting an extra life sets it to 4 at `$A22A`). Pressing Fire drops a gravity stick (`$9CA5`, `$0200` ticks) that freezes monsters in the current room.
- **Monster hazards**: Type 4 stuns Charlie for `$E0` ticks; Type 6 (the Red Mugger) steals one collected alchiem and relocates it to another cavern room.
- **10-hour mission clock**: Stored as BCD hours/minutes/seconds at `$5B15-$5B17`; reaching `$10` hours triggers `"out of time"`.
- **Maximum 99% completion cap (`game_over_and_score`, `$951F-$95AD`)**: Final percentage is computed as `floor(visited_rooms / 4)` (max 256 / 4 = 64%) + `2 * matching_alchiems` (or `26` if the Monolith is completed) + `lives` (`$5B12`, max 9 at `$A213`) = **64 + 26 + 9 = 99% maximum**. Reaching 100% is mathematically impossible without modifying RAM.

- **Monolith's end**: reaching the Monolith's room with its floor open plays the collapse, then speech clips 6 (fast) and 7 in turn, eight times (`$80FB-$8109`), and ends the game with "well done" (`$810B`).

## 128K Audio, Speech & Hidden Discoveries
- **3 two-voice AY-3-8912 tunes (`bank-06`)**: Channel A (with hardware envelope) + Channel C tone using a 60-note period table (`$C2F2-$C369`, `$03BC..$0020`):
  - **Tune 1 (Title, `$C048`, tempo 7)**: 108-step unison intro (`$C58D`), then looping 264-step chA (`$C36A`/`$C43B`) and chC (`$C47C`/`$C54B`).
  - **Tune 2 (Game Over / Victory, `$C052`, tempo 8)**: 96-step chA (`$C5FE`), 192-step chC (`$C663`).
  - **Tune 3 (In-Game, `$C05C`, tempo 15)**: 240-step chA (`$C726`), 240-step chC (`$C81B`).
  - Pressing `DELETE` (Caps Shift + `0`) toggles music with a 50-frame debounce (`$C2B4`).
- **1-bit PCM speech (`bank-04` + `bank-06` intro)**: 7 in-game speech clips in bank 4 (`$C1C3-$F514`) plus a 6,400-byte title intro clip in bank 6 (`$D728-$F027`), played through both the beeper (`$FE`) and AY volume (`$BFFD`) with a 4-bit amplitude envelope stepping every 64 bytes.
- **12.8-hour secret title marquee (`bank-06`, `$CCA5-$CE9F`)**: The title scroller starts with `"(C) 1986 ODIN COMPUTER GRAPHICS"` (`$D2EB`, 31 chars), then loops the 1,130-character main marquee (`$CEA0`), decrementing `$CC04` (initialized to `0`, so it wraps 255 times) on each wrap. Only after **255 full loops** (`(31 + 255 × 1,130) × 8 frames / 50 Hz = 46,108.96 s = 12 hours 48 minutes 29 seconds`) does it reveal the secret credits message at `$CCA5` naming the full Odin team (Stoo, Col, Robby, Wonga, Sponge-Head, Keith, Laurie, Phetty, Tommy, Steve, Max Count, Andeee, Lynn, Cathy, Neil, and Paul the Boss).
- **Hidden strings & developer remnants**:
  - `" I LOVE HEATHER - MAX X X X!  Welcome to Nodes of Yesod, from :-  MAX B. COUNT  - and everyone else! "` in both bank 4 (`$C0EE`) and bank 6 (`$D5E9`).
  - `"{1986 o|c|g| all rights reserved"` in `main` (`$8A20-$8A40`), never displayed.
  - `"KING OF THE PILE"` in bank 6 (`$D584-$D593`) plus Z80 assembler register fragments (`$D504-$D583`).
  - Three forgotten `SA-BYTES` (`$04C2`) tape-saver stubs left in `main` (`$B39A-$B3BA`), `bank-04` (`$F51B-$F53B`), and `bank-06` (`$D4E3-$D503`).
  - Unreferenced 21-byte debug hex-print routine in `main` (`$8538-$854C`).
