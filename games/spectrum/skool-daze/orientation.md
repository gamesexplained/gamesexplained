# Skool Daze — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`work/skool-daze.tzx`, 82,502 bytes, SHA-256
`e7fc17bd18a86084a79a50d30444932f472d3ed3dbb3497672b1bb35e050bbda`: the
TOSEC entry "Skool Daze (1984)(Microsphere).tzx", the original Microsphere
release, not the `[a]` alternate dump, the 1987 Alternative re-release or
the Yugoslav Iqisoft one. The header is a TZX 1.00 file of three blocks
(`kit/spectrum/media.py`):

| Block | Bytes | Kind | What |
|---|---|---|---|
| 1 | 18 | standard header, flag `$00`, type byte 0 | the BASIC program's header, named `skooldaze` |
| 2 | 332 | standard data, flag `$FF` | the BASIC program: one line, `RANDOMIZE USR 23794` and a REM holding the first loader |
| 3 | 82,109 | turbo data (pilot 2130, syncs 788/630, bits 422/843 T-states) | the game: `$4000-$80BF` byte for byte, then `$80C0-$FFFF` in an encoded form that is about twice as long |

Nothing on the tape is a crack or trainer: the BASIC line, the encoded
second half and the hand-over below are the publisher's own.

## From power-on to play

1. Start the emulator with the tape played as sound (the turbo block
   needs it): `python3 kit/scripts/tools.py --platform spectrum zesarux
   --emulatorspeed 3000 --realtape games/spectrum/skool-daze/work/skool-daze.tzx`.
   ZEsarUX resets the 48K machine and types `LOAD ""` itself. At
   `--emulatorspeed 3000` (a percentage) it ran 6.9 times real speed on
   12 December 2026 and the whole tape loaded in about 40 seconds;
   `--emulatorspeed 10` is a tenth of real speed, not ten times.
2. The BASIC line runs the REM's machine code at 23794 (`$5CF2`), which
   puts the turbo loader at `$8000` and enters it at `$802F` with the stack
   at `$80FC`. The loading picture fills in line by line (`reference/`).
3. **Hand-over.** The loader returns to `$5EE0`, a 26-byte stub that copies
   `$7E00-$7FFF` to `$8000-$81FF`, moves `$5F00-$7DFF` up by 256 bytes to
   `$6000-$7EFF`, enables interrupts and jumps to `$6900`. The game's own
   code first runs at **`$6900`**: a stopping checkpoint there gives
   `work/entry.sna` (49,179 bytes, PC `$6900`, SP `$5CFE`). The stub's own
   state, a checkpoint on `$5EE0`, is kept as `work/handover-5ee0.sna` for
   the record. To reach the checkpoints fast, stop first on `PC=802FH`
   (the loader's start, about two seconds in), then arm `PC=5EE0H` or
   `PC=6900H`: a breakpoint armed from power-on slows the emulator and
   one long `run` outlived the client's socket timeout.
4. From `entry.sna`: the loading picture stays up while a tune plays and
   the border flashes, then the school scrolls past from left to right and
   the demonstration starts on its own ("DEMO. - PRESS A KEY TO PLAY") at
   about frame 900. `work/demo.sna` is frame 1200.
5. Any key (P was used, held 20 frames) ends the demonstration and asks
   "Do you want to put in your own names Y/N?" (`work/names.sna`).
6. N (held 20 frames): the school is drawn again and play starts in
   PLAYTIME with Eric among the boys at the bottom of the screen.
   `work/play-playtime.sna` is 1,050 frames after N, Eric standing still.

All key presses go through ZRCP's `set-ui-io-ports` with the machine
stopped, counted in frames (`kit/skills/spectrum/tool-zesarux`, "Record
sessions that replay").

## Steady state

The game keeps interrupt mode 1 and the ROM's handler at `$0038`: `I` is
`$3F` and no vector table is set up, so the only interrupt work is the
ROM's (the frame counter FRAMES at `$5C78` and the keyboard scan). The
stack is at `$5CFE`, below the BASIC program area, and IY stays `$5C3A`
for the ROM. A 48K game: no paging, nothing reloaded. Code sits at
`$6000-$7EFF` and in the upper pages (`$ADE8-$B8FE` in the tails of
256-byte pages, `$EAE0-$EAF8`, `$EDE0-$EFFF` and `$F300-$FE7E`); the
rest of `$8000-$FFFF` is the school's pictures, the characters' sprites,
the command lists and the text (`facts.md`, "Memory layout").

## The loader, in a paragraph

A one-line BASIC program whose REM holds a short decoder at `$5CF2`; it
installs a copy of the ROM's tape-reading loop with its own timings at
`$8000` and reads one long turbo block. The block's first 16,576 bytes
land unchanged at `$4000-$80BF` (the loading picture, the system
variables, the stub and most of the code); the remaining 65,532 bytes are
the upper 32K encoded at about two tape bytes to one byte of memory,
which the loader decodes as they arrive. It returns to the stub at
`$5EE0` through a return address the tape itself writes into the stack.
Not annotated further, by policy (`kit/skills/core/10-orient`, step 8).

## Files on the tape, mapped onto memory

From 16-byte pieces of each block searched in `work/handover-5ee0.sna`:

| Tape | Memory |
|---|---|
| block 3, bytes 1-16,576 | `$4000-$80BF` (gaps where the stub has not yet run and the system variables differ from the tape) |
| block 3, bytes 16,577-82,108 | not found as it lies: the encoded upper 32K, `$80C0-$FFFF` after decoding |
| blocks 1-2 | the BASIC loader; not in the game's memory once play starts |

## Emulator check

`check-emulator` on the ZEsarUX-13.0 Linux build, 12 December 2026: 47 of
50 passed. Failed: `count-while-running`, `load-keeps-frame-phase` and
`warp`, the three the kit records for Linux.
