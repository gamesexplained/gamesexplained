# Maniac Mansion — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

G64 images from the C64 Preservation Project's collection at the Internet
Archive (`C64_Preservation_Project_10th_Anniversary_Collection`, the
`G64.zip` listing, folder `m`), downloaded 31 December 2026. The first two
are the game analysed; the others were compared with it.

| File in the collection | Saved as | SHA-256 of the `.g64` |
|---|---|---|
| `maniac_mansion_s1[activision_1987](!)` | `work/en1.g64` | `d26788e8a672f62f64beb19192b4fafbd589f531271f3bf9112b03a15ade7d3d` |
| `maniac_mansion_s2[activision_1987](!)` | `work/en2.g64` | `b83324c5bf319140fe9bfbd82e7a20a9700cc316cb9578fab76664b094effdaf` |
| `maniac_mansion_s1[lucasfilm_1989](ntsc)` | `work/us1.g64` | `63d7c42067cec87f330cd1274c131dc62dddac5ff2e7a4b035c1d8670f05d26a` |
| `maniac_mansion_s2[lucasfilm_1989](ntsc)` | `work/us2.g64` | `e4da82672b4d0080961021c059bf9325a62fa5c0989e619856415156c5466175` |
| the German release, side 1 | `work/de1.g64` | `9044fce1b1886c0411b2be3225ed712fd29a0e0f1de931bb0316d8675231f992` |
| the German release, side 2 | `work/de2.g64` | `bab721af0567faa24bb2b9ac055681beb67745ee9e2206138d35d17c1349c106` |
| `maniac_mansion_demo[lucasfilm_1987]` | `work/demo.g64` | `ab5b05070ff5f938049aabfebb969460f48435c9ac6c9d05c77678f36b140142` |

The original English release of 1987: one disk with two sides, marked `(!)`,
a verified good dump, not a crack. Side 2 is byte for byte the American
one, and the 1989 American program is the same as this one, unscrambled,
but for `$0400`-`$050B`.

Side 1's directory names three files: `COPYRIGHT` (loads at `$02D2`),
`1987` (at `$9C00`) and `LUCASFILM` (`$0400`-`$9AFF`). The rest of both
sides is the game's rooms and what goes with them, listed in `media.json`.

## From power-on to play

1. Autostart `work/en1.g64` in drive 8. Warp is fine throughout.
2. Choosing the kids, from side 1: with a joystick in port 1 move the
   pointer over a kid's picture and press fire (Bernard is at character
   position 25, 56 of the pointer's variables, Razor at 29, 56), then START
   (37, 37). Dave always comes along.
3. The opening plays: the meteor, the title, the credits, tune 58.
4. "Put in side 2 and push joystick button." Attach `work/en2.g64` and
   press fire briefly.
5. The scene at the gate; about 50 seconds later the verbs appear and the
   cursor follows the stick. This is steady-state play.

Snapshots, all in VICE's format, saved without ROMs:

| Snapshot | When | What it is for |
|---|---|---|
| `work/entry.vsf` | stopped at `$0400` with `LUCASFILM` loaded and unscrambled | the hand-over |
| `work/startup.vsf` | the start-up's copies done, the heap not cleared yet | the listing's image: it holds the start-up and what it copies away |
| `work/cleared.vsf` | after the heap clear | which of the program's bytes the start-up wipes |
| `work/side2-prompt.vsf` | step 4, while the screen asks | the music's part: its player is in the heap |
| `work/play-gate.vsf` | step 5 | steady-state play |

`work/*.ram` are the 64 KB of RAM from each.

The three endings and the deaths were played in the kit's ScummVM
(`kit/skills/cpu/scumm`), from D64 copies of the same two sides in
`work/scummvm/`, by the scripts in `work/play/`.

## Steady state

All the ROMs are banked out in play. The hardware vectors are the game's
own: `$FFFE` leads the chain of raster interrupts that starts at `$10A1`
and ends in frame_irq (`$167A`), and `$FFFA` points at `$18EA`, an `RTI`.
The video chip is in bank 3: screens at `$C800` and `$CC00`, shown in
turn, the room's characters at `$D800` and the interface's at `$F800`,
sprites at `$E000` and `$E800`.

The start-up copies blocks of the program to `$0100`, `$CAD0`, `$D000`,
`$F040`, `$F0C0` and `$F800`; the heap clear then wipes the sources. The
memory map is in `parts/main/facts.md`.

## Parts

Rooms, scripts, costumes and sounds are data read into the heap as the
player meets them (`kit/skills/core/15-parts`). The scripts are programs
for the SCUMM interpreter, counted under `coverage.virtual` in main's
`part.json`. One resource is 6502 code: the music's player.

| Part | What | Snapshots, in the part's `work/` |
|---|---|---|
| main | the program and everything the start-up copies | `entry.vsf`, `startup.vsf` (the listing's) |
| music | sound 1 or 2 where the opening leaves it, `$B5AC`-`$BB6A`, over main | `music.vsf` |

## The loader, in a paragraph

`COPYRIGHT` loads over BASIC's vectors and so runs itself; it loads `1987`,
which loads `LUCASFILM` and starts it at `$0400`. The start-up sends the drive its own program, and from then
on the game reads sectors through it. Not annotated further, by policy.
