# The Lords of Midnight — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

Side A of the original Beyond Software release of 1984, from the TOSEC
set on archive.org: `Lords of Midnight, The (1984)(Beyond)(Side A).tzx`,
48,952 bytes, SHA-256
`320d1a9d3469f688dab97fc5eb1fd0f4fa795ecd71f915245a51921e28d8972e`,
kept as `work/lom-sideA.tzx`. The header is `ZXTape!` version 1.10, made
with Ramsoft MakeTZX; every block is a standard-speed block (`$10`), so
the ROM loads all of it. No crack, trainer or intro. Side B,
`Lords of Midnight, The (demo) (1984)(Beyond)(Side B).tzx`, SHA-256
`91aed691d89a348b8626320972fd1706548d1a1a658886332a986e7982f2b230`
(`work/lom-sideB.tzx`), is the Psytron demonstration the booklet
describes on page 29; the game never reads it.

The tape holds three files:

| Blocks | File | What |
|---|---|---|
| 2-3 | BASIC `Midnight`, 36 bytes, autostart line 100 | `100 LOAD ""CODE 16384: RANDOMIZE USR 23300` |
| 4-5 | CODE `MIDNIGHT`, 7,000 bytes, saved from 50,000 | loaded at 16,384 by the BASIC line, so the 6,912 bytes of the loading picture fill the screen and the last 88 bytes land in the printer buffer at `$5B00`-`$5B57` |
| 6 | headerless, flag `$FF`, 41,807 bytes | the whole game, `$5CB0`-`$FFFE`, loaded by the code at `$5B04` |

## From power-on to play

1. A 48K Spectrum (ZEsarUX 13.0's default `ZX Spectrum 48k`), freshly
   started. `smartload work/lom-sideA.tzx` types `LOAD ""` and the tape
   traps load every block at once.
2. The BASIC line loads the picture and the 88-byte loader, and calls
   `$5B04`: `LD HL,$5C35`, `LD SP,HL`, `LD IX,$5CB0`, `LD DE,$A34F`,
   `LD A,$FF`, `SCF`, `CALL $0556` (the ROM's LD-BYTES), `JP $6075`.
3. Nothing to press. The game starts at `$6075` and within 50 frames
   shows Luxor the Moonprince at the Tower of the Moon, looking southeast
   to the Downs of Shadows. This release has no NEW GAME/OLD GAME
   question at the start, though the booklet describes one: LOAD (`D`)
   asks it later.
4. Snapshots, saved with `snapshot-save` and copied into `work/`:
   - `work/entry.sna`: a stopping checkpoint `PC=6075H` armed before the
     `smartload` of a fresh emulator. Its RAM from `$5CB0` equals block
     6 byte for byte (all 41,807 bytes). This is the hand-over, and the
     listing is built from it.
   - Play states for the code map are reached from `work/entry.sna` by
     the scripted sessions in `agent-history.md`.

## Steady state

Interrupt mode 1 with `I` = `$3F`: the ROM's own handler at `$0038`
runs every frame, scanning the keyboard into LAST-K (`$5C08`) and
counting FRAMES (`$5C78`). The game reads its keys from LAST-K and
clears it itself, and `IY` stays `$5C3A`. The stack is the loader's,
just below `$5C35`. The game uses the printer buffer (`$5B00`-`$5BFF`)
as its text buffers. Nothing is reloaded; the whole game is one load.

## The loader, in a paragraph

A one-line BASIC program loads the loading picture together with an
88-byte machine-code tail into the printer buffer, and the tail calls the
ROM's LD-BYTES for the one headerless block that holds the whole game,
then jumps to `$6075`. There is no fast loader and no protection.
