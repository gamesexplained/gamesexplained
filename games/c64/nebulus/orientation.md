# Nebulus — orientation

How to get from the contributor's own copy to the analysed state.

## The image

`nebulus.g64`, 317,884 bytes, SHA-256 `25b5b993…8221e`: a GCR image of the
publisher's PAL disk, Hewson Consultants, 1987. The disk's name is
`NEBULUS GMA87`, and the loader's own screen says `GMA87` too. The directory
lists two files, `AS` (103 bytes, loads at `$02A7`) and `GM1` (1,274 bytes,
loads at `$0334`). Everything else is in sectors no file holds. There is no
cracker's intro and no trainer.

## From power-on to play

1. Attach the image and autostart its first file (`LOAD"*",8,1`). VICE's
   default drive emulation loads it; no `vicerc` is needed.
2. The loader prints `System : PAL` and `Loading .... Nebulus ....`, then
   shows the loading picture. No key is needed. The title is up about 45
   seconds after the start, without warp.
3. The title changes between the credits and the high scores every four
   seconds. Joystick fire (either port) starts a one-player game.
4. The stage screen (`GAME ON … ENTERING THE TOWER OF EYES`) goes away by
   itself or on fire. The submarine brings Pogo, about four seconds.
5. Hold the stick right for 0.6 s, let go, and save `work/play.vsf`.

Snapshots, all saved without ROMs:

| File | State |
|---|---|
| `work/entry.vsf` | the hand-over: a stop on `$8000` after a hard reset |
| `work/title.vsf` | the high-score page of the title |
| `work/play.vsf` | tower one, Pogo on the bottom ledge; the listing is built from this one |
| `work/tower1.vsf` … `tower8.vsf` | the first pass of play on each tower: `title.vsf` with the tower number put in `start_tower` (`$8016`), then fire |
| `work/sea.vsf` | the underwater run after tower one |
| `work/loading.vsf` | the loading picture, 18 seconds after the start |

## Hand-over and play compared

Every byte of code and authored data is the same in both but for variables
and self-modified operands, with one exception: the four robot sets load at
`$7000-$77FF`, which becomes the first screen, and `video_init` moves them
to `$1800-$1FFF` first. On a tower one of them is exchanged with the letters
F to Z (`robot_set_swap`). The underwater characters load at `$7800-$7FFF`
and are moved to the RAM under the I/O area at `$D000`.

## Steady state

`$01` is `$75` in play: RAM at `$A000-$BFFF` and `$E000-$FFFF`, the chips at
`$D000`. The vectors at `$FFFE` and `$FFFA` are the game's. Its raster
interrupts chain, each writing the next one's address: `irq_bottom` (line
250), `irq_panel` (0), `irq_view` (80), `irq_colours` (92), then
`irq_sea_split` on a tower with the sea in view, or `irq_deep_1` to
`irq_deep_7` underwater, and `irq_bottom` again. The NMI is an `RTI`.

Nothing is loaded after the title. All eight towers, the underwater run and
the music are in memory from the start: the game is one part.

## The loader, in a paragraph

`AS` starts `GM1`, which reads the rest of the disk through its own drive
code. There are three more files, reached by sector chains and in no
directory: the loading picture with its viewer (tracks 16 and 17, load
address `$1800`; the viewer copies the pixels to `$E000` and the colours to
`$D800`), the main program (tracks 19 to 28, every byte EORed with `$C9`,
loads at `$2000-$CFFF`), and the sprites and sound (tracks 14 to 16, plain,
load at `$E000-$FDFF`, over the picture). Then it jumps to `$8000`. Every
byte of the last two files is in memory at the hand-over. Not annotated
further, by policy.

## The emulator

vice-mcp v4.0.0 (the release zip for Linux x86_64) passed 57 of 57 checks.
