# Sabre Wulf — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`Sabre Wulf (1984)(Ultimate Play The Game).tzx` from the TOSEC ZX Spectrum set on archive.org
(`ZXSpectrumTOSECSetV20171101LadyEklipse`, Games), 45,701 bytes: the original release on a
Speedlock 1 tape, not a crack or a re-release. Copied to `work/sabre-wulf.tzx`.

The tape (`media.json`): a standard BASIC program `SABRE` (1,562 bytes) holding the Speedlock
loader, then three Speedlock blocks: 21 bytes for the loader, the loading picture (6,913) and the
game (35,937). The game's block holds `$6000`-`$EC5F` with every byte complemented; the loader
complements `$6000`-`$EFFF` back as its last step.

## From power-on to play

1. Start ZEsarUX through the kit (`tools.py --platform spectrum zesarux`), as a 48K Spectrum, and
   load the tape at real speed: `smartload` with real-tape loading (the Speedlock blocks need it).
   The loading picture appears while the game loads, with the loader's blue and yellow stripes in
   the border (`reference/loading.png`).
2. A breakpoint at `PC=6000H` set from a hard reset fires after about 55 seconds of emulated time:
   the hand-over. `work/entry.sna` is saved there (SP `$5FFE`, IX `$EC60`, I `$3F`, interrupts
   off). `work/scripts/handover.py` does both steps.
3. The menu follows at once, with the title tune; any key stops the tune. Keys 1/2 choose one or
   two players, 3-6 the controls, 0 starts. Sabre Man materialises for about 250 frames before he
   can move.
4. `work/play-start.sna`: a one-player game on the keyboard, 250 frames after 0 was pressed.

## Steady state

Interrupt mode 1: the ROM's handler at `$0038` counts FRAMES and scans the keyboard. The game uses
nothing of it but FRAMES (`$5C78`), and reads the keys itself. There is no HALT: the main loop
(`$99AA`) runs flat out, with Sabre Man's turn taken whenever FRAMES has moved on. 48K only, no
paging. Code and data `$6000`-`$EC5F`, variables `$9692`-`$9959` (inside that block, zero when
loaded), sprite shift tables built at `$F000`-`$FFFF`, stack below `$6000`. Nothing is loaded
again during play.

## The loader, in a paragraph

The BASIC program holds Speedlock 1, which loads its own short block, the picture and the game in
turbo blocks, complements the game's bytes, leaves a `JP (HL)` at `$5CB0` and $7D in the high byte
of FRAMES, and jumps to `$6000`. The game relies on both: the `JP (HL)` is how its main loop
reaches each object's handler, and `$995A` returns into the ROM at `$31F3` (the code's own first two bytes, popped from the stack) unless FRAMES was set.
