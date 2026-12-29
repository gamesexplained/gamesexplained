# 1942 — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`1942elite_1986pal.g64`, 317,884 bytes, a GCR image of a 5.25-inch disk
(PAL release, Elite, 1986). Disk name `KJHKJH`, id `02`; 683 sectors, none
with a bad checksum. The directory holds six programs: `1942`, `.1`, `.2`,
`.3`, `.5` and `.4`. Two sectors in use, (12,3) and (12,13), belong to no
file: they hold the start program and part of the directory of an earlier
Ghosts 'n Goblins disk (`media.json`). The first file holds the text
`WILFA #0` and `KOKOTONI`, as the start programs of Elite's Bomb Jack and
Ghosts 'n Goblins do; Kokotoni Wilf is an Elite game of 1984, so the words
point to Elite's own loader. No trainer or menu appears.

Emulator: release v4.0.0, v4.0.0-linux-x86_64-gui.zip. `check-emulator`
on 23 December 2026: 57 passed, none failed.

## From power-on to play

1. Hard reset, then autostart the image (`autostart()` in `kit/c64/vice.py`).
   No drive settings are needed.
2. The loading picture (the plane, `1942`, `elite`) appears about half a
   minute in. The screen then goes plain light blue while the last files
   load, and the title follows after about two minutes in all, less in warp.
3. The title alternates with the high-score table. `work/title.vsf` was
   saved on the title picture.
4. Press fire on the joystick in **port 2** (held half a second). The
   carrier, `MIDWAY`, `LAST 24 STAGE` and `GET READY TO PLAY` appear, and
   play follows about four seconds later.
5. `work/play.vsf` was saved about 19 seconds after the press, with the
   stick untouched, on stage 24 with enemy planes on the screen.

## Steady state

Read from the snapshots: `$01` reads `$00` in the RAM under it (the port
itself has not been read), the IRQ vector `$0314` holds `$EA31` (the
KERNAL's default), the NMI vector `$0318` holds `$0BB8`, the hardware IRQ
vector `$FFFE` was seen as `$895B` on the title and `$200F` in play, and
the hardware NMI vector `$FFFA` holds `$0B07`. `$FFFE` changes, so the
handlers may chain; no frame has been recorded.

On the title the program counter was found at `$0ABA`-`$0ABC` in most
samples. In play it was scattered over `$0C71`, `$1628`-`$1684`, `$1F83`
and others.

## The disk's files in memory

Each file's 16-byte pieces searched for in `work/play.vsf`, and the bytes
equal at the offset most of them agree on.

| File | Loads at | Length | In play |
|---|---|---|---|
| `1942` | `$01F8` | 268 | `$01F8`, 258 equal: the boot program |
| `.1` | `$0C00` | 13,312 | not found (loading picture, by its address and the screen; not decoded) |
| `.2` | `$D800` | 1,000 | not found (the picture's colour RAM, the same) |
| `.3` | `$4000` | 12,801 | `$D000`, 12,198 equal: moved there after loading |
| `.4` | `$4000` | 36,864 | `$4000`, 34,935 equal |
| `.5` | `$0850` | 14,256 | `$0850`, 14,044 equal |

By that count the game is one load, and nothing has been seen loading
during play.

## The loader, in a paragraph

The boot program loads over the stack and the KERNAL's vectors from
`$01F8`. Its routine at `$02E5` adds one to the digit in the file name at
`$0303` and calls the KERNAL's `SETLFS`, `SETNAM` and `LOAD`, so the files
come in the order `.1` to `.5`. It shows the bitmap once `.1` and `.2` are
in, calls `$7148` after `.3`, and jumps to `$0A50` after `.5`.
