# Last Ninja 2 — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

Two G64 disk images, one for each side of the PAL disk System 3 sold in
1988, from the contributor's own collection:

- `last_ninja_2_s1[system_1988](pal)(alt2)(noprot)(!).g64`, SHA-1
  `9304c8241dde1d05d286b15fd6f23e4bae1f8dff`, saved as `work/side1.g64`
- `last_ninja_2_s2[system_1988](pal)(alt2)(noprot).g64`, SHA-1
  `33ff3524730890a40acf3c6bd9e17ace68b53c11`, saved as `work/side2.g64`

The headers say `GCR-1541`: they are GCR images, read through VICE's own
drive processor. The names say the copy protection has been taken off
(`noprot`); the game's own files and loader are otherwise as the
directory below shows them, and no cracker's intro or menu appears.

Side 1 holds `THE LAST NINJA 2` (a 127-byte boot program at `$0801`),
`(C)1988 SYSTEM 3` (the engine, the status panel and the loading picture,
packed, 11,849 bytes), and for each of the first three levels two packed
files, `1A`/`1B` to `3A`/`3B`. Side 2 holds `4A`/`4B` to `7A`/`7B`. Each
`A` file is a level's title card and title tune, each `B` file the level
itself (the directory names the `B` files: `1B.CENTRAL PARK`, `2B.THE
STREET`, `3B.THE SEWERS`, `4B.THE BASEMENT`, `5B.THE OFFICE`, `6B.THE
MANSION`, `7B.FINAL BATTLE`; the `A` files' names are padded with `$C0`).

The engine has a stretch of code that would turn on cheats, switched off:
at `$1784` and `$1796` a `LDA #$00` / `BEQ` pair jumps over two patches
(one writes `LDA` over an instruction in the level, picked by a table at
`$17BB`/`$17C2`; the other copies `LDA #$01 : STA $02AF` (five bytes) from
`$17B5` into the level, picked by `$17C9`/`$17CF`). The game's own code
never takes those branches.

## From power-on to play

On a PAL C64 in VICE (build in `game.json`), hard reset, then:

1. Autostart `work/side1.g64`, file `THE LAST NINJA 2`. The boot program
   loads `(C)1988 SYSTEM 3` through the KERNAL; the loading picture (the
   LAST NINJA 2 logo above the status panel) is on screen while the first
   level's files load.
2. The boot code at `$0FC7` jumps to `$16B8`, the engine's first
   instruction: `work/entry.vsf` (and `parts/engine/work/entry.vsf`) stops
   there. The engine sets the machine up and calls its loader
   (`$1000`) for `1A`, about 45 seconds of real time with the drive
   emulated (warp is safe during the loads).
3. The title card is drawn (`JSR $4E00`, `$1701`) and the level's tune
   plays from the wait loop at `$1714` until fire on either port or the
   space bar (`$DC00` AND `$DC01`, bit 4). Press Space; `1B` loads.
4. The level shows its credits (THE LAST NINJA II / CENTRAL PARK / ©1988
   SYSTEM 3 / WRITTEN BY JOHN TWIDDY / DAUBED BY HUGH RILEY / MUSIC BY
   MATT GRAY) and waits for fire. Port 2 fire, held for 60 frames, starts
   play; 150 frames later is `parts/central-park/work/game.vsf`.

Warp is safe during the loads only; switch it off before play or any
timing.

## The parts

Fifteen parts (`kit/scripts/parts.py`), in the order the game uses them:
the engine, then for each level its title card and the level. The
scripts that reach them are in the project's shared folder
(`last-ninja-2/tools/levels.py`, `engine_entry.py`, `ascan.py`).

| Part | Files | Snapshot | How it was reached |
|---|---|---|---|
| `engine` | `(C)1988 SYSTEM 3` | `work/entry.vsf` | power-on, stopped on `$16B8` |
| `<level>-title` | `<n>A` | `work/entry.vsf` | the A file in, the loader returned to `$1701`, about to call `$4E00` |
| `<level>-title` | | `work/title.vsf` | stopped on `$1714`, then 150 frames: the card on show, the tune playing |
| `<level>` | `<n>B` | `work/entry.vsf` | Space pressed, the B file in, the loader returned to `$170C` |
| `<level>` | | `work/game.vsf` | 300 frames on, port 2 fire for 60 frames, then 150 frames: in play |

From one level in play to the next, the game's own way: the level ends
when `$02AF` is `$FF`, and the game asks
ARE YOU SURE YOU ARE PREPARED FOR THE NEXT LEVEL / PRESS Y OR N. The
route writes `$FF` to `$02AF` in the level before's `game.vsf`, attaches
that level's side again (a snapshot is saved without its disk), lets the
machine run two seconds and holds Y. Before The Basement the engine asks
INSERT SIDE B / THEN PRESS FIRE: attach `work/side2.g64` and press port 2
fire. The engine's level digit `$EC` (ASCII `1` to `7`) has been
incremented at `$16AD` by then, and the loader builds the file names from
it.

A level started straight from power-on with only `$EC` changed loads its
files and shows its title card, but stops before play: the level's
start-up waits on state the level before leaves. Every level snapshot
here comes from the route above.

| Level | Part ids | A writes | B writes |
|---|---|---|---|
| Central Park | `central-park-title`, `central-park` | `$4000-$60FF` | `$3FF3-$FFF9` |
| The Street | `street-title`, `street` | `$4000-$5E88` | `$3FF3-$FB02` |
| The Sewers | `sewers-title`, `sewers` | `$4000-$5F1E` | `$3FF3-$F2FA` |
| The Basement | `basement-title`, `basement` | `$4000-$5C5E` | `$3FF3-$FAA2` |
| The Office | `office-title`, `office` | `$4000-$5B42` | `$3FF3-$F96B` |
| The Mansion | `mansion-title`, `mansion` | `$4000-$5C82` | `$3FF3-$FC8C` |
| The Final Battle | `final-battle-title`, `final-battle` | `$4000-$613C` | `$3FF3-$F663` |

Each file's first five bytes are the loader's header: the end address
plus one at offsets 1-2 (the table's last column is that, less one). The
A ranges were measured for Central Park by filling RAM with `$55` and
then `$AA` before the load and keeping what changed (`ascan.py`): exactly
`$4000-$60FF`, the header's end. The B load writes RAM beneath the I/O
area too: the loader runs with `$01` at `$00`.

## Steady state

In play `$01` is `$35`: RAM everywhere, with the I/O at `$D000-$DFFF`
and no ROM. The hardware IRQ vector `$FFFE` points at `$1E80` and the
KERNAL's vector `$0314` at `$1E71`, used while the loader runs with the
KERNAL banked in. The video chip sees bank 0: screen `$0400`,
multicolour bitmap `$2000`. The engine (`$0800-$3FF2`: the loader, the
interrupt, the text printer, the panel) stays in memory through every
level; each level file replaces everything from `$3FF3` up, beneath the
I/O area included. The level's start is the `JMP` at `$3FF3`. The engine's `JMP $0D00` at
`$17B2` goes, the first time, to `$0D00`, which rewrites that jump to
`JMP $3FF3` and runs the start-up through `$1400`; every later level is
entered straight through `$3FF3`.

## The loader, in a paragraph

The engine's loader (`$1000`) opens a three-character file name
(`$11E3`-`$11E5`, the level digit, `A` or `B`, and `*`, so `1A*` for the
first title card) through the KERNAL,
reads the five-byte header with the KERNAL's serial byte input
(`$EE13`), and unpacks the rest as it reads, writing backwards from the
end address: literal runs straight from the disk and matches copied from
bytes already written, with bit widths read from the stream. It banks
everything to RAM (`$01` = `$00`) while it writes.
