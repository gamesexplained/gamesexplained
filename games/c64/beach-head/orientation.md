# Beach-Head — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`beach-head[access_1983](v1)(!).g64`, a G64 of the protected Access
Software original, version 1, from the contributor's own collection (zip
of the same name). The directory holds BEACH-HEAD, MAIN, SPRITES and
SPBLOCK (one file under two names), HICODE, LOCODE, TOPTEN and FILTER.
Nothing on it is from a cracker: no intro, no trainer, the protection
intact (`media.json` answers every file).

## From power-on to play

1. Attach the G64 in drive 8 and autostart it (`vice.autostart`), true
   drive emulation on: the loader checks the disk's protection.
2. BEACH-HEAD (a compiled BASIC program) prints PLEASE WAIT 2 MINUTES and
   loads MAIN. MAIN loads SPRITES (and moves them up with SYS 16256),
   HICODE and LOCODE, reads FILTER and TOPTEN, and calls the title with
   SYS 25992 ($6588). Warp mode shortens the wait.
3. The title shows BEACH-HEAD on a beach, then the skill menu. Keys 1-4
   start one player at skills one to four, 5-8 two players. Left alone,
   the menu starts the demo after its clock counts 30 seconds.
4. Snapshots in `work/`:
   - `entry.vsf` (and `play-round1.vsf`, the same file): stopped at the
     first instruction of $6588, every file loaded. The listing is built
     from it.
   - `menu.vsf`: the skill menu waiting for a key.
   - `play-recon.vsf`: one-player game, skill 1, on the map (aerial
     reconnaissance) with the fleet at its start.

To reach a stage for a screenshot without playing to it, load
`play-recon.vsf`, stop at $682C (the map's main loop) and set PC to the
stage's entry: $6C29 the hidden passage, $7076 general quarters, $78DE
battle stations, $86C9 the final battle. The beach ($811A) entered this
way stays on GET READY; its reference picture comes from the demo.

## Steady state

- MAIN, the BASIC program at $0801-$196B, runs the menu and calls the
  game with SYS 13255 ($33C7, play_one_game), which returns to BASIC at
  the end of the game.
- During play $01 = $35: BASIC and KERNAL ROMs out, I/O in. The KERNAL's
  last page is copied into the RAM beneath it, so $FFFE still reaches the
  interrupt, which jumps through $0314 to raster_irq_handler ($30CA). The
  readouts that print numbers switch the ROMs back in for the call.
- Raster interrupt at line $CE: above it VIC bank 1 ($4000-$7FFF),
  multicolour characters at $4000, screen $4800; below it the panel in
  bank 0, the ROM font and the screen at $0400.
- Code: LOCODE $1E00-$3BFF, HICODE $6580-$95FF. Data: HICODE
  $97D0-$BFFF (pictures, character sets, the beach map). Variables
  $9600-$97CF. Sprite shapes packed in the store $E000-$FDFF, under the
  KERNAL ROM, unpacked into $5000-$657F at each stage's start.
- Nothing is loaded after the start: every stage is built from what is
  in memory.

## The loader, in a paragraph

BEACH-HEAD is a BASIC program compiled with PETSPEED. It checks the
disk's protection, leaves the bytes the game's own checks look for at
$029E, $03FF and $07FF, prints PLEASE WAIT 2 MINUTES and loads MAIN.
Not annotated further, by policy.
