# Dropzone — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

The contributor's copy: `Dropzone_1984_U.S._Gold.d64` (from the contributor's
downloads folder, copied to `work/`). A plain D64 sector image (683 sectors,
no bad checksums, nothing a file does not hold) — not a GCR/protected
original. The directory holds one file:

```
DROPZONE (2010)  PRG  162 blocks, 41126 bytes, loads at $0801
```

This is not the 1984 original: the file name's "(2010)" and the title
screen's "SUPPLIED BY 2010" mark a 2010 crack/release. The title screen
reads "DROPZONE / WRITTEN BY ARCHER MACLEAN / (C) 1984 U.S. GOLD /
PRODUCED BY ARENA GRAPHICS / SUPPLIED BY 2010" above a table of creatures
and their point values (drawn in the game's own character set, so the
screen text decodes as garbage until `30-text` decodes the charset). No
trainer or cracktro menu appears; the game starts on fire. What the crack
changed against the original is unknown — no original image was at hand to
compare (open question for a later run or the contributor).

Emulator: vice-mcp **release v4.0.0, v4.0.0-linux-x86_64-gui.zip** on
Ubuntu 26.04.1 x86_64, with `libFLAC.so.12` and `libportaudio.so.2` from
Ubuntu 24.04 unpacked in `tools/vice-libs/`. `check-emulator`: **57 of 57
passed, none failed** when first checked on 28 December 2026, again on
30 December 2026, and after restarting the emulator for the Sound probes on
31 December 2026. The 31 December run took 58 seconds and measured 50 passes
per second in normal mode and 252 in warp on this host. The machine configuration
was PAL, VIC-II `6569`, SID `8580`, CIA `6526A`. The restart cleared the paused
monitor state described in `tool-vice-mcp/workarounds.md`; the completed
checklist reported no failed checks.

## From power-on to play

1. Power-cycle (hard reset — an autostart keeps RAM, and every boot whose
   memory is read here starts from a power cycle). Attach the D64 to drive
   8 and autostart `DROPZONE (2010)`; VICE types `LOAD"DROPZONE (2010)",8,1`
   and `RUN`. Warp mode on for the load (about 25–30 s), off when the
   title screen appears.
2. No loader menu or trainer: the title screen above appears by itself.
3. **Fire on joystick port 2** (held about 2 s) starts play. Play was
   confirmed by screenshot: the landscape, the status panel and the scanner
   at the bottom of the screen.
4. Snapshots taken (all `.vsf`, saved without ROMs, in `work/`):
   - `entry-depacker.vsf` — stopped at the depacker's entry `$0100`
     (stopping checkpoint armed before autostart).
   - `entry.vsf` — stopped at `$0815`, the depacker's jump into the game
     (the hand-over; see below). `$01` = `$37` at this instant.
   - `title.vsf` — the title screen.
   - `play-round1.vsf` — steady-state play, wave 1, a few seconds after
     fire. **This is the image the disassembler and the listing are built
     from**; `entry.vsf` goes to `listing.py` as `--entry`.

## Steady state

- **Banking:** `$01` = `$35` during play — RAM under the BASIC ROM at
  `$A000`–`$BFFF`, RAM under the KERNAL at `$E000`–`$FFFF`, I/O visible at
  `$D000`–`$DFFF` (c64-reference, "Banking via `$01`"). At the hand-over
  `$01` = `$37`; the trampoline at `$0815` sets `$36` (RAM at `$A000`,
  KERNAL still in) before jumping to `$A682`; the startup later sets `$35`.
- **Interrupt vectors** (hardware vectors at `$FFFA`–`$FFFF`, read live
  during play): NMI → `$12D5`, IRQ → `$12D6`, RESET → `$0000` (unused).
  The KERNAL's RAM vectors at `$0314`–`$0319` read `$00` — the KERNAL is
  banked out and unused. `$12D6` is itself a trampoline (`JMP ($A918)`,
  `JMP ($A91B)`), so the real handlers sit behind vectors in RAM under the
  BASIC ROM. The central table at `$A91E`–`$A9F6` has 72 three-byte JMP
  entries and one zero slot at `$A9E1`–`$A9E3`; seven zero tail bytes follow
  at `$A9F9`–`$A9FF`.
- **Where the code sits at play** (executed-address coverage of about ten
  seconds of wave-1 play, `work/coverage-play.json`): `$0874`–`$4268` in
  low RAM, and `$9520`–`$A133` plus `$A91E`–`$A9EA` under the BASIC ROM
  area. One frame of video writes recorded in `work/frame-play.json` (105
  writes): a split screen — `$D018` changes at lines 25, 178, 186, 194,
  202 and 211, sprite pointers written at `$47F8`–`$47FF` (video matrix
  `$4400`, VIC bank 1 from `$DD00` = `$C2`).
- **The game rearranges its image during startup.** The hand-over image is
  the depacked program in its original layout; by play the code bytes
  differ at almost every address (6 % identical at the same addresses) —
  the startup copies routines and data to their final homes (a 156-byte
  second-stage routine from `$A6A3`–`$A73E` to `$0334`–`$03CF`, among
  others). Code that exists only at the hand-over is therefore possible;
  `listing.py` names data copied after the hand-over with both addresses.
- **Reloaded per level:** no. `media.json` lists the whole disk: one file
  and no sectors in use that no file holds, so there is nothing else to
  load — the game is one load, one part, and runs from the depacked image.
  (That it reads no free sectors with block commands is confirmed during
  the sweep, `60-verify` "Negative results".)

## The loader, in a paragraph

The single PRG opens with a BASIC stub (line 2001 `SYS 2061`) whose
machine-code stub at `$080D` sets the stack, copies 256 bytes from `$081B`
to `$00F7` and jumps to `$0100`. That copied routine is a two-part
depacker: it first moves the packed block (`$089C`–`$A8A6`) up by `$5A`
bytes to get it out of the way, then RLE-depacks it — token `$19` means
"run" (count byte, value byte), anything else is a literal — reading input
from `$08F6` upward and writing the depacked image to `$0801` upward, then
sets `$01` = `$37`, clears the interrupt mask and jumps to `$0815`. A
trampoline there sets `$01` = `$36` and jumps to `$A682`, where the startup
copies a 156-byte second-stage routine from `$A6A3`–`$A73E` to
`$0334`–`$03CF`. VICE verified all 156 copied bytes, but the destination
did not execute in the traced play, so which state runs it remains open.
The startup rearranges the depacked image into the game's final layout
(code under the BASIC ROM area, hardware vectors installed at
`$FFFA`–`$FFFF` with `$01` = `$35`) and reaches the title screen. The
depacked header at `$0801` carries a new BASIC stub (line 2010
`SYS 3786`); by the title screen the startup has rewritten `$0801` to the
original-looking stub (line 2001 `SYS 2061`, one byte of the next-line
pointer changed). The disk file maps into memory only as fragments — the
relocated depacker stub at `$00F7`–`$01F6` and RLE-literal runs inside the
depacked image — because the file is the loader plus packed data, not a
memory image. By policy the loader is not annotated further.
