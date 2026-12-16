# Hawkeye — orientation

How to get from the contributor's own copy to the analysed state.

## The image

Two G64 images of the PAL disk, one for each side: `work/side1.g64` and
`work/side2.g64` (the contributor's "Hawkeye (s1) (pal)" and "(s2) (pal)"
releases, original Thalamus disks with their copy loader). Side 1's
directory shows one file, `HAWKEYE (BWB)'88`, 1,060 bytes loading at
$0326; everything else on both sides is read by the game's own fast
loader from sectors the disk's map marks free (side 1) or a disk with no
directory at all (side 2). A second side-2 image, "(alt)", differs in
190,000 bytes and was not used.

## From power-on to play

1. Autostart `side1.g64` in VICE (true drive emulation on). The boot
   file takes over the KERNAL's output vector, uploads its drive code and
   loads the packed menu (file "P").
2. The menu (`menu.png`): keys 1, 2 and 3 move the bar, RETURN loads the
   chosen file: 1 "play HAWKEYE" (file "L"), 2 "see TALK to me" (file
   "D"), 3 "see the MONSTER show" (file "S").
3. Choosing 1 shows the loading picture with its music mixer while it
   loads the game's main file "M"; press fire in port 2 when the load ends.
4. The game asks for side B: attach `side2.g64` and press fire. The title
   and attract sequence run; fire in port 2 starts play.
5. Snapshot `parts/resident/work/play-round1.vsf`: level 1 in play.

## The parts

| Part | Load | Snapshot and route |
|---|---|---|
| menu | the boot file and "P" | `parts/menu/work/play.vsf`: the menu after the autostart |
| talk | "D" | `work/entry-talk.vsf` at $0810 after RETURN on line 2; `play.vsf` after running with SPACE presses |
| monsters | "S" | same, line 3 |
| loading | "L" | `work/entry-game.vsf` at $0810; `play.vsf` 48 s later, during the load of "M" |
| resident | "M" (side 1) | as above, step 5 |
| level-01 .. level-12 | side 2, "*" and a digit or letter | load `play-round1.vsf`, attach `side2.g64` again (a snapshot load leaves the drive empty), poke $0206 with the level number minus one ($C0-$CB), set PC to $5C00 and stop at $11B7: `entry.vsf`; `play.vsf` six seconds later |
| secret | side 2 | from level 5's `play.vsf`: attach side 2, $98DE = 0, $21B9 = 0, PC = $1503 (level_finished), stop at $11B7 |
| ending | side 2 | as for a level with $0206 = $CC, stopping at $A000 |

The three side-1 programs are packed with one cruncher (BASIC line SYS
2064): breaking at the first instruction outside $0000-$01FF after the
unpacker starts gives their unpacked state ($C000 for the menu, $0F08 for
the talk, $0840 for the monster show).

## Steady state

In play the game runs from raster interrupts chained through irq_next
($1190), with BASIC and the KERNAL banked out ($01 = $35). The panel is in
video bank 0 (screen $0400, font $0800); the play area is in bank 3
(screens $C000 and $C400 swapped, four character sets at $E000-$FFFF
picked by the fine scroll, sprites at $C800-$DFFF). Each level is loaded
while the bonus room plays, into $98E0 and unpacked into $9900-$FFF6.

## The loader, in a paragraph

The boot sends 481 bytes of drive code to the 1541 with memory-write
commands and starts it. From then on the C64 asks for a file by sending
the drive three bytes on the clock and data lines of CIA 2 and receives
the file two bits at a time, with $AC as an escape code for the end of a
file, the end of a part of it, and a pause while the drive reads its next
sector. Not annotated further, by policy.
