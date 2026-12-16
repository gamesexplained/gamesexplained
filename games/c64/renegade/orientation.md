# Renegade — orientation

How to get from the contributor's own copy to the analysed state.

## The image

`renegade[imagine_1987](pal).zip`, one G64 disk side (`work/renegade.g64`,
SHA-256 `694652d0…94a8`): Imagine's 1987 European release, an original
disk with no crack intro or trainer. The directory holds three files:

| File | Loads at | Bytes | What |
|---|---|---|---|
| `LOADER` | `$0316` | 233 | boot program; loading it over the KERNAL vectors starts it |
| `F` | `$4000` | 1,023 | fast loader; sends drive code, loads `RENEGADE` by name, `jmp $A3CB` at `$42D9` |
| `RENEGADE` | `$0200` | 65,018 | the whole game, `$0200`-`$FFF9` |

Three runs of sectors on track 19 are marked used but hold only `$01`
filler (`media.json`).

## From power-on to play

1. Attach the image to drive 8 in VICE (`kit/c64/vice.py`, x64sc PAL) and
   type `LOAD"*",8,1`. `LOADER` starts itself, loads `F`, and `F` loads the
   game with the screen blanked. There is no loading picture.
2. The game starts at `reset_entry` (`$A3CB`). The title page (the
   RENEGADE graffiti) and the hi-score page take turns about every five
   seconds (`title_loop`, `$9534`).
3. Fire on the joystick in port 2 starts level 1 (the subway).
4. Snapshots in `work/`: `entry.vsf` at the first instruction of
   `$A3CB` (a breakpoint there; the source of the listing), `title.vsf`
   on the title page, `play-round1.vsf` in level 1 with the gang walking
   in. Copies are in the project folder `renegade/work/`.

## Reaching the other levels

`$20` is the level (0-6). From `play-round1.vsf`, break at `$A40D` (the
top of `main_loop`), poke the state of level N-1 (`$20`, `$1F` and the
table pointers `$60`-`$71`, listed in `facts.md`), push `$A40C` as a return
address (`$01FE` = `$0C`, `$01FF` = `$A4`, SP = `$FD`) and set PC =
`$A318` (`advance_level`). The game then runs its own move into level N.
Level 3 (the pier gang) must be reached from level 2's state, because it
keeps level 2's screen. All seven were reached this way on 16 December
2026; the screenshots in `reference/` were taken from them.

## Steady state

- `$01` = `$35` all the time: RAM everywhere but `$D000`-`$DFFF` (I/O).
- VIC bank 3 (`$C000`-`$FFFF`): play screen `$EC00`, level charset `$F000`
  (copied there per level), title screen `$FC00` and hi-score screen
  `$F800` with the charset `$D800` (RAM under I/O).
- Raster interrupts (vector `$FFFE`): `irq_top` at line `$6A`,
  `irq_multiplex` for the sprites reused lower down, `irq_bottom` at line
  `$EA`. NMI (RESTORE) goes to `$A3C5`.
- Nothing is loaded after the start: every level, tune and sprite is in
  the one file.
