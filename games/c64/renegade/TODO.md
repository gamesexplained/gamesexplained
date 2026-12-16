# Renegade — TODO

Next: a full audit of the listing's comments and a second sample (sample 1612 found 9 of 80 wrong), then Gold page by page, then a Play tab.

## For Gold
- Each page read and edited by a person (`copy` is `agent-draft`).
- Name the moves the routines leave unnamed on the Graphics viewer (enemy moves 2, 9, 10, 11, 13, 14 and 15 by set).
- Live checks of the code-read mechanics on Gameplay: the knife's one-touch kill, the sit and collar moves, the bullet's missing height test.
- Try a joystick in port 1 as the attack pad (Controls, open question).
- The motorbike: find which shapes draw the bikes of level 2 and say so on Graphics.

## For Platinum
- A Play tab: the fighter handlers, the wave scripts and the scroll ported to JavaScript and run in lockstep with the game.

## Leads not yet on a page
- `build_sprites` `$9C56` reads `$9066,x` with X = slot*3: enemies take their half-pixel x bit from fields of slot 1. Check in the emulator; a Discoveries Bug if it shows.
- A jump clears a charging bike, and Wayne's blows pass over a bike (`$B874`, flag bit 6).
- The music driver writes `$C33D` and reads `$C35F` without an index; the bytes "FIL" at `$C17B` are never read.
- Enemies stand 2 pixels further off while Wayne attacks toward them; the punch combo continues only on a repeated press (`$ADAE`).
