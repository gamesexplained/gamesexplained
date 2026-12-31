# Verified Facts — Nodes of Yesod (ZX Spectrum 128K)

Every claim below was verified directly against the 128K tape image (`Nodes of Yesod (1985)(Odin Computer Graphics)(128K).tzx`, SHA-256 `d477c39d473ce6f03775442f880339a7afbc6dd6a3d0c67daa510719720d44be`), the hand-over snapshot `entry.sna`, the three 100%-covered parts (`main`, `bank-04`, `bank-06`), and live execution in `kit/spectrum/machine.js`.

## Memory & 128K Bank Architecture
- **Tape structure (`media.json`)**: 7 items total — `NODES 128` (27 B BASIC: `10 LOAD "" CODE : 20 RANDOMIZE USR 20480`), `block 4` (4 B `$FF` sentinel), `n1` (256 B 128K loader at `$5000` with 72 B active Z80 code calling ROM `LD-BYTES` at `$0563`), `block 7` (6,912 B loading screen into bank 7 `$C000-$DAFF`), `block 8` (36,864 B main game at `$5B00-$EAFF`), `block 9` (16,384 B bank 6 at `$C000-$FFFF`), `block 10` (16,384 B bank 4 at `$C000-$FFFF`). Hand-over executes `OUT ($7FFD),$10; JP $5B00`.
- **Bank calls (`call_in_bank`, `$99EA`)**: 26 call sites in `main` invoke `CALL $99EA` followed by 3 inline bytes (16-bit target address in `$C000-$FFFF` + 8-bit bank number `4` or `6`). The routine advances the return address by 3, disables interrupts, pages the requested bank via `$7FFD`, calls the target, and restores bank 0 (`$10`).
- **Recycled startup code (`startup_init`, `$5B3D-$5B6E`)**: On boot, `$5B3D` copies 10 sprite-pointer patch bytes (`$5B5D-$5B66`) to `$C7C4`, builds the 256-byte horizontal bit-reversal lookup table at `$FE00-$FEFF`, and jumps to `main_init` (`$9C2B`). During play, `$5B3D-$5B6E` (50 bytes) is overwritten and reused as the memory of the monsters in the last five rooms left (`swap_room_monsters`, `$7B90`).
- **IM2 interrupt handler (`interrupt_handler`, `$98AB`)**: Uses a 257-byte `$FF` vector table at `$9B2A-$9C2A` routing to `$FFFF` (`JR $FFF4` -> `JP $98AB`). Drives bank-6 audio ticks (`$C03C`, `$C015`, `$C030`) at 50 Hz and advances the mission clock.

## World, Rooms & Exploration Mechanics
- **256-room wrapping lunar grid**: Room IDs `$00-$FF` encode `(row << 4) | col` across a 16×16 wrapping map (`$00-$0F` = 16 Lunar Surface screens; `$10-$FF` = 240 Underground Caverns). Room templates live in `room_layouts` (`$B500-$B5FF`) and property flags in `room_flags` (`$B600-$B6FF`).
- **48 item-eligible rooms**: Exactly 48 rooms have bit 7 set in `$B600-$B6FF` (`item_positions`, `$AFEA`). On each new game, `set_up_new_game` (`$8385`) distributes 32 alchiems (8 each of Blue, Red, Magenta, Green — sprites `$62-$65`) and 6 extra lives / gravity-stick refills across these 48 rooms.
- **39 edible-wall rooms**: Exactly 39 rooms have bit 1 set in `$B600-$B6FF`. In these rooms, the Lunar Mole chews through cavern walls in 192 steps in the order of `wall_bite_order` (`$6097-$6156`), one bite a step, by `dig_right` (`$97C3`) and `dig_left` (`$9808`).
- **6 surface rooms with mole burrows (`mole_burrows`, `$603C`)**: Rooms `$02`, `$06`, `$08`, `$09`, `$0C`, and `$0F` are where the mole pops up on the surface (`$5FD4-$601E`). Charlie catches it by touching it (`$5B85-$5BBE`), and it can be let out only underground (`$5E4D`).
- **4 candidate Monolith locations (`monolith_entrance_rooms`, `$8733-$8736`)**: Selected at game start from `$5B09` (`R & $0F`): entrance room is one of `$4C`, `$B4`, `$BC`, or `$C7` (stored at `$A6B8`), and the Monolith itself lies directly below in `room + $10` (`$5C`, `$C4`, `$CC`, or `$D7`, stored at `$A6C0`). The winning alchiem colour (`0..3`) is bits 2-3 of `$5B09`; its sprite number (`$62-$65`) is stored at `$A6CB`. With 8 alchiems of that colour held, the floor opens (`$8592`) when Charlie enters the entrance room.
- **Special rooms**:
  - **6 Teleporter rooms (`$837F-$8384`)**: `$F0`, `$F1`, `$F6`, `$F7`, `$6C`, `$6D`, where every new drifting monster is a whirlwind; its touch displays `"teleporting"` (`$A2D2`) and moves Charlie to another room.
  - **Low-gravity shafts**: Rooms `$16` and `$26` halve Charlie's fall step (3 px/step instead of 6 px/step).
  - **Updraft somersault shaft**: In room `$66` a jump becomes a somersault up the shaft (`$5D65-$5D84`), and landing refills the fall counter (`$A066-$A06F`), so no fall there kills.
  - **Fall-damage threshold**: Falling for `$20` (32) ticks kills Charlie on landing ("splat").
  - **Floor-openable rooms**: Rooms `$43` and `$65` (plus the active Monolith entrance room).

