# Bionic Commando — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`bionic_commando[capcom_1988](pal)(!).zip`, a G64 of the European disk
published by Go! (SHA-256 of the G64 `4324af32…`, in `media.json`). The
directory holds eight files: `T` (the boot file, 591 bytes, loaded at
`$0302`), `P` (49,822 bytes at `$0801`, a packed image of memory) and the
six stage files `0`-`5`. Sectors outside the directory on tracks 1, 2, 3
and 5 hold encrypted drive code: the disk is copy-protected. The same
folder of the contributor's also held `bionic_commando[capcom_1988](!).zip`,
the separate American conversion released by Capcom USA, which this run
did not analyse (`agent-history.md`).

## From power-on to play

1. Attach the G64 to drive 8 and autostart it (`LOAD"*",8,1`): `T` loads
   over the BASIC vectors, starts at `$0330`, decrypts itself and loads `P`.
2. `P` puts the game's memory back and jumps to `$0500` (`game_start`):
   this hand-over is `work/entry.vsf`, taken with an execution checkpoint
   at `$0500`. The game then loads stage files `0` and `1` by name.
3. The title pages cycle (credits, high scores, team). Fire on joystick
   port 2 starts a game at stage 1; the commando parachutes in.
4. `work/play-level1.vsf` is stage 1 in play, about ten seconds after fire.

## The parts

| Part | Files | Snapshot | Route |
|---|---|---|---|
| `engine` | `P`, then `0` and `1` | `parts/engine/work/entry.vsf` (a copy of `work/entry.vsf`), `play-level1.vsf` | as above; stage 2 follows stage 1 with no load |
| `stage-3` | `2` and `3` over `$7800`-`$BFFF` and `$EC00`-`$FFBF` | `parts/stage-3/work/entry.vsf`, `play.vsf` | from `play-level1.vsf`: set `$58` to 1 and `$81` to 0, set PC to `$17C7` (`stage_end_walk_done`, the game's own change of stage), run to `$2C5A` (just after `load_stage_files` has loaded the pair): `entry.vsf`. Run on and push right for `play.vsf` |
| `stages-4-5` | `4` and `5`, the same addresses | `parts/stages-4-5/work/entry.vsf`, `play.vsf` | from stage 3's `play.vsf`: set `$58` to 2 and `$81` to 1, PC to `$17C7`, run to `$2C5A` |

Stage 5 follows stage 4 with no load. Back at the title after a game
that reached stage 3 or later, `return_to_first_pair` loads files `0` and
`1` again.

## Steady state

- Memory: the processor port is `$35` (RAM everywhere, I/O at `$D000`),
  so the ROMs are out; the VIC reads bank 3 (`$C000`-`$FFFF`), screens at
  `$C000` and `$C400`, the play charset at `$C800`, the panel charset at
  `$D000` (RAM under the I/O) and sprite frames `$48`-`$FE` at
  `$D200`-`$FFBF`.
- Interrupts: the raster interrupt at `$52D0` (`irq_top`) and the CIA 2
  NMI at `$5428` (`nmi_split`) split the screen and multiplex 24 virtual
  sprites; the music runs from the raster interrupt.
- Reloads: each pair of stages loads two files, the maps and charsets
  at `$7800` and the sprite frames at `$EC00`, saving zero page to
  `$CE00` around the KERNAL load.
