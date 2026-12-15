# Jack the Nipper II: In Coconut Capers — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

The original Gremlin Graphics cassette of 1987, as a TAP image:
archive.org item `uta_Jack_the_Nipper_II_in_Coconut_Capers_1987_Gremlin_Graphics_1308`
(the Ultimate Tape Archive, tape 1308), file
`Jack_the_Nipper_II_in_Coconut_Capers.tap`, 522,098 bytes, SHA-256
`181b4abcdd2ebfbb61a5d15c4a1e517808a83e35b724955404e7e2a5ccd09638`.
The header reads `C64-TAPE-RAW`. It is the publisher's own release, not a
crack: no intro, no trainer. Kept as `work/jtn2.tap`.

`python3 kit/c64/tap.py work/jtn2.tap` finds one file in the KERNAL's
format, `JACK II` (a BASIC line `SYS2064` and the first stage of the
loader, `$0801`-`$0990`), then the game in a turbo format of the loader's
own. The kit's table matches 29 stretches of that turbo data as "pages
after a 1 bit" blocks, but none of them holds the bytes the game has in
memory at the address the block names (4 of 256 bytes or fewer agree):
they are the loader's format read with the wrong rules (`media.json`).

## From power-on to play

1. `vice.reset(rpc, "hard")`, then `vice.autostart(rpc, "work/jtn2.tap")`
   (`kit/c64/vice.py`). The KERNAL loads `JACK II` and runs it.
2. The loader stripes the border and the whole screen while the turbo
   data loads: there is no loading picture and no loading tune. Autostart's
   warp ends with the KERNAL load; turn warp on again with
   `vice.warp(rpc, True)` for the turbo part, which takes about three
   minutes of warp in a cloud container (3 min 33 s at real speed).
3. The loader jumps to `$8010` (`SYS 32784`, the address the C64-Wiki's
   cheats give for going back to the game). A stopping checkpoint there
   gives `work/entry.vsf`, the hand-over. Turn warp off.
4. The game shows its credits screen with the title tune. There is no
   attract mode (30 seconds watched). Fire on joystick port 2 starts play.
5. `work/title.vsf` is the credits screen; `work/play1.vsf` is play,
   after walking right for four and a half seconds from the start.

## Steady state

- The hardware vectors at `$FFFA`-`$FFFF` are set by `$80A8`: NMI `$8090`
  (an `RTI`, so RESTORE does nothing), reset `$8091` (blanks the screen
  and flashes the border for ever), IRQ `$80A0`, which saves the
  registers and jumps through `$0314`. In play `$0314` holds `$8302`.
- `$8000`-`$8008` holds a cartridge header, `CBM80` with both vectors at
  `$8091`: a reset button sends the machine to the same dead end.
- `$01` is `$15` in play: RAM everywhere but `$D000`-`$DFFF`, which shows
  the chips. Code runs under the KERNAL (`$E000`-`$E830`, the music, and
  `$FD60`).
- The video chip uses bank 1 (`$DD00` bits 0-1 = `%10`, `$4000`-`$7FFF`).
- One load: the game's code has no tape routine and never touches the
  cassette motor bit of `$01` (the census in `40-sweep`).
- `work/entry.vsf` and `work/play1.vsf` agree outside the screen, the
  buffers at `$0800`-`$0EFF` and `$4400`-`$47FF` and the variables, so
  the listing is built from `work/entry.vsf`.

## Emulator check

`python3 kit/scripts/tools.py --platform c64 check-emulator` on
`release v4.0.0, v4.0.0-linux-x86_64-gui.zip`, 15 December 2026: 57 of 57
passed. No workaround applies.

## The loader, in a paragraph

`JACK II` copies three pieces of itself to `$02A7`, `$0330` and `$0400`
and jumps to the last, which sets a CIA 1 timer interrupt that reads one
pulse at a time from the cassette, changing the border colour with each
bit. The turbo blocks load the rest of the game, the RAM under the KERNAL
included, and the loader then jumps to `$8010`.
Not annotated further, by policy.
