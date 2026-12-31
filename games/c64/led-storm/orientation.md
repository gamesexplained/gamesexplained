# LED Storm — orientation

How to get from the contributor's own copy to the analysed state.

## The image

`led_storm[capcom_1989](pal)(!).g64`, the C64 Preservation Project's image
of the original PAL disk published by GO!, 278,234 bytes, SHA-256
`e5b062a344e15d1c847744038b43a5f5d92db523f49c8a5785a044ed44286b51`. It was
taken from archive.org on 31 December 2026. The directory shows one
program, `*`, 3 blocks, which loads at `$0302` and starts by itself. The
game is one load; nothing more is read from the disk afterwards. It is
not a crack: nothing is added.

## From power-on to play

1. Attach the G64 to drive 8 and autostart it (`LOAD"*",8,1`). In VICE 3.10
   (vice-mcp v4.1.1) with true drive emulation the load takes about 100
   seconds.
2. The screen goes black and white lines run across it, one for each byte
   that arrives. There is no loading picture and no loading tune: the
   sound chip's registers are all 0.
3. The last instruction of the start-up code returns into `$13CE`,
   `main_program`. That is the hand-over: `work/entry.vsf`, stopped at
   `$13CE`, with A = 0, X = `$FF`, SP = `$FF`.
4. The title follows, with its three pages in turn: `work/title.vsf`.
5. Joystick in port 2. The fire button starts the game, and more presses
   skip the map. Play starts with a countdown: `work/play1.vsf`, stopped at
   the top of `play_loop` about four seconds into stage 1.

`listing.json` is built from `work/entry.vsf` with `work/play1.vsf` as the
second image.

## Steady state

The ROMs are banked out for the whole game (`$01` = `$35`). The interrupt
vector at `$FFFE` points to `bottom_irq` `$448F`, which hands over to
`play_frame_irq` `$44F2` in play and writes the next handler's address
itself; the non-maskable interrupt at `$FFFA`, from the timer of the
second CIA, makes the two splits under the panel. The video chip looks at
`$C000`-`$FFFF`, with the screen at `$C400` and the working character set
at `$C800`. The start-up code at `$0400`-`$04B5` is overwritten in play by the
moving background.

## The loader, in a paragraph

The boot program puts a fast loader in the C64 and in the drive, reads
tracks 2, 3 and 5 once (the loader itself and its protection), and then
the packed game from track 17 down to 9 and from 19 to 21. It changes the
border colour while each byte arrives, which draws the white lines. Not
annotated further, by policy.
