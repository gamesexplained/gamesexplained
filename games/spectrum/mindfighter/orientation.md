# Mindfighter — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`Mindfighter (1988)(Abstract Concepts)(48K-128K).tzx`, from the TOSEC
collection of ZX Spectrum tapes on archive.org: 147,072 bytes, SHA-256
`7b230ac21d0c5c10341682dfdfb773fa4d6e22d3d381c18ab0f4b39a02cab220`
(`media.json`). It is the original release, one tape for the 48K and the
128K. The same set holds an alternate dump marked `[a]` and a 128K `.z80`
snapshot; neither was used.

The tape (`python3 kit/spectrum/media.py work/mindfighter.tzx`):

| Block | File | Bytes | What |
|---|---|---|---|
| 2-3 | `Mindf` (program) | 175 | the BASIC loader: a line 0 REM that lists as "Mindfighter - (c) AC 1988.", then CLEAR 23999 and RANDOMIZE USR into machine code kept after the program |
| 4 | headerless | 6,939 | loaded at `$7530`: 27 bytes of the loader's code, then the loading picture (6,912 bytes) |
| 5 | headerless | 11,292 | the engine, loaded at `$607C` (to `$8C97`) |
| 6-7, 10-11, 14-15, 18-19 | `MINDF000.A` to `MINDF003.A` | 26,611 to 27,044 | the four parts' databases, each loaded at `$9600` |
| 8-9, 12-13, 16-17, 20-21 | `MINDF000.B` to `MINDF003.B` | 1 to 9,080 | the 128K's extra pictures for each part, loaded into RAM bank 1 at `$C000`; skipped on the 48K |

## From power-on to play

1. ZEsarUX as a 48K Spectrum (`tool-zesarux`), the tape attached with
   `smartload`. On the 128K, the Tape Loader option of the menu.
2. The loader shows the loading picture, loads the engine and goes to
   `$89F0` (INIT). INIT loads `MINDF000.A` at `$9600` (and, on the 128K,
   `MINDF000.B` into bank 1), clears the screen and shows the title.
3. A key at the title starts part 1: the first place's picture, its
   text and the prompt "What now?".
4. Snapshots: `work/entry-89f0.sna` (48K) and `work/entry128-89f0.sna`
   (128K), each taken with a breakpoint at `$89F0`, the engine's first
   instruction, before it loads part 1 (`work/entry.py`,
   `work/entry128.py`). The port's tests and the Play tab start there.

## The parts

The engine stays in memory; each part replaces the database at
`$9600-$FFFF`. A part is reached by finishing the one before it, or by
LOAD TAPE of a position saved in another part: the position names the
part in flag 58, and the engine loads `MINDF00n.A` (and `.B` on the 128K)
before it restores the position (`LOAD_PART`, `$7C7F`).

| Part | Folder | Files | Snapshot |
|---|---|---|---|
| engine | `parts/engine` | block 5 | `entry.sna`: the hand-over with part 1 loaded |
| 1 | `parts/part-1` | `MINDF000.A`, `.B` | `entry.sna` |
| 2 | `parts/part-2` | `MINDF001.A`, `.B` | `entry.sna` |
| 3 | `parts/part-3` | `MINDF002.A`, `.B` | `entry.sna` |
| 4 | `parts/part-4` | `MINDF003.A`, `.B` | `entry.sna` |

Each part's `entry.sna` is the 48K hand-over with the part's `.A` file at
`$9600`, as the engine's load leaves it: the load is a plain LD-BYTES of
the whole file, and the port's tape tests load all four parts this way
on both machines and match the game byte for byte
(`port/test/lockstep.js`, script `tape`). `work/py/mkparts.py` writes
them, and the 128K ones with bank 1 holding the `.B` file.

## Steady state

Interrupt mode 1: the ROM's frame interrupt alone (FRAMES, the keyboard;
on the 128K also the keypad scan in ROM 1). The engine sits at
`$607C-$8C97`, the flags, objects and picture buffer at `$8C93-$95FF`,
the part's database at `$9600` up. The 128K keeps bank 0 at `$C000` and
pages bank 1 in only to draw one of the extra pictures (`PAGE`, `$85F3`).

## The loader, in a paragraph

The BASIC loader's machine code loads block 4 at `$7530` and runs it.
Its first 27 bytes copy the picture after them to the screen, push
`$89F0` as the return address and go into the ROM's LD-BYTES (`$08AE`)
to load the engine, 11,292 bytes at `$607C`, so that the load returns
into INIT. Not annotated further, by policy.
