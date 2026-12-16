# Ghosts 'n Goblins — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`ghosts_n_goblins[elite_1986](wg).g64`, 278,234 bytes. The header reads
`GCR-1541`, version 0, so it is a GCR image of a 1541 disk, not a plain
sector image. `kit/c64/disk.py` reads it as a normal directory, disk name
`SIG`, id `WG`, 662 sectors, none with a bad checksum:

| File | Blocks | Bytes | Loads at |
|---|---|---|---|
| `FIRSTFILE` | 1 | 76 | `$02BB` |
| `1.0` | 8 | 1,794 | `$C900` |
| `2.0` | 2 | 268 | `$9634` |
| `.3` | 50 | 12,689 | `$4000` |
| `.2` | 4 | 1,004 | `$D800` |
| `.1` | 53 | 13,314 | `$0C00` |
| `.4` | 146 | 36,867 | `$4000` |
| `.5` | 57 | 14,258 | `$0850` |

This is a cracked release, not the original Elite disk: `FIRSTFILE`,
`1.0` and `2.0` are a fast loader and its start-up, and `2.0` carries a
greeting text (`AAAACK WILFA #0`). The game files themselves (`.3`, `.4`,
`.5`) land in memory byte for byte, so the game's code is what the
loader is handed, unpacked. No trainer menu appears. Whether the crackers
changed any byte of the game cannot be told from this image alone; no
second release was compared (see `TODO.md`).

## From power-on to play

1. Attach the image and autostart it (`vice.autostart()`), which loads
   and runs `FIRSTFILE`. It overwrites the BASIC vectors at `$0300`, loads
   `1.0` with the KERNAL and jumps to `$CC00`.
2. `1.0` puts its drive code into the 1541 and loads the rest with it.
   The fast loader then copies a 256-byte stub to `$0208` and jumps to
   `$02A2`, which loads, in order, `.1` and `.2` (the loading picture: a
   bitmap at `$2000` with its screen at `$0C00` and colours at `$D800`),
   shows it, loads `.3` to `$4000`, calls `$7148` inside it (which copies
   `$4000`-`$6FF7` up to `$D000`-`$FFF7` with the I/O and ROMs banked
   out), loads `.4` to `$4000`-`$D000` and `.5` to `$0850`-`$3FFF`, and
   jumps to `$0850`. At normal speed this takes about two and a half
   minutes; with warp it takes seconds.
3. The game's title screen appears (credits, then the high score table,
   alternating). Push fire on a joystick in port 2 to start play.
4. Snapshots in `work/`, all saved without ROMs:
   - `entry.vsf`: the hand-over, a stopping checkpoint on `$0850` (the
     game's first instruction), reached from a hard reset. **The listing
     is built from this one.**
   - `title.vsf`: the title screen, after the load.
   - `play-round1.vsf`: the graveyard, a few seconds after pressing fire.

## Steady state

Emulator: `release v4.0.0, v4.0.0-linux-x86_64-gui.zip`; `check-emulator`
passed 57 of 57, so no workaround applies.

During play `$01` is `$35`: the BASIC and KERNAL ROMs are banked out and
the I/O is in. The KERNAL vector at `$0314` still holds `$EA31`; the game
runs on the hardware vectors, `$FFFE` = `$31E5` (IRQ) and `$FFFA` =
`$31E4` (NMI, a single `RTI`). The VIC-II looks at bank 3: the play
screen is at `$F400` (`$D018` = `$DC`).

The hand-over and the play snapshot differ only in zero page, the stack,
`$3446`-`$359E` (variables), `$C000`-`$C0BA` (variables) and the screen
at `$F400`-`$F7FF`. Everything else, code and data, is the same in both,
so the whole game is in memory at once and nothing is loaded per level:
it is one part. The game uses all of RAM: `$0850`-`$3FFF` from `.5`,
`$4000`-`$D000` from `.4`, and `$D000`-`$FFF7`, under the I/O and the
KERNAL, from `.3`.

## Code map

`codemap.json` was recorded from the hand-over: the title and high score
screens, play on all four levels (reached by setting the level byte
`$3536` to 0-3 at the level set-up, `$0FD7`), deaths, the ending (setting
`$3591` to 1 on level 3), a game over and the high score entry.

## The loader, in a paragraph

A one-block boot (`FIRSTFILE`) overwrites the BASIC error vector so that
it runs on load, then loads `1.0` with the KERNAL. `1.0` sends a fast
loader to the drive, and its stub at `$0208` names each file in turn
(`.1` to `.5`) and loads it with the fast loader, showing the loading
picture while the rest loads. It is the crackers' wrapper around the game
and is not annotated.
