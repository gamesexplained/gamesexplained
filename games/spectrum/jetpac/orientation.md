# Jetpac — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`Jetpac (1983)(Ultimate Play The Game)(16K).tzx` from the TOSEC Sinclair
ZX Spectrum set on archive.org, the original Ultimate release: SHA-256
`76bbe933` (first eight hex digits). Six blocks, all standard ROM-loader
blocks: the BASIC program `JETPAC`, the loading picture `JPSP` (6,912
bytes at `$4000`), and four code blocks `0` (8,192 bytes at `$6000`), `1`
(15 bytes at `$5B80`), `2` (1 byte at `$5CB0`) and `3` (2 bytes at `$5C78`).
Nothing in it is a crack or a trainer. Kept in `work/jetpac.tzx`.

## From power-on to play

1. Start ZEsarUX on a 48K Spectrum through `kit/scripts/tools.py` and load
   the tape with `smartload` (`work/scripts/boot2.py`).
2. The BASIC program sets the colours, plays a few notes, prints JETPAC IS
   LOADING, loads the picture and the four code blocks, and runs
   `PRINT USR 24576`.
3. A breakpoint at `$61E5` (the game's start, after the relocator) gives
   `work/entry.sna`, the hand-over. The menu follows: 1 or 2 for the
   players, 3 or 4 for keyboard or Kempston, 5 starts.
4. `work/play-level1.sna` is level 1 in play, a few seconds after 5.

## Steady state

Interrupt mode 1: the ROM's own interrupt at `$0038` runs every frame,
moving FRAMES on and scanning the keyboard into system variables the game
never reads. The game reads FRAMES to run its frame tick (`$6965`). The
code and data are `$6000`-`$7FFF`; variables, object records and shifted
sprite buffers `$5CF0`-`$5FFF`; the stack below `$5CF0`. Nothing is
reloaded: everything the sixteen planets use is in memory from the start.

## The loader, in a paragraph

The ROM's own loader throughout. `USR 24576` enters the code block, whose
first four bytes (`DI`, `JP $5B80`) jump to the 15-byte relocator, which
moves the block down four bytes and jumps to `$61E5`. That checks the
middle byte of FRAMES, which tape block `3` set to `$83`, and returns to
BASIC when it differs.
