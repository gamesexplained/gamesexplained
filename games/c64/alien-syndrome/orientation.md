# Alien Syndrome — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`alien_syndrome[sega_1987](pal)(!).zip` from the contributor's collection,
holding one G64 image of the PAL disk (`work/as.g64`, SHA-256
`4d00d04b34238f81afcc3aa7c4aafc555c814bc632f95b41713d3b06f7420536`). The
title page says © SEGA; the publisher is ACE. The image has 40 tracks.
The directory lists two files, `*` and a file whose name is the byte
`$02`; the game's own 54 files are directory entries with file type 0
(the DOS treats them as deleted, so a normal listing hides them), named by
one byte each: `A` to `Z`, then `$61` to `$76`, stored as `$C1` to `$D6`.
Nothing on the disk marks it as altered from the original; no trainer or
intro.

## From power-on to play

1. Attach the image and start it with `LOAD"*",8,1` (VICE autostart does
   this), as the C64 `steps` skill says.
2. `*` loads at `$02DD` over the BASIC vectors and starts itself; it loads
   `$02`, the boot program, at `$3900`. The boot copies its drive half
   (`$3E00-$3FBD`) into the 1541, starts it, and from then on loads files
   by name with the fast loader at `$3A00`: A (unpacked to `$0140` and run),
   B (`$3800`), C (the music, `$8000`), D (`$C3CB`, whole), E (the high
   scores, `$FF00`, whole), F (the loading picture's program), and F loads
   G, the title, and unpacks it to `$0140`.
3. The title's pages cycle by themselves: the logo page, the mission text,
   the ranking. Fire on port 2 starts a one-player game, fire on port 1 a
   two-player one; the character select page follows, fire picks Ricky or
   Mary, the round screen shows, and the round's files load.
4. Snapshots: `parts/title/work/entry.vsf` at the title's first
   instruction after G's unpack (`$0140`), `parts/title/work/select.vsf` on
   the round screen. Each round and boss has `work/entry.vsf` (after its
   last file is unpacked) and `work/play.vsf` (in play), in
   `parts/<part>/work/`.

## The parts

Fifteen loads, in the order they are played. Each round's dispatcher
(a one-sector file loaded at `$3908`) loads the round's three files and,
when every player has left by the exit, the boss's two.

| Part | Files | Where they go |
|---|---|---|
| title | G (with B, C, D, E left from the boot) | `$0140`, `$3800`, `$8000`, `$C3CB`, `$FF00` |
| round-1 | H, then I, J, K | `$3908`; `$0140`, `$4000`, `$E400` |
| boss-1 | L, M | `$0140`, `$4000` |
| round-2, boss-2 | N; O, P, Q; R, S | as round 1 |
| round-3, boss-3 | T; U, V, W; X, Y | |
| round-4, boss-4 | Z; `$61`-`$63`; `$64`, `$65` | |
| round-5, boss-5 | `$66`; `$67`-`$69`; `$6A`, `$6B` | |
| round-6, boss-6 | `$6C`; `$6D`-`$6F`; `$70`, `$71` | |
| round-7, ending | `$72`; `$73`-`$75`; `$76` | |

Route to round n's snapshot from `parts/title/work/entry.vsf`: let the
title load, then patch the operand at `$0F81` (the dispatcher's name the
title loads) to round n's dispatcher, set `round_number` (`$FF60`) to
n−1 and `player1_lives` (`$FF5E`) to 3, and press fire twice. A boss is
reached from its round's play snapshot by setting `comrades_left` (`$6C`)
to 0 and walking into the exit; the ending, by beating boss 6 (or by
loading file `$76` from round 7's dispatcher with `load_boss_vector`).

## Steady state

The title runs with `$01 = $35` (all RAM but I/O), VIC bank 1
(`$4000-$7FFF`); its logo page has the VIC at `$41` (screen `$5000`,
characters `$4000`). A round splits the screen: a raster interrupt at the
top, then CIA 2's NMIs switch to VIC bank 1 for the play area and back to
bank 0 for the status bar at `$3C00`. The music player at `$8000-$9BFF`
stays in memory through every part, and so do the loader (`$3A00-$3DFF`),
the dispatcher at `$3908`, and the hand-over bytes at `$FF00-$FF6A` that
carry scores, lives, weapons, the clock and the loop count from one load
to the next. Every round and boss is a new load; nothing is kept from a
round but those bytes.

## The loader, in a paragraph

A two-bit fast loader: the C64 sends the drive the file's one-byte name,
the drive finds it in the directory sectors 18/1, 18/4, 18/7, 18/10,
18/13, 18/16 and 18/2, and sends the file's 254-byte blocks over the
serial clock and data lines. Most files are packed; `unpack` at `$3C78`
expands each, reading the eight bytes after its JSR for the addresses.
Not annotated further than its routine comments, by policy.
