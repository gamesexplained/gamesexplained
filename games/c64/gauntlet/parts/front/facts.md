# Gauntlet, the title and the hero selection — verified technical facts

Current truth for SPIC, the program the disk's loader starts at `$2800`. Every fact names the
routine or table it comes from, read in `work/front-title.vsf` (the title picture up, saved in VICE
on 24 December 2026) and in the disk's files. The port in `../../port/src/front.js` runs in step
with this code from `$2800` to its last jump (`../../port/test/front.js`).

## Memory layout

| Thing | Where |
|---|---|
| Title tune, DATATITLE | `$1000`-`$11FB` |
| Music player: the code of the game's PLAYER-$E000, a byte further on in its page, its pointers at `$B0` | `$2001`-`$2583` |
| Its state and the SID's shadow | `$2584`-`$269F` |
| Program | `$2800`-`$281F`, `$3067`-`$387B`, `$3947`-`$3979` |
| Strings and the two pages of text | `$2820`-`$3066` |
| File names, lengths, addresses | `$38BD`-`$3946` |
| Tables for the message window | `$397B`-`$3A7A` |
| Picture: the title's, then the selection's, as they load | `$4000`-`$6710` |
| Screen, for the pictures and the text pages | `$6000`-`$63E7` |
| Sprite shapes: the logo's six, then the glove's four | `$6740`-`$68C0` |
| Font, GAUNTFONT, 128 characters and rubbish after them | `$7000`-`$7FFF` |
| The picture kept from under the window; the window's text | `$8000`-`$83BF`; `$8400`-`$87BF` |
| The heroes chosen, for the game; its flag for loading their files | `$CFFE`, `$CFFF`; `$CFFD` |

## Sequence

1. `title_start` (`$3067`) loads GAUNT.SPR, SPIC F GAUNTLET, DATATITLE and GAUNTFONT, moves the
   picture's colours and screen into place, and starts the tune, which `title_irq` plays once a
   frame from the raster interrupt.
2. `title_bars` (`$3152`) colours the logo. Six black sprites, expanded both ways, have the logo's
   shape; from raster line `$BF`-`$C1` they get a new colour every three lines, fifteen times, all
   six at once. The bars start a line higher each frame and turn by one colour every third frame,
   which reads as a steady upward roll.
3. The picture ends with SPACE or joystick 1's fire, looked at every third frame, or with the tune,
   which clears `music_on`: 18 seconds in.
4. The credits and the controls page (`text_page`, 25 rows of 40 characters and a colour), a press
   each. The tune goes on under both.
5. `select_start` (`$3251`) stops the tune and loads MODED OPTION and GLOVE.BIN.
6. The glove (`glove_stick`): two pixels a frame sideways and a line up or down. ONE is at X
   `$34`-`$4C`, TWO at `$6C`-`$84`, both at Y `$82`-`$89`; `players_point` turns the word inside
   out and fire takes it.
7. The heroes: the quarter of the picture the glove is in, split at X `$5C` and Y `$92`
   (`glove_quarter`): Warrior top left, Elf top right, Valkyrie below left, Wizard below right.
8. In a game for one, player two's hero is still chosen, at random from the other three
   (`choose_other`, CIA 1's timer A): it is the one who appears when a second player joins. In a
   game for two, player two chooses on joystick 2 and cannot take player one's.
9. `challenge` (`$3488`) slides THE CHALLENGE AWAITS up the bottom row, loads GAUNTPROG and jumps to
   it at `$8000`.

## Slips and left-overs

- `select_start` has `AND $FE` where `AND #$FE` was meant (`$325C`). The byte at `$FE` is 0, so all
  of `$D01A` is cleared and not only its raster bit: no harm.
- PLAYER2, a file to go to `$2000`, is in the list of names, and neither loaded nor on the disk.
- The string "THE END IS NIGH" (`$3A7B`) is never printed.
- A store of 0 to `$BFFD` (`$34D5`) lands where GAUNTPROG is loaded next.
