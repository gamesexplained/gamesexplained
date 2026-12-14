# Knight Lore — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`Knight Lore (1984)(Ultimate Play The Game).tzx` from the TOSEC set
(ZX Spectrum TOSEC v2017-11-01), 40,073 bytes, SHA-256
`ade436ce13bb9ad8a60b53d3bffbfc5e13bf27e3db57a31ff7bbb3c653443c6f`,
copied to `work/knight-lore.tzx`. TOSEC names it the original Ultimate
release, with no `[a]`, `[h]` or `[t]` flag. The TZX's archive block says
"Ultimate - Ashby Computers & Graphics, 1984" and "File created by
OmikroN Software 1998".

The header of the file is a TZX 1.10. It holds a standard-speed BASIC
program `KNIGHT` (1,037 bytes) and then three blocks in groups the TZX
names "SpeedLock 1 Block 1" to "Block 3": each a clicking lead-in (pure
tones of 2,254 T-state pulses broken by pairs of 715 T-state pulses),
a sync and a pure data block at 565 and 1,130 T-state pulses (about one
and a half times the ROM's speed, whose pulses are 855 and 1,710). `kit/spectrum/media.py` lists them as blocks 69 (22
bytes), 136 (6,914 bytes) and 203 (30,722 bytes).

There is one release on the image and no trainer or menu of a cracker's.

## From power-on to play

1. Start the emulator (`python3 kit/scripts/tools.py --platform spectrum
   zesarux`), `hard-reset-cpu`, then `smartload` the `.tzx`. ZEsarUX
   types `LOAD ""` and plays the tape at a Spectrum's pace once the
   Speedlock blocks begin (about 18 s in, PC near `$F230`).
2. The loading picture fills in line by line, the attributes last. Then
   the main block loads for about two minutes.
3. Hand-over: with the PC in the loader (`$F000` and up), arm the
   checkpoint `PC<F000H and PC>5FFFH` and run. It fires at `$6100`
   (about 190 s after the `smartload`), the loader's jump into the game,
   with SP `$60FE` and IX `$D900`, the end of the main block. Saved as
   `work/entry.sna`.
4. From `entry.sna`, 100 frames reach the menu (KNIGHT LORE, 1 Keyboard,
   2 Kempston joystick, 3 Cursor joystick, 4 Interface II, 5 Directional
   control, 0 Start game). Holding `0` for 10 frames and then 300 more
   frames reach the first room with Sabreman standing in it:
   `work/play-room1.sna`.

## Steady state

The game runs with interrupts disabled (`DI` at `$6100`; IFF1 and IFF2
are 0 in play, interrupt mode 1, `I` = `$3F`): there is no interrupt
handler of the game's own, and the ROM's never runs. The game paces
itself by its own main loop.

No banking: a 48K game. The main block lands at `$6100`-`$D8FF` (30,720
bytes). The game's stack is at `$5BA0` (set by the first instruction),
and its variables and object tables sit in `$5B00`-`$60FF`, over the
printer buffer and the system variables. In play it writes buffers at
`$D90A`-`$DCCD`, `$E3A2`-`$E743` and `$F101`-`$FFFF`, over the
loader. Nothing is loaded again after the hand-over.

## The loader, in a paragraph

The BASIC program `KNIGHT` carries Speedlock 1's machine code. It reads
the 22-byte block, then the 6,912-byte loading picture straight into
the screen (the bitmap as it lies on the tape, the attributes scrambled
on the tape and put right as they arrive), then the 30,720-byte game,
which is scrambled on the tape and lands in memory decoded from `$6100`.
It jumps to `$6100`. The loader runs from `$F230`-`$F3DB` and the game
overwrites it later with buffers.

## Files on the tape, in memory

| Tape item | Bytes | Where it is in memory |
|---|---|---|
| `KNIGHT` (BASIC with Speedlock's code) | 1,037 | the BASIC area while loading; gone by the hand-over |
| block 69 | 22 | the loader's own: found nowhere in the snapshots |
| block 136 | 6,914 | the loading picture at `$4000`: the bitmap byte for byte, the attributes decoded by the loader |
| block 203 | 30,722 | `$6100`-`$D8FF`, decoded by the loader (no byte run of the tape is found in memory as it lies on the tape) |
