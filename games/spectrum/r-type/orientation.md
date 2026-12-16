# R-Type — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`work/rtype.tzx`: TOSEC "R-Type (1988)(Electric Dreams).tzx", 139,632
bytes, SHA-256
`5942fe287026e8eb58981c706887b5affe25e82adc326f959788a4ed2e7bd518`. The
original Electric Dreams release on two sides of one cassette, with
SpeedLock 4 protection on side 1. No trainer or crack. Its level 8 differs
from level 7, so it is not one of the first tapes Bob Pape describes,
whose level 8 was a renamed level 7.

The tape, block by block (`media.json` lists each one):

| Blocks | What |
|---|---|
| 1-2 | BASIC "R-TYPE", 4,933 bytes: SpeedLock's first stage |
| 3-13 | SpeedLock 4 blocks; 6, 11 and 13 are the loading picture (Dobkeratops and the R-Type logo, signed MaK), encrypted |
| 14-33 | SpeedLock 4 blocks of the game, encrypted on the tape |
| 34-35 | text and "stop the tape": end of side 1 |
| 33 + 4N, 34 + 4N | level N's header (turbo, 18 bytes, flag $E6, its digit at offset 13 and its length at 16) and its data, each followed by a stop block, for N = 1 to 8 |

## From power-on to play

All of it is scripted, on the kit's own 48K machine with the tape played
as a TZX player plays it: `node scripts/route.js all` writes every
snapshot below into `work/` in about 35 seconds.

1. `scripts/route.js entry`: `LOAD ""` and the whole of side 1
   (`kit/spectrum/tapeload.js`); SpeedLock's last stage hands over at
   $61A8. Snapshot `work/entry.sna` there (the loading picture is still
   on screen).
2. $61A8 sets SP to $6FFE and IY to $5C3A, moves $C53C-$E7CD up to
   $DD10-$FFA1 with LDDR, writes $30 to port $7FFD (which locks paging on
   a 128K machine) and jumps to $85FD. `route.js start` saves
   `work/start.sna` at $85FD.
3. The game sets interrupt mode 2 and shows its technical specification
   picture (from $DD18) with credits scrolling under it, about 35
   seconds; no key skips it. Then the R-TYPE logo and "REWIND SIDE 2 THEN
   PRESS ANY KEY".
4. A key starts the level loader ($FE03), which loads level 1's header
   and data from side 2. "STOP TAPE THEN PRESS ANY KEY", a key, then the
   title, which alternates with "TODAY'S BEST PILOTS". Fire (0, the
   Sinclair joystick's default) starts play.
5. `route.js level N` reaches level N: where the loader is about to move
   its level digit on ($FE32), the digit at $719C is set to N - 1, and
   the tape is played from level N's header. It saves
   `work/level-N-loaded.sna` with the level just loaded and
   `work/level-N-play.sna` a few seconds into the level with fire held.

## The parts

The game is nine parts (`kit/skills/core/15-parts`). `engine` is what
side 1 leaves in memory; each level is loaded over it, at $C4AE.

| Part | Loads | Snapshot route |
|---|---|---|
| engine | side 1: everything but $C4AE-$F859 is the same in every level's snapshot | `route.js entry`, `route.js start` |
| level-1 | $C4AE-$F859, 13,228 bytes | `route.js level 1` |
| level-2 | $C4AE-$F6E5, 12,856 bytes | `route.js level 2` |
| level-3 | $C4AE-$F7BF, 13,074 bytes | `route.js level 3` |
| level-4 | $C4AE-$F773, 12,998 bytes | `route.js level 4` |
| level-5 | $C4AE-$E775, 8,904 bytes | `route.js level 5` |
| level-6 | $C4AE-$E73E, 8,849 bytes | `route.js level 6` |
| level-7 | $C4AE-$F772, 12,997 bytes | `route.js level 7` |
| level-8 | $C4AE-$F379, 11,980 bytes | `route.js level 8` |

Before level 1 loads, $DD18-$F817 holds the technical specification
picture and its attributes, shown once and then overwritten by the
level; that is the engine part's own range.

## Steady state

Interrupt mode 2 with I = $84: the table at $8400-$8500 is all $83, so
every interrupt goes to $8383, which jumps to $BE23. 48K only: the game
writes $30 to port $7FFD once and never pages. Each level's code and data
are at $C4AE up to at most $F859; everything else in memory belongs to the
engine part and stays from level to level, apart from a few bytes each
level writes (open: $7A8A, $BE68-$BE72, $F9E8, $F9F2, $F9FE, $FA84). The screen is drawn from a
back screen in memory (Pape: a 6,912-byte copy and two 640-byte
collision maps).

## The loader, in a paragraph

The level loader at $8F1F is the ROM's LD-BYTES ($0556) moved up and
retimed for a faster tape: its flag byte is $E6, its edge-timing
constants are changed, and the border stripes are red and black on the
lead-in tone and blue and black on the data, from a mask it writes into
itself ($8FB4). `kit/spectrum/romcopy.py` matches
$8F5E-$8FA1 to the ROM's $05A3-$05E6. The 16 bytes after it, $8FBB-$8FCA,
are the tail of another version of the edge routine, which took its
border colour from the R register. Side 1 is SpeedLock 4 and is not
annotated.
