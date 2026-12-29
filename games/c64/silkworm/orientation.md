# Silkworm — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`work/silkworm.g64`, 278,234 bytes, SHA-256
`3f36995a5752eb00a6fd7af9bf095fdb12c15b03fc3e6b4cbb8177d40dd6d6ad`,
supplied as `silk_wormsales_curve_1988pal.g64`: a GCR image of the disk,
side one. Its header reads `GCR-1541`. Every sector the DOS can read has a
good checksum; the 21 it cannot read are track 1, which the protection
wants unreadable. The disk is named `SILKWORM` and holds four files.

| File | Size | What it is |
|---|---|---|
| `SILKWORM` | 236 bytes at `$02A7` | boot program with the protection check |
| `A7` | 3,649 bytes at `$0801` | program loaded next, started at `$0A00` |
| `SILK1` | 2,049 bytes at `$0801` | the loading picture, packed |
| `SILK2` | 50,945 bytes at `$0801` | the game, packed |

`SILK1` and `SILK2` are both packed memory of a machine that was stopped
while it ran: they restore colour RAM, zero page, the stack page and the
chips, and resume with an `RTI`. The game was stopped in the empty delay
loop at `$0827`, before its own first instruction at `$0920`, so none of
its variables had been touched. No trainer, menu or cracker's intro
appears on the way to the game.

## From power-on to play

1. Hard reset, then attach and autostart `work/silkworm.g64`. VICE's
   defaults (true drive emulation) are enough. The loading picture, a
   pilot's helmet, comes up within 24 seconds and stays; the title follows
   about 150 seconds after the reset, without a key press. No question is
   asked.
2. The hand-over: with stopping execute checkpoints on `$0096` and
   `$0033`, where the unpackers in zero page end, the second stop is the
   game's. From there a stopping checkpoint on `$0920` catches the game's
   first instruction, saved as `work/entry.vsf` (PC `$0920`, `$01` = `$15`).
   Everything here is built from it.
3. From `entry.vsf`, run: the title is up in a second. On joystick 2, left
   and right choose one or two players, up and down helicopter or jeep.
   Fire starts wave 1.
4. To see a later wave, let the game start, set `$FF` to the wave less one
   and the program counter to `$0FE9` (`start_level`).

`kit/scripts/tools.py --platform c64 check-emulator` passed 57 of 57 on
the v4.0.0 release, so no workaround was needed.

## Steady state

- `$01` is `$05` in play (all RAM, with the I/O chips in) and `$00` for a
  moment at the start of a level, while characters are copied under the
  chips. The ROMs are never used.
- The vectors at `$FFFA`-`$FFFF` are the game's own. NMI goes to an `RTI`
  at `$11FB`. IRQ goes to `$11FC`, which jumps through `$05`; the
  handlers that chain through it are at `$1206` (raster line 233 or 234),
  `$12A1` (line 73) and `$1312` (line 200), with up to six sprite splits
  between the last two.
- The main loop is at `$1105`.
- Code and its tables fill `$0810`-`$7FFF`, the landscapes `$8000`-`$B7FF`,
  the ground's characters `$D000`-`$D477` and the sprite shapes
  `$D800`-`$FEFF`, the last two under the I/O chips and the ROMs. The two
  screens the scroll builds are at `$C000` and `$C400`.
- The whole game is in memory: nothing is loaded after the title.

## The files on the disk and memory

| File | In memory | Match |
|---|---|---|
| `SILK2` | all of `$0002`-`$FFFF` | packed, so its bytes match nowhere; unpacked by the program itself |
| `SILK1` | the loading picture, bitmap and colours | gone when the game runs |
| `SILKWORM`, `A7` | `$02A7`, `$0801` and `$D000` | overwritten by the game |

## The loader, in a paragraph

`SILKWORM` opens the drive's command channel, asks for track 1 sector 0
with a block read and stops the machine unless the drive answers error 21,
no sync: a copy made sector by sector has a readable track there. Its
wrapper sends `U1 2 0 01 00`. It then loads `A7`, which copies 6 KB under
the I/O chips and starts at `$0400`, loads `SILK1`, shows the picture and
loads `SILK2` with a loader of its own. Not annotated further, by policy.
