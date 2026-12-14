# The Great Escape — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

Ocean Software's original 48K tape, 1986, with the Speedlock 2 loader:
TOSEC ZX Spectrum set, `Great Escape, The (1986)(Ocean)[SpeedLock 2].tzx`,
51,646 bytes, SHA-256
`b3dfd9f29ba43151ccefa8fecd393f452bd19fc1b65946ff795167843123fd9a`. The
file's header says `ZXTape!` version 1.01. SkoolKit's `tapinfo.py` lists
a BASIC program `ESCAPE` (205 bytes), a second BASIC program `b1` (1,770
bytes, the Speedlock 2 loader), and then Speedlock's own blocks as pure
tones, pulse sequences and pure data: 18 bytes, 6,912 bytes (the loading
picture), 4,610 bytes, 2 bytes, 4 bytes, 30,000 bytes and 5,941 bytes, and
last an 802-byte block at the ROM's speed with flag `$FF`
(`media.json` lists all ten). The work copy is `work/ocean-speedlock2.tzx`:
ZEsarUX 13.0's `smartload` answered "Unknown file format" for the TOSEC
name with its commas and brackets, and loads the same file renamed.

The same TOSEC set has an untagged `Great Escape, The (1986)(Ocean).tzx`
(44,939 bytes, SHA-256 `157e750a...d44d`): a BASIC loader, a 2,158-byte
code block at `$6EBE` and one 42,240-byte headerless block at the ROM's
speed, which is a standard-speed copy someone made of the game. Loaded to
the same menu, its memory agrees with the Speedlock tape's everywhere but
29 bytes: the ROM's frame counter `$5C78`, one byte at `$A12F` (the game's
own counter, which runs while the menu waits), four at `$F541`-`$F544`
(the menu tune's place) and the stack at `$FFC2`-`$FFFE`. So the code is
the same, and the Speedlock tape is the one analysed.

## From power-on to play

1. Start ZEsarUX as a 48K Spectrum (`tools.py --platform spectrum
   zesarux`) and `smartload` the tape. The ROM's blocks go in at once;
   Speedlock's blocks play at the tape's own pace, about 3.5 minutes in
   all. The loading picture appears line by line about 45 s in.
2. The game starts at the controls menu by itself: `0 SELECT`,
   `1 KEYBOARD` (lit), `2 KEMPSTON`, `3 SINCLAIR`, `4 PROTEK`, "BREAK OR
   CAPS AND SPACE FOR NEW GAME", the morale flag waving and the theme
   tune playing. `work/menu-original.sna` was saved here.
3. Press `0` (held 10 frames, released 50): "CHOOSE KEYS". Press `O`,
   `P`, `Q`, `A` and `SPACE` for left, right, up, down and fire, each
   held 10 frames and released 30, then `Y` to "CONFIRM. Y OR N".
4. The hero's hut is drawn with him in bed, the score reads 1, and about
   100 frames later the other prisoners are up and the message line
   says `TIME TO WAKE UP`: `work/play-wake.sna`, the steady state.

The hand-over is `work/entry.sna`: a stopping checkpoint on `PC=F068H`
from a fresh emulator, `smartload` and run. `$F068` holds `JP $F163`,
the game's start.

## Steady state

The game runs with interrupts disabled (`IFF1` and `IFF2` clear in every
snapshot taken, `IM 1`, `I=$3F`), so the ROM's interrupt never runs and
the game times itself by its own loop. It uses `IY` and leaves `IX`
alone. Nothing is banked and nothing is loaded after the start.

The hand-over and play agree byte for byte over most of `$5B00`-`$FFFF`.
They differ in the screen (`$4000`-`$5AFF`: the loading picture at the
hand-over, the game's screen in play), in the game's variables, and in
`$F06B`-`$FE8F`, where the menu, the key choice, the theme tune and the
input routines lie at the hand-over and the game window's buffer lies in
play. That code runs only before play, so the listing is built from
`work/entry.sna`.

## The tape mapped onto memory

Speedlock decrypts each block as it loads, so no block's bytes are found
in either snapshot as they lie on the tape; where each went was read from
the loader's destination register (`IX`) and count (`DE`), sampled four
times a second during a load (on 12 December 2026).

| Block | Bytes | Loaded at | Ends up |
|---|---|---|---|
| `ESCAPE` | 205 | BASIC area | the first BASIC loader |
| `b1` | 1,770 | BASIC area | Speedlock 2's loader, which runs at `$FC46`-`$FCC3` |
| 70 | 18 | `$A000` | the loader's own |
| 137 | 6,912 | `$4000` | the loading picture, still on the screen at the hand-over |
| 139 | 4,610 | about `$EA60` | moved down to about `$E760`-`$F960` |
| 141, 143 | 2 and 4 | | the loader's own |
| 145 | 30,000 | `$5E00` | moved down to `$5B00`-`$D22F` |
| 147 | 5,941 | `$D32F` | moved down to `$D02F`-`$E763` |
| 149 | 802 | `$FC60`, by the ROM | whole at `$FC60`-`$FF81` at the hand-over |

The 802-byte block holds the start of the move: at `$FDE1` the loader
code points `HL` at `$FDE0` and `DE` at `$FAE0` and runs `LDDR`, which
moves everything from `$5E00` up to `$FDE0` 768 bytes down, to
`$5B00`-`$FAE0`; then `$FDF0` jumps to `$F068`. The input routines at
`$FE00`-`$FEF3` came on that block too and are not moved.

## The loader, in a paragraph

A BASIC program loads Speedlock 2's BASIC-wrapped loader, which takes the
tape over: tones of its own between blocks, data decrypted as it
arrives, the loading picture first. The last block loads through the
ROM's own routine and carries the move that puts the game in place. Not
annotated further, by policy.
