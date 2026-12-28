# Atic Atac — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

- File: `work/Atic Atac (1983)(Ultimate Play The Game).z80` (not committed; copied to `work/atic-atac.z80` during setup).
- Format: ZX Spectrum 48K `.z80` snapshot (v1/v2/v3 format, 48K hardware), representing Ultimate Play the Game's original 1983 48K ZX Spectrum release (Ashby Computers and Graphics Ltd., Ashby-de-la-Zouch).
- No trainer or crack patch was added; the snapshot captures the game's original code and data in RAM (`$6000`–`$D504`), with the entry stub at `$6000` (`entry_point`).

## From power-on to play

1. Start ZEsarUX 13.0 on port `10000` as a ZX Spectrum 48K (`kit/skills/spectrum/tool-zesarux`):
   `zesarux --noconfigfile --machine 48k --vo null --ao null --enable-remoteprotocol --remoteprotocol-port 10000`
   - Note on `check-emulator`: 46 of 50 checks passed on this host (4 audio/video-related checks differ under `--vo null --ao null`, while memory read/write, CPU stepping, breakpoints, keyboard injection, and screen capture all passed cleanly).
2. Load `work/atic-atac.z80` via `smartload()` and save `work/entry.sna` at the game entry point (`$6000`).
3. Let the game run to the title/options menu (`title_menu_loop`, `$7C2F`), where the player selects:
   - Control method (`1` Keyboard, `2` Kempston Joystick, `3` Cursor Joystick)
   - Character (`4` Knight, `5` Serf, `6` Wizard)
   - `0` Start Game
   Save `work/menu.sna` and `reference/title.png`.
4. Press `4` (Knight), `5` (Serf), or `6` (Wizard) and then `0` (Start Game) — or wait for the character to materialise (`player_materialise`, `$8CB7`) in Room `$00` (the Entrance Hall).
5. Save `work/play-knight.sna` (and reference screenshots `reference/play-knight.png`, `reference/play-wizard.png`, `reference/play-serf.png`, `reference/play-explore.png`, `reference/room-wizard.png`) once the character has materialised and the main loop (`main_loop`, `$7DC3`) is running.

## Steady state

- **Interrupt mode:** Standard ZX Spectrum 48K IM 1 (`$0038`), keeping the ROM's 50 Hz `FRAMES` counter at `$5C78`–`$5C7A`. The game disables interrupts (`DI`) at `$6000` (`entry_point`), sets `SP = $5E00`, and polls `FRAMES` / runs its own 50 Hz pacing inside `tick_50hz` (`$7EB2`) and `noop_and_pacer` (`$807A`).
- **Banking:** 48K fixed memory map (no 128K paging).
- **Code and data layout:**
  - `$4000`–`$57FF`: ZX Spectrum screen bitmap (playfield on the left 24×24 character cells, Scroll HUD on the right 8 columns).
  - `$5800`–`$5AFF`: ZX Spectrum colour attributes.
  - `$5B00`–`$5CAF`: Printer buffer & ROM system variables (excluded from coverage).
  - `$5CB0`: 1-byte indirect jump gadget (`$E9` = `JP (HL)`), jumped to by `dispatch_object` (`$7E7E`).
  - `$5E00`–`$5EFF`: Runtime game variables (stack grows down from `$5E00`, variables sit at `$5E00`–`$5EFF`: current room, wall colour, health, lives, inventory FIFO, visited-room bitmap, score, clock, percentage explored).
  - `$6000`–`$600C`: `entry_point` stub (jumps to `$7C19`).
  - `$600D`–`$7C18`: Initial object/door/room template tables (copied to runtime buffers `$EA90`–`$FFFF` on new game by `copy_init_tables`, `$8D61`).
  - `$7C19`–`$A4BD`: Main Z80 program code (9,271 bytes across 24 code runs; plus small embedded dispatch/lookup tables).
  - `$A4BE`–`$D504`: Graphics, room polygon vectors, scroll HUD tiles, custom font, and sprite data.
  - `$EA90`–`$FFFF`: Runtime object, monster, boss, item, and door arrays (copied from `$600D`–`$757C` at game start).
- **Reloading:** None. The entire game is a single 48K memory-resident load.

## The loader, in a paragraph

The original 1983 cassette uses a standard BASIC/machine-code loader that displays the 8-colour Atic Atac loading screen (captured in `reference/loading.png`), loads the 48K game block into `$6000`–`$D504`, places `$E9` (`JP (HL)`) at `$5CB0`, and enters `entry_point` (`$6000`). Because the working image is a `.z80` snapshot taken after loading, the tape loader itself is not present in the snapshot and is not annotated.
