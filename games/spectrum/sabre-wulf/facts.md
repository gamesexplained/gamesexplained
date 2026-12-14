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
- *Live*, measured on the kit's machine (`kit/spectrum/machine.js`, a 48K with its contention)
  over 3,000 passes of a session that walks the map (port/test/lockstep.js, explore, seed 2),
  passes that changed room left out: a pass takes a median of 2.01 frames with no creature in Sabre
  Man's room (696 passes), 2.21 with one (26), 3.26 with two (66), 3.71 with three (834) and 5.52
  with three and the fire (50). A creature therefore moves about 25 times a second in an empty room
  and 9 times with the fire burning. Sabre Man's turn ran 0.994 times a frame over 1,500 passes of
  the same session: the frames it misses are those that begin while the interrupts are off.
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
  bytes, its pixels inverted, then a block of colours; each amulet quarter carries two blocks:
  red for a piece not found, and its own colours, used when `$96B2` is set, for a piece found
  (`$A207`; drawn on the Graphics tab and matching `reference/amulet-first-piece.png`).
- Sprites are drawn with exclusive-or through pre-shifted tables (`$B902`, `$B9A9`), the old image
  and the new a line each in turn from the bottom up. A sprite's colour goes only into cells with
  a black background (`$BB24`).
- A thing's picture is the table at `$BF84` indexed by its type. The low bits of the type pick
  the frame and the facing: bit 0 the frame and bit 1 set when moving right for the small
  creatures (`$A4C3`), the rhinos and the hippo (`$ADA2`); bit 2 the facing for the natives and
  the wolf, with bit 3 set while the wolf rears (`$A8F5`); bits 2-3 Sabre Man's way when walking,
  bit 3 his facing when fighting (`$AE4B`); bit 2 set while the hippo sleeps (`$9E72`, `$9EB3`).
- A small creature takes one of four colours as it appears, bright red, magenta, cyan or yellow:
  `$9AB8` by the pass counter's low two bits (`$9A3C`).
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
- The immortals start in fixed rooms each game (`$AC6B` copies `$AC77`): rhinos in $98 (two),
  $07 and $F3, natives in $A7, $44 and $E2, the wolf in $F6, the hippo in $83 and the guardian in
  the cave's room, $88. Rhinos, the wolf and the charging hippo walk from room to room in or out
  of sight (`$AFE8`). A native or a sleeping hippo two or more rows of rooms from Sabre Man jumps
  to the row above or below his, in his block of four columns, keeping its own place in the block
  (`$A630`).
- The fire (`$9D91`) chases Sabre Man: at `$9E4E` the step for "he is above" goes into the x speed
  instead of the y speed.
- Orchid colours by chance from 16 (`$A6FD`): red slow, magenta reversed, cyan fast, yellow sick,
  white cure. While coloured Sabre Man cannot be hurt by the creatures (`$AB36`).
- Exit: room $88 with y below $80 (`$A18C`), past the guardian, which steps aside only with all
  four pieces (`$9F16`), *live*.
- Game over: the share of the game seen is (rooms visited + pieces) / 260 (`$9CC6`).

## On a Spectrum 128

- Every keyboard read writes its half-row byte to port $FD before reading port $FE (`$AC28`,
  `$B0A3`, `$B287`, `$B3F2`, `$BD51`). The 128 takes a write with A15 and A1 low as its paging
  port $7FFD (`kit/skills/spectrum/zx-spectrum-reference`), so only the reads with bit 7 of the
  byte clear reach it: $00 in the title tune's key check (`$BD53`) and the hall of fame's
  (`$B287`), and $7E in the pause check (`$AC2B`, every pass of play). $00 pages in the 128's
  editor ROM; $7E puts bank 6 at $C000, shows the second screen (bank 7) and locks the paging.
- *Live* on the kit's machine as a 128 (SkoolKit's 128 ROMs), from the hand-over with the paging
  free: the menu text printed while the title tune plays comes out as garbage (the editor ROM has
  no character set at $3D00), and from the first pause check of play the 128 shows its second
  screen, black. With the paging locked at $30 (48K mode) the menu, play and the game over are
  the same as on a 48K.
- *Live*: the tape does not reach the game on a 128 in its own mode. SkoolKit 10.2's simulated
  128 (`tap2sna.py -c machine=128`) loads the BASIC program, runs the Speedlock code and ends
  back at the 128's menu; a two-byte test tape loads and starts in the same simulation, with
  $7FFD at $10. ZEsarUX 13.0 as a 128, loading the TZX at real speed, did not reach `$6000` in
  400 seconds. In 48K mode (48 BASIC, or `USR 0`) the paging is locked and the writes do nothing.

## Data tables

See the listing: every table named above has its format in its comment.

## Sound

The beeper only. Tunes (`$BD6E`) are bytes: six bits pick one of 61 notes (`$BDD2`), two bits a
length of one to four units; the interrupts are off while a tune plays. Effects (`$BEC6`-`$BF74`)
are runs of square waves; the creature's death reads its wave lengths from the ROM (`$BEEE`): with the 48K ROM, one death lasts 0.37 to 1.78 frames (7 to 36 ms), 0.87 on average over the 8,192 places it can read from (the port's `$BEEE` on SkoolKit's 48.rom). Sabre Man's tumble (`$BF2F`) lasts 43 ms, the longest effect.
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
- *Live*, ordinary play: six games on the kit machine running the game's own code, from the menu
  with a seeded random player and new games after each game over, no bytes set by hand (the
  lockstep's `boot` scenario, seeds 2 to 7, 10,000 passes each; `work/scripts/bugs-probe.js`).
  - The fire chose to chase 24 times. Twelve of those times Sabre Man was above it and the game
    went through `$9E4E`, so the fire headed right with its old up-and-down speed; in nine of the
    twelve he was also to its left, so it headed away from him.
  - A chaser came level with Sabre Man 143 times and took his y as its y speed (`$A51C`): it
    jumped 3 to 7 pixels down, or 7 to 8 up, at its next move (`$A44B` moves a speed's signed
    sixteenths), and the pull of 8 a pass brings it back over several passes.
- *Live*, the same scenario, seeds 2 to 5 (`work/scripts/secrets-probe.js`):
  - Natives called out in all four games (`$ABC7`), the first in the start room $A8, lined up
    within 16 pixels of y with a piece in the next room along, $A7. That native was the one
    that starts in $44 (slot `$974A`); it reached $A8 by a jump (`$A630`).
  - Eleven times Sabre Man walked into a room whose orchid the game took from another room of the
    same plan (`$A763` after `$A79F`), for example room $99 with the orchid left in room $97, both
    plan 14.
