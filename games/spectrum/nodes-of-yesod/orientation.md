# Orientation — Nodes of Yesod (ZX Spectrum 128K)

## Image

- **Tape image:** `Nodes of Yesod (1985)(Odin Computer Graphics)(128K).tzx` (77,219 bytes; SHA-256 `d477c39d473ce6f03775442f880339a7afbc6dd6a3d0c67daa510719720d44be`). Note: the TOSEC filename carries `(1985)`, matching the original 48K release; the 128K edition's scrolling marquee carries `(C) 1986 ODIN COMPUTER GRAPHICS` and was released in 1986.
- **Machine:** ZX Spectrum 128K (48K ROM paged in by the loader via `$7FFD` bit 4 = 1; requires 128K RAM banks 0, 2, 4, 5, 6, 7 and AY-3-8912).
- **Emulator / runtime:** Booted and measured on the kit's cycle-accurate 128K machine (`kit/spectrum/machine.js` and `kit/spectrum/tapeload.js`) with the official 128K ROMs from ZEsarUX-13.0 (`tools/zesarux/`). On this Debian 12 cloud VM (glibc 2.36), the `ZEsarUX_linux-13.0-ubuntu24_x86_64.tar.gz` binary requires `GLIBC_2.38`, so `check-emulator` was not run on ZEsarUX here; all execution, snapshots, code coverage, bankmaps, AY logging, and lockstep runs were performed on `kit/spectrum/machine.js`.

## Tape blocks and memory map

The tape holds seven items (standard ROM speed, `LD-BYTES` at `$0563`):

| Item | Type | Size | Load address / bank | Notes |
|---|---|---:|---|---|
| `NODES 128` | BASIC program (blocks 2–3) | 27 bytes | BASIC area | `10 LOAD "" CODE : 20 RANDOMIZE USR 20480` (`$5000`) |
| `block 4` | Raw data (flag `$FF`) | 4 bytes | — | Four `$FF` bytes between BASIC and `n1` |
| `n1` | Code (blocks 5–6) | 256 bytes | `$5000` (bank 5) | 128K bank-aware loader; sets `SP = $508C`, calls ROM `LD-BYTES` (`$0563`) for blocks 7–10 |
| `block 7` | Raw data (flag `$FF`) | 6,912 bytes | `$C000–$DAFF`, bank 7 (`$7FFD=$1F`) | "NODES of YESOD 128K" loading screen; displayed as screen 1 (`$7FFD` bit 3 = 1) while blocks 8–10 load |
| `block 8` | Raw data (flag `$FF`) | 36,864 bytes | `$5B00–$EAFF` (`$7FFD=$18`) | Main game image: `$5B00–$7FFF` (bank 5), `$8000–$BFFF` (bank 2), `$C000–$EAFF` (bank 0) |
| `block 9` | Raw data (flag `$FF`) | 16,384 bytes | `$C000–$FFFF`, bank 6 (`$7FFD=$1E`) | 128K title screen, starfield, scrolling marquee, AY-3-8912 music/SFX driver, and intro speech |
| `block 10` | Raw data (flag `$FF`) | 16,384 bytes | `$C000–$FFFF`, bank 4 (`$7FFD=$1C`) | 128K digitized speech samples and playback routine |

Banks 1 and 3 are untouched (`$00` throughout) and never paged in by any `$7FFD` write in the game.

## Loader summary and hand-over

`NODES 128` loads `n1` to `$5000` and jumps to `$5000`. The 72-byte loader sets `SP = $508C`, pages in bank 7 with screen 1 active (`$7FFD = $1F`) and loads the 6,912-byte loading screen to `$C000–$DAFF`, then keeps screen 1 displayed while loading block 8 (`$5B00–$EAFF`, bank 0 at `$C000`), block 9 (bank 6 at `$C000`), and block 10 (bank 4 at `$C000`) through the 48K ROM's `LD-BYTES` (`$0563`). Finally it writes `$10` to `$7FFD` (bank 0 at `$C000`, normal screen 0 in bank 5, 48K ROM) and executes `JP $5B00`.

- **Hand-over snapshot (`work/entry.sna`, copied to `parts/main/work/entry.sna`, `parts/bank-04/work/entry.sna`, `parts/bank-06/work/entry.sna`):** 131,103-byte 128K `.sna` captured at `PC = $5B00`, `SP = $508C`, `$7FFD = $10`.
- **Startup at `$5B00`:** Writes `$10` to `$7FFD`, jumps to `$5B3D`, copies 10 bytes from `$5B5D` to `$C7C4`, builds a 256-byte bit-reversal lookup table at `$FE00–$FEFF` (in bank 0), and jumps to `$9C2B`.

## Boot recipe to title and steady-state gameplay

1. Power on a ZX Spectrum 128K, wait 150 frames for the 128K menu, press `ENTER` for 10 frames (Tape Loader), wait 15 frames, and play the TZX tape.
2. Stop at `PC = $5B00` with `SP = $508C` and `$7FFD = $10` to save `work/entry.sna`.
3. Run 400 frames (~8 seconds) from `entry.sna`: the game plays the digitized welcome speech via bank 6, draws the title screen (Charlie portrait, control menu `1 KEYBOARD` / `2 KEMPSTON` / `3 CURSOR` / `4 INTERFACE II`, Odin logo, starfield, and cyan scrolling marquee), and starts the AY-3-8912 title tune. Save `work/title.sna`.
4. Hold `1` (Keyboard) for 10 frames, release, and run 150 frames: the lunar surface renders with Charlie on the left, Earth in the starry sky, a crater ahead, and the HUD (`ALCHIEMS`, `LIFE /3`, `TIME 0:00:02`) at the bottom. Save `work/play-surface.sna`.

## Interrupts and 128K banking

- **Gameplay IM2:** `I = $9B`, vector table at `$9B00–$9BFF` filled with `$FF`, jumping to `$FFFF` where `JR -13` (`$18` at `$FFFF`, `$F3` at ROM `$0000`) lands at `$FFF4` (`JP $98AB`).
- **Title screen IM2:** `I = $CB` (in bank 6).
- **128K bank-call trampoline (`$99EA`):** Disables interrupts, saves registers and the current bank (`$9A28` -> `$9A29`), reads 3 inline bytes after the `CALL $99EA` (16-bit target address + 8-bit bank number, either `4` or `6`), sets bit 4 (48K ROM), writes `$7FFD`, calls the target with return address `$9A10`, restores the previous bank, pops registers, re-enables interrupts, and returns past the 3 inline bytes.

## Parts

- `parts/main` — Banks 5 (`$5B00–$7FFF`), 2 (`$8000–$BFFF`), and 0 (`$C000–$FFFF`): the complete game engine, room maps, sprites, and tables.
- `parts/bank-04` — Bank 4 (`$C000–$FFFF`): 128K digitized speech bank (5 entry points via `$99EA`: `$C000`, `$C003`, `$C006`, `$C018`, `$C01B`).
- `parts/bank-06` — Bank 6 (`$C000–$FFFF`): 128K title screen, AY-3-8912 music and sound effects driver, and welcome speech (17 entry points via `$99EA`: `$C003` through `$C045`).
