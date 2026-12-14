# Manic Miner — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`Manic Miner (1983)(Bug-Byte).tzx` from the TOSEC ZX Spectrum set
(archive.org item `ZXSpectrumTOSECSetV20171101LadyEklipse`, `Games/[TZX]/`,
the zip of the same name), the entry with no `[a]` or `[re-release]` flag:
the Bug-Byte original of 1983. 33,738 bytes, SHA-256
`c2fc117354d15592a42b15826cc7933fa879fa27ae9454770fd71eecd59ba21d`, copied
to `work/manic-miner.tzx`.

The header says TZX 1.10, made with Ramsoft MakeTZX. Seven blocks, every
data block at the ROM's standard speed (`tapinfo.py`): a text description,
then three files, each a header and its data.

| File | Type | Loads at | Bytes |
|---|---|---|---|
| `ManicMiner` | BASIC, auto-runs at line 10 | PROG | 69 |
| `mm1` | CODE | `$5800` | 768 |
| `MM2` | CODE | `$8000` | 32,768 |

The BASIC program, read from the tape block:

```
10 CLEAR 30000
20 PAPER 0: INK 0: CLS : LOAD ""CODE : LOAD ""CODE
30 RANDOMIZE USR 33792
```

## Emulator

ZEsarUX 13.0 (`release ZEsarUX-13.0, ZEsarUX_linux-13.0-ubuntu24_x86_64.tar.gz`)
on Linux x86_64, no display. `check-emulator`: 47 of 50, failed
`count-while-running`, `load-keeps-frame-phase` and `warp`.

## From power-on to play

1. Start the emulator (`tools.py --platform spectrum zesarux`), stop it
   (`enter-cpu-step`), `hard-reset-cpu`, clear the checkpoints, let it run
   a second and a half, then `smartload work/manic-miner.tzx`. The tape
   loads through the emulator's tape traps in a few seconds.
2. No loader or menu of the game's own: the BASIC loads two CODE files
   with the ROM and calls `$8400` (33792).
3. For the hand-over, stop the machine straight after `smartload`, arm a
   stopping checkpoint `PC=8400H` and `run`. It stops on the game's first
   instruction (`DI`), SP `$7519`; saved as `work/entry.sna`.
4. From `entry.sna`, 100 frames reach the title screen with its tune; hold
   ENTER (row `$BFFE`, bit 0) for 10 frames, release, and 100 frames later
   Miner Willy stands in Central Cavern. Saved as
   `work/play-cavern1.sna`. `work/title.sna` is the title screen with the
   scrolling message, saved from a live run.

## Steady state

The game's first instruction is `DI`, and it never enables interrupts
again in play: the interrupt register reads `$3F`, the ROM's value, and
no vector of the game's own exists. The main loop paces itself.

The tape's `MM2` file lands whole at `$8000`-`$FFFF` (32,768 of 32,768
bytes equal at the hand-over). Between the hand-over and the first frame
of play, the game writes `$5C00`-`$81FF` (buffers below its code) and a
few bytes inside its own block: `$8457`-`$845B`, `$8A9C` and the stack
under `$9CFE`. Nothing is loaded again during play: one load, one part.

`mm1` is 768 bytes of `$38`, white paper and black ink, loaded into the
attribute file: it turns the screen from the black that line 20's
`PAPER 0: INK 0: CLS` left to white. The ROM printed `Bytes: mm1`
black on black before the block came, so the white screen shows it; the
`Bytes: MM2` the ROM prints next is in the same black ink and paper, and
appears as a black bar on screen row 3 (17 cells of `0` at the
hand-over). The tape has no loading picture.

## The loader, in a paragraph

The ROM does all the loading. Line 20 blacks out the screen and loads
the two CODE files with the ROM's own `LOAD`, and line 30 calls the
game. There is no fast loader and no protection on this tape.
