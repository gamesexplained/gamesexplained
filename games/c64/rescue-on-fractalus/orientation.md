# Rescue on Fractalus! — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The emulator

`python3 kit/scripts/tools.py --platform c64 check-emulator` passed 57 of
57 checks on VICE release v4.0.0 (`v4.0.0-linux-x86_64-gui.zip`), so no
workaround from the tool notes was used.

## The image

`fractalus-pal.g64`, the Activision release for Europe (1985, PAL), as
kept by the C64 Preservation Project. SHA-1
`9ff558cd88f58ab494fb1c61e8f8e07998e7886f`, 294,094 bytes. Its header
reads `GCR-1541`: it is a GCR image of the original disk, not a plain
sector image, so it needs true drive emulation (VICE's default).

The directory is headed `XEMAG 2.0`, id `AC`, and lists COPYRIGHT,
`  1985   `, ACTIVISION, TITLE1, TITLE2, TITLE3, LOADER, CODE1, LOGO,
CODE5, CODE6, CODE7, `  1985 L ` and `  1985  R`. Nothing on it is a
crack or a trainer.

The Epyx release for America (1985, NTSC, SHA-1
`9ddbdc1187352dc42086bb0869a6715d764b074a`) was read only for comparison.
Its directory shows two files, RESCUE and ON FRACTALUS, with a fast
loader of its own.

## From power-on to play

1. Hard reset, then autostart the image, file 1 (COPYRIGHT). In
   `kit/c64/vice.py`: `vice.reset(rpc, "hard")`, then
   `vice.autostart(rpc, <image>, 1)`.
2. The Activision screen (drawn by `  1985   `), then the Lucasfilm logo
   (LOGO), show while the rest loads. About 28 seconds after the autostart the LOADER
   file is in memory: `$137E` holds `JMP $18C0`.
3. Arm an execute checkpoint on `$18C0` and let it run. It stops about 89
   seconds after the autostart, with `$01` = `$36`. Save
   `work/entry.vsf` there (the hand-over; the listing is built from it).
4. Let it run. The title (the cockpit with the starting level shown)
   appears between 150 and 200 seconds after the autostart. Saved as
   `work/title1.vsf`.
5. F1 starts play. The launch from the mother ship takes about 20
   seconds, then the cockpit shows MANUAL and the stick flies the ship.
   Saved as `work/play1.vsf` (just after the launch) and
   `work/play-manual.vsf` (22 seconds after F1).

F3 and F5 on the title raise and lower the starting level. F7 starts the
"Demo Droid" demo, in which the game flies itself. Idling at the title for
8.4 minutes (in warp) did not start a demo.

## Steady state

- The hand-over at `$18C0` is a table of 35 `JMP` instructions; the first
  goes to the game's start at `$1929`. That start sets the stack, turns
  the screen off, writes a cartridge signature at `$8000` with a vector
  to `$38DD`, and points the NMI vector at `$FFFA` to `$38CD` (RESTORE
  restarts the game at `$1A89`).
- In play `$01` is `$3D` (RAM under BASIC and the KERNAL, I/O at
  `$D000`). The IRQ vector at `$FFFE` is rewritten by each handler of a
  raster chain (seen at `$3333`, `$339A`, `$33F7`, `$3466`, `$34E2` and
  `$30ED`), which multiplexes the cockpit's sprites.
- The VIC bank switches between `$4000` and `$8000` (`$DD00` bit 1) to
  double-buffer the view: `$D018` = `$79` puts the screen at `$5C00` and
  the bitmap at `$6000` in the first bank.
- `$0400`–`$18BF` holds loader leftovers at the hand-over. The game
  clears it and builds unrolled drawing code and tables there at run
  time; it is excluded from coverage as working state.
- The start-up code at `$63C0`–`$65D6` and `$6800`–`$6919` runs once from
  what becomes the bitmap, so it exists only at the hand-over. That is why
  the listing comes from `work/entry.vsf`.
- Nothing is loaded after the hand-over: the whole game is in memory.

## Where the files land

Each file's bytes searched for in the hand-over snapshot in 16-byte
pieces (`kit/skills/core/10-orient`, step 7):

| File | Lands at | Bytes equal |
|---|---|---|
| COPYRIGHT | `$02D7` (loaded by the autostart; sets `$0302` to `$02E0`) | loader |
| `  1985   ` | `$BF00`, decrypted to `$C800`–`$C96D` | loader |
| ACTIVISION | `$18C0` | 16,789 of 26,241 |
| CODE1 | `$8800` | 6,767 of 10,239 |
| LOGO | `$A000` | 5,223 of 10,001 (only `$A000`–`$B3FF` survives) |
| CODE7 | `$B400` | all |
| CODE5 | `$C000` | all |
| CODE6 | `$E000` | all |
| LOADER | `$1200` | 878 of 880 |
| TITLE1, TITLE2, TITLE3 | nowhere: another game's opening titles, in memory while the logo shows, then loaded over by ACTIVISION | |
| `  1985 L `, `  1985  R` | nowhere | |

The bytes that differ in ACTIVISION and CODE1 are working state the
start-up code writes before the hand-over or tables it builds.

## The loader, in a paragraph

The autostart loads COPYRIGHT, a few bytes at `$02D7` that take over the
BASIC warm-start vector at `$0302`. It loads the file `  1985   ` to
`$BF00` and jumps to `$C970`, which decrypts `$C800`–`$C96D` with a
rolling exclusive-or and then loads the remaining files with a fast loader
of its own, by track and sector. The loading pictures are shown while it
works. Its last step is the LOADER file's code at `$135E`, which fills
memory from `$6000` with `$AA` and jumps to `$18C0`. Not annotated
further, by policy.