## Player, Monsters, Scoring & Bugs
- **Lives & Gravity Sticks**: Charlie starts with 3 lives (`$5B12`, capped at 9 at `$A213`) and no gravity sticks (`$850E` stores 0 in `gravity_sticks`, `$9D8E`, bits 0..2 of which hold the count; collecting an extra life sets it to 4 at `$A22A`). Down (the A-G and H-L keys) plants a gravity stick (`$9C9F-$9CCE`) for `$0200` steps. While it stands, the three drifting monsters move straight down (`$7F4C-$7F5F`) and burst on reaching the floor (`$7ECB-$7EDB`).
- **Drifting monsters (`monster_kinds`, `$8362`)**: 1 flames, 2 hopper, 3 the bear on a spring (the manual's spring teddy bear), 4 cloud, 5 whirlwind, any other value the red spaceman. A cloud stuns Charlie for `$E0` steps, a whirlwind teleports him. Each touch costs 1 energy and bursts the monster.
- **What the spaceman steals (`spaceman_steals`, `$8006`)**: the newest alchiem held (bits 0-1 of `$5B0B`). It goes to the lowest-numbered item room, other than the current one, with neither an alchiem nor an extra life in it (`$8035-$804F`).
- **The mole's kills (`$5D90-$5DEF`)**: any drifting monster, but the spaceman only in the last of his four appearing frames (`$4F`); that burst also costs Charlie an alchiem (`$8006`). The fourth kill in one visit stops new ones appearing (`monsters_left`, `$837C`). Recalling the mole costs 1 energy (`$5E26-$5E2A`).
- **Path creatures (`path_creatures`, `$A3D6`)**: 94 records: 9 demons, 5 caterpillars, 10 birds, 15 fish, 20 plants, 12 cockroaches, 20 round bugs, the surface rocket, the entrance marker and the Monolith. Only those in the current room and its four neighbours move (`$82BD`). They cross room edges, so one can follow its path through several rooms.
- **The splat (`start_splat`, `$A08C`; scripts at `$AF26` and `$AF41`)**: two sprites drawn with XOR from the same corner. Charlie's body goes through frames `$24`, `$26`, `$28` and the backpack (slot `$FDA0`) through `$23`, `$25`, `$27`; both are held for about 80 interrupts and then run back. The whole splat takes 114 interrupts, seen in the running game.
- **A test that does nothing (`$5E45-$5E4C`)**: `LD A,H / OR L / JP C` after loading the gravity stick's counter. OR clears carry, so the jump is never taken; it looks meant to keep the mole in while a stick stands.
- **A missing jump (`$92C5`)**: the entry for a 4-byte picture with four of its five columns off the left edge sets itself up and then runs on into the mirrored version's set-up.
- **Heart monitor (`draw_heart_monitor`, `$970A`)**: the trace moves slower as energy falls (`$973E-$9747`), and the lives digit flashes red and yellow below `$18` energy (`$9774-$9788`).
- **10-hour mission clock**: Stored as BCD hours/minutes/seconds at `$5B15-$5B17`; reaching `$10` hours triggers `"out of time"`.
- **Maximum 99% completion cap (`game_over_and_score`, `$951F-$95AD`)**: Final percentage is computed as `floor(visited_rooms / 4)` (max 256 / 4 = 64%) + `2 * matching_alchiems` (or `26` if the Monolith is completed) + `lives` (`$5B12`, max 9 at `$A213`) = **64 + 26 + 9 = 99% maximum**. Reaching 100% is mathematically impossible without modifying RAM.

- **Monolith's end**: touching the Monolith in its room (`$9E61-$9E82`) plays the collapse, then speech clips 6 (fast) and 7 in turn, eight times (`$80FB-$8109`), and ends the game with "congratulations" and "and finished nodes of yesod" (`$810B`).

## 128K Audio, Speech & Hidden Discoveries
- **3 two-voice AY-3-8912 tunes (`bank-06`)**: Channel A (with hardware envelope) + Channel C tone using a 60-note period table (`$C2F2-$C369`, `$03BC..$0020`):
  - **Tune 1 (Title, `$C048`, tempo 7)**: 108-step unison intro (`$C58D`), then looping 264-step chA (`$C36A`/`$C43B`) and chC (`$C47C`/`$C54B`).
  - **Tune 2 (Game Over / Victory, `$C052`, tempo 8)**: 96-step chA (`$C5FE`), 192-step chC (`$C663`).
  - **Tune 3 (In-Game, `$C05C`, tempo 15)**: 240-step chA (`$C726`), 240-step chC (`$C81B`).
  - Pressing `DELETE` (Caps Shift + `0`) toggles music with a 50-frame debounce (`$C2B4`).
- **What the speech says** (heard by `air` (steward), 31 December 2026; the triggers are from the code and fit the words): title, "Welcome to the Nodes of Yesod, from the Odin Computer Graphics team", in an English accent; clip 1 "Burp!" (the mole gets through a wall); 2 "Your energy is running out" (energy low, `$9C5E`); 3 "Help!"; 4 "That hurt!"; 5 "Oh wow!"; 6 a cry of pain; 7 "Ouch!". Clips 3 to 7 are picked at random on a fatal fall (`$A0EB`), a stun (`$A34A`) and a teleport (`$A2A1`).
- **1-bit PCM speech (`bank-04` + `bank-06` intro)**: 7 in-game speech clips in bank 4 (`$C1C3-$F514`) plus a 6,400-byte title intro clip in bank 6 (`$D728-$F027`), played through the beeper alone. A six-bit loudness steps every 64 bytes: bits 5-4 set the beeper's level (port `$FE`), and bits 3-0 go to the AY's data port `$BFFD`. The player never selects a volume register, so those writes land in register 1 in bank 4 (register 0 in bank 6), a pitch register, with every volume at 0. Run on the kit's machine, clip 1 made 10,410 writes to register 1; register 8 got one 0 before the clip and its saved value back after it.
  - The routines that silence the chip first (`save_and_mute_ay`, `$C163`; bank 6 `$D65E`) have a table of 14 values that would turn channel A's tone on at period 1, the usual set-up for playing samples through a volume register. The loop never moves its pointer, so every register gets the table's first byte, 0. Bank 4's loop also counts registers 14 to 1 where the table is laid out for 13 to 0.
- **Sound effects (`bank-06`)**: each sweep adds a step to channel B's period every frame and flips bit 7 of it, so the note jumps between two pitches. The sweeps at `$C194` and `$C19E` have no caller. `$C00C` (`start_noise_sfx`, `$C11E`) is the burst, with two more entries, `$C00F` and `$C012`, that nothing calls; `$C02A` stops channel B, and makes no sound.
- **12.8-hour secret title marquee (`bank-06`, `$CCA5-$CE9F`)**: The title scroller starts with `"(C) 1986 ODIN COMPUTER GRAPHICS"` (`$D2EB`, 31 chars), then loops the 1,130-character main marquee (`$CEA0`), decrementing `$CC04` before each pass (it starts at `0`, so the first decrement makes it 255). Only after **255 full loops** (`(31 + 255 × 1,130) × 8 frames / 50 Hz = 46,108.96 s = 12 hours 48 minutes 29 seconds`) does it reveal the secret credits message at `$CCA5` naming the full Odin team (Stoo, Col, Robby, Wonga, Sponge-Head, Keith, Laurie, Phetty, Tommy, Steve, Max Count, Andeee, Lynn, Cathy, Neil, and Paul the Boss).
- **Hidden strings & developer remnants**:
  - A scrap of the makers' symbol table at `$DB96-$DBFE`: labels `AST12` to `AST18`, with the addresses of Charlie's frames 12 to 18 (`$BC06` to `$BE7C`).
  - A second swim for the fish at `$A8CA`, with its two halves at `$AAB6` and `$ABAE`, which no creature's record points to.
  - `" I LOVE HEATHER - MAX X X X!  Welcome to Nodes of Yesod, from :-  MAX B. COUNT  - and everyone else! "` in both bank 4 (`$C0EE`) and bank 6 (`$D5E9`).
  - `"{1986 o|c|g| all rights reserved"` in `main` (`$8A20-$8A40`), never displayed.
  - `"KING OF THE PILE"` in bank 6 (`$D584-$D593`) plus Z80 assembler register fragments (`$D504-$D583`).
  - Three uncalled tape-saver stubs left in `main` (`$B39A-$B3BA`), `bank-04` (`$F51B-$F53B`), and `bank-06` (`$D4E3-$D503`), each jumping to `$04C6`, four bytes into the ROM's `SA-BYTES` (`$04C2`).
  - Uncalled 21-byte routine in `main` (`print_byte_as_letters`, `$8538-$854C`) that prints a byte as two letters, A to P, one for each half, or the low half alone when carry is clear.

## The listing's error rate

- **Sample, seed 1986** (`gemini-4-neon`): 8 of 60 comments wrong, before the main program was annotated again.
- **Sample, seed 1433** (`claude-opus-5-6`): 60 of 543 comments, 6 wrong (10 %, 95 % interval 4.7 to 20.1 %): details of timing, a register, an address. All corrected.
- **Audit** (`claude-opus-5-6`): all 543 comments, 94 corrected, and 10 claims in this file. Most were universal words that missed a case, counts one off, and what the two banks' comments said a sound was for.
- **Sample, seed 7741** (`claude-opus-5-6`): 60 of 543 comments, 4 wrong (6.7 %, 95 % interval 2.6 to 15.9 %), each a general statement that missed an exception (`$5B6F`, `$7C4D`, `$8B21`, `$9D34`). All corrected.
