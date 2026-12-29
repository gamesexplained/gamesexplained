# Road Runner — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`road_runnermindscape_1988.g64`, 325,814 bytes, a GCR image of a 5.25-inch
disk. Disk name `MINDSCAPE INC`, id `CE`. It is Mindscape's US release of
1988. It shows no trainer, menu, or cracker's message. Eight of the files
are stored with every byte EORed with `$FF`, their sector links included,
so the directory gives those a wrong load address and length
(`media.json`). One sector cannot be read by the DOS and belongs to no file.

Emulator: vice-mcp v4.0.0. `check-emulator` passed all 57 of its checks on
24 December 2026.

## From power-on to play

1. Reset, then autostart the image (`autostart()` in `kit/c64/vice.py`),
   in warp. No drive settings are needed.
2. Mindscape's picture appears, then the title page.
3. Press fire on the joystick in **port 2** on the title page. The credits
   appear. Press fire again. LEVEL 01 loads three files and starts.

The snapshots in `work/`:

| Snapshot | Taken |
|---|---|
| `preload.vsf` | in the start program, before RUNLOADER is loaded |
| `entry.vsf` | at the first instruction of the game, the listing's `--entry` |
| `title.vsf` | on the title page |
| `level1-loaded.vsf` | level 1 loaded, before play; the listing is made from it |
| `play.vsf` | in play on level 1 |
| `lv1.vsf` to `lv16.vsf` | each level at the main loop, by the poke in `cheats.md` |

`listing.py` takes `work/level1-loaded.vsf`. The disassembler is rebuilt
from `symbols.json` with the same snapshot.

## Steady state

`$01` ends in `%01` in play, so the hardware vectors are read from RAM:
the interrupt vector `$FFFE` changes with each handler of the chain and
`$FFFA` holds `$B140`. Program at `$8000`-`$CF9E`, sprites at
`$5000`-`$7FFF`, music at `$EC00`-`$FEB0`. Each level loads a character
set, a map, and a level file. `facts.md` has the memory map.

## The loader, in a paragraph

BOOT loads over BASIC's vectors and loads C64. C64 puts a fast loader
behind the KERNAL's `LOAD`; it also undoes the `$FF`. It loads STARTUP,
which shows Mindscape's picture, loads the sprites, the letters, and the
music by name, and then RUNLOADER at `$6000`. RUNLOADER loads the program
and starts it. A file KERLOAD on the disk is a small loader that the chain
does not use. Not annotated further, by policy.
