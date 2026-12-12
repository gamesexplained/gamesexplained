# Sabre Wulf — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

The original 1984 Speedlock 1 tape (TOSEC). The game's block is `$6000`-`$EC5F`, 35,936 bytes,
stored complemented. It runs on a 48K Spectrum in interrupt mode 1 with the ROM.

## Memory layout

| Thing | Where |
|---|---|
| Entry, then start-up | `$6000`, `$995A` |
| Copyright notice | `$6007`, again at `$EC30` |
| Room data: entry x by kind, the 16 x 16 map of kinds, scenery lists | `$6036`, `$6066`, `$6166`-`$70BB` |
| 41 jungle graphics | `$70BC`-`$9691` |
| Variables, the 25 object slots and the other player's copies | `$9692`-`$9959` |
| Code | `$995A`-`$BF83`, with tables between routines |
| Object handlers, one per type | `$9B3E` (196 words) |
| Hall of fame, menu and message texts | `$B304`-`$B7CC` |
| Tunes and the note table | `$BC67`-`$BD50`, `$BDD2` |
| Sprite table, 196 entries for 153 sprites | `$BF84` |
| Sprites, amulet and cave pictures, spot tables | `$C10C`-`$EC2F` |
| Objects lying in each room, both players | `$DDEC`, `$DFEC` |
| Sprite shift tables, built at start-up | `$F000`-`$FFFF` (`$B902`) |
| Entry point for every handler: `JP (HL)` left by the loader | `$5CB0` |

## Timing

- No HALT and no frame lock: the main loop (`$99AA`) visits the 24 slots after Sabre Man's in
  turn, as fast as the processor goes, and the end of each pass runs `$9A1D`. Before every slot it
  compares FRAMES with `$9696`; when the ROM's interrupt has moved it on, Sabre Man's slot runs
  first, with the interrupts off. So Sabre Man moves at most once a frame and everything else once
  a pass, and the creatures slow down when the room is busy.
- The orchid's effect, `$96B0`, is counted down on even frames only (`$AE7A`): 192 counts, about
  7.7 seconds; the sickness 96.

## Controls

- `$B0A3`: keyboard Q, W, E, R, T (left, right, up, down, fight; *live*: E moves Sabre Man up the
  screen, the inlay says down), Kempston on port $1F, cursor 5, 8, 7, 6 and 0, Interface II 6,
  7, 9, 8 and 0. Before each keyboard read the game writes the half-row's byte to port $FD.
- Pause: CAPS SHIFT or SPACE (`$AC28` reads both half-rows at once; SPACE *live*), with none of
  the other keys of those rows; the border alternates magenta and blue every 32 frames until the
  key is pressed and let go again.
- The magenta orchid swaps left with right and up with down (`$AF11`).
- Menu keys 1-6 and 0 (`$B3D5`); the initials take left, right and fire (`$B6D7`).

## Graphics

- Rooms are drawn from lists of jungle graphics (`$BBF7`): each graphic is a height, a width in
  bytes, its pixels inverted, then a block of colours; the amulet quarters carry a second, grey
  block used for a piece not found (`$96B2`).
- Sprites are drawn with exclusive-or through pre-shifted tables (`$B902`, `$B9A9`), the old image
  and the new a line each in turn from the bottom up. A sprite's colour goes only into cells with
  a black background (`$BB24`).
- All text uses the ROM's character set through CHARS (`$B589`).

## Mechanics

- Map: 256 rooms, 16 x 16, each one of 48 kinds (`$6066`); 45 kinds are used. Moving off an edge
  enters the next room (`$AFE8`); the map's border of mountains keeps the left-right wrap within a
  row from ever being reached.
- Objects in the rooms: at each new game, 512 bytes of the ROM from an address set by the pass
  counter and FRAMES decide which of the 512 places hold an object (bit 7 clear), and the random
  byte picks its kind (`$A2BD`).
- The amulet's pieces start in one of eight sets of four rooms (`$A255`, `$A29D`); 7,500 points
  each (`$A1AB`).
- Points: object 150 (`$A323`), creature 165-195 (`$A4B3`).
- Creatures: at most three at once in a room (`$96BE`), started as sparkles at a free spot
  (`$9A3C`); the kinds that can start grow with the pieces held (`$A3E0`).
- The immortals (rhinos, natives, wolf, hippo) move towards Sabre Man across the map when out of
  sight (`$A630`).
- The fire (`$9D91`) chases Sabre Man: at `$9E4E` the step for "he is above" goes into the x speed
  instead of the y speed.
- Orchid colours by chance from 16 (`$A6FD`): red slow, magenta reversed, cyan fast, yellow sick,
  white cure. While coloured Sabre Man cannot be hurt by the creatures (`$AB36`).
- Exit: room $88 with y below $80 (`$A18C`), past the guardian, which steps aside only with all
  four pieces (`$9F16`), *live*.
- Game over: the share of the game seen is (rooms visited + pieces) / 260 (`$9CC6`).

## Data tables

See the listing: every table named above has its format in its comment.

## Sound

The beeper only. Tunes (`$BD6E`) are bytes: six bits pick one of 61 notes (`$BDD2`), two bits a
length of one to four units; the interrupts are off while a tune plays. Effects (`$BEC6`-`$BF74`)
are runs of square waves; the creature's death reads its wave lengths from the ROM (`$BEEE`).
Four tunes: title (192 notes), start, amulet piece, game over.

## The listing's error rate

A sample of 65 comments (seed 1212, from the 555 in the listing; 5 drawn from the 81 sprite
comments one script wrote and 60 from the rest), checked by a checker on claude-opus-5-5 that
wrote none of them: 16 wrong in a detail, 24.6 % (95 % interval 15.8 % to 36.3 %), weighted by the
strata 22.8 %. All were in the written stratum. The wrong details: graphics said to be drawn in
kinds of room no room uses, and their layout leaving out the colour block's two size bytes (six
graphic comments, and the same wording in all 41, corrected); a hunter's y speed when it is level
with Sabre Man (it takes his y, which the comment had missed); the wolf's rearing times; a click
counted in passes that is counted in frames; the old sprite's record, a colouring that takes one
row more, a tone's callers, the arrival table's users, an unused variant's test and where the
shift tables are written. All 16 are corrected, with the other comments that said the same
(the wolf's two other handlers). The sample is over the kit's mark of 2 in 60: an audit of the
whole listing is recommended.

## Live tests

- Hand-over at `$6000` from the TZX after 55 seconds of real-speed loading; the game's block is
  byte for byte the same from the TZX and a TAP made from it.
- Every room drawn by the game's own room change (`$B148`) with Sabre Man walking and fighting:
  all 256 rooms, four ZEsarUX sessions, 12 December 2026.
- Amulet pieces collected, the amulet screen, the guardian with and without the pieces, the cave,
  the end screen, a high score with initials, the hall of fame, a two-player game, all four
  control options and pause: 6,884 of the 7,511 bytes of code ran (`codemap.json`).
