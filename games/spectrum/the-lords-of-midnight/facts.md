# The Lords of Midnight — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

The TOSEC tape "Lords of Midnight, The (1984)(Beyond)(Side A).tzx"
(SHA-256 `320d1a9d3469f688dab97fc5eb1fd0f4fa795ecd71f915245a51921e28d8972e`).
Side A holds a BASIC program, a 7,000-byte code block loaded at $4000
(the loading picture and, in the printer buffer, a loader at $5B04), and
a 41,807-byte headerless block that the loader reads to $5CB0-$FFFF
with the ROM's LD-BYTES before jumping to `start` ($6075). Side B holds
a demo of Psytron, another Beyond game, which this game never loads
(`media.json`).

## Memory layout

| Thing | Where |
|---|---|
| Printer buffer: the words being built, the battle lists, the printer line | $5B00-$5BFF (`gather`, `copy_screen`, `init_text`) |
| The dictionary of 251 words, five bits to a letter | $5CB0-$6074 (`dictionary`) |
| Code: the commands and the night | $6075-$676D |
| Day count, current lord | $676E, $6770 |
| Garrisons of the 102 strongholds, 2 bytes each | $6774-$683F (`garrisons`) |
| Points: 102 strongholds and 10 way points, 4 bytes each | $6840-$69FF (`points`) |
| Doomdark's 128 armies, 4 bytes each | $6A00-$6BFF (`armies`) |
| The 32 lords, 32 bytes each | $6C00-$6FFF (`lords`) |
| Terrain map, 64 × 61 bytes | $7000-$7F3F (`terrain_map`) |
| Domains map, 64 × 61 bytes | $7F40-$8E7F (`domains_map`) |
| The end of the war | $8E80-$8FF8 (`end_check`, `war_state`) |
| Landscape images, 120 of them | $9000-$D0E9 (`terrain_images` points at them) |
| Figures: table, character lists, colours, font | $D0EA-$D91A (`figures`) |
| Text font: CHARS ($5C36) holds $D91B, 256 bytes below the space at $DA1B | $D91B-$DD1A (`game_font`); unprinted glyphs hold variables ($DBF3-$DC21, $DCF3-$DD1A) |
| Shields | $DD1B-$DFA7 (`shield_font`, `shields`) |
| Code: battles, armies, think page, text, drawing | $DFA8-$FFD0 |
| The working copy of a lord | $FF60-$FF7F (`working_lord`) |
| Leftover bytes of the ROM's font | $FFD1-$FFFF (`leftover_font`) |

The interrupt is the ROM's (IM 1, I = $3F): the game reads its keyboard
result from LAST-K ($5C08) and its frame counter FRAMES ($5C78).

## Timing

The game waits for a key between commands and does all its work in
answer to one; nothing moves in real time. At night every lord and
every one of Doomdark's 128 armies moves in one pass (`night_moves`).
*Live*: a night took between about 800 and 1,800 frames (16 to 36
seconds) in four games of 25 days each.

## Controls

`main_loop` reads LAST-K through `get_key` (capitals made lower case):
Q move, E look, R think, T choose, U night, S save, D load, Z copy the
screen to the ZX Printer, M select, C V B N select Luxor, Morkin,
Corleth and Rorthron. In the view the digits 1 to 8 turn the lord
(`turn_key`); on the choose page the keys the page offers pick an
option (`choose_key`); in select mode the keys of `select_keys` pick
any lord of the player's side. "Do you want dawn?" waits for G.
The keyboard overlay names A as NEW GAME: no routine reads A.

## Graphics

- The landscape is 31 squares from `view_positions`, farthest first,
  each drawn twice, left and right of the line of sight, by
  `draw_landscape`; nearer images are drawn over farther ones.
- An image (`draw_image`) is a list of lines from its foot up; each
  line is one or more runs; a run starts with a flag (bit 7: another
  run follows on the line), a pen (bit 6) and a count of points, then
  its two ends, then its points (a pixel, or a span with $80 + first
  pixel). 15 terrains × 8 sizes; plains (15) are never drawn.
- Figures (`figures`, 17 of them) are character blocks with colours
  per cell. Shields (`shields`) are 3 × 3 characters with up to three
  devices: crescent moon, star, drop, eye, beast and eagle
  (`shield_blocks`).
- The view (`draw_sky`, `fill_sky_ground`): a green border, rows 0-7
  solid blue under the text, rows 8-13 the sky in solid ink, rows
  14-23 the ground, bright white by day and black once the lord has no
  time left. `paint_day` and `paint_night` colour the lower two thirds
  of the screen ($79 by day, $41 at night).

## Mechanics

- **Time.** A lord's day is 16 half hours (`dawn_lord`), and the
  game counts in half hours. A move (`move_ahead`) costs 2 (an hour)
  for a square and 3 for a diagonal, doubled on foot; downs add 1,
  mountains 4, a forest 3 unless the lord is Fey; Farflame (lord 31)
  always pays 1. Energy pays the same.
- **Rest.** At dawn a lord rests (`rest`) with B the hours he did not
  use: energy + 9 + B, riders + 6 + B, warriors + 4 + B, each at most
  127.
- **Courage** (`courage`): the lord's courage less the ice-fear divided
  by 7, then divided by 8, from 0 to 7; at 0 he cannot go to battle.
- **Ice-fear** (`ice_fear`): Morkin's distance from the Ice Crown (127
  when he is dead) + Luxor's distance from the place (127 when dead) +
  48 + Doomdark's power; at Morkin's own square 511 less four times
  his distance from the Crown. Doomdark's power (`doomdark_power`) is 5
  per citadel and 2 per other stronghold he holds.
- **Seek** (`choose_seek`): wild horses mount the lord; shelter rests
  him with B = 16; the Waters of Life set energy to 120 and the
  Shadows of Death to 0; the Hand of Dark ends his day and the Cup of
  Dreams gives him 16 half-hours; each is then cleared from the map.
  Only Morkin can take the Ice Crown or the Moon Ring.
- **Battles** (`battle`) are fought at night where enemies stand
  together: the lords strike first, then each side strikes twice
  (`strike`): a unit strikes once per man, hits below its hit chance,
  and a hit kills unless the target's defence roll saves it.
- **Doomdark's armies** (`move_armies`) each spend six points a night;
  their orders (`armies`, bits 6-7) are march on a stronghold, wander,
  hunt a lord or patrol the roads between points.
- **The end** (`end_check`, at the start of every night): Luxor and
  Morkin both dead, or Morkin dead and Xajorkith fallen, is Doomdark's
  victory; Ushgarak taken, or the Ice Crown destroyed (Morkin carrying it
  at Lake Mirrow, x 9 y 18, or where Fawkrin, Lorgrim or Farflame
  stands), is the Free's.
- **Random numbers** (`random`): the refresh register plus a byte of
  memory whose address moves on by FRAMES at every call, through all
  64 KB including the ROM.

## Data tables

- **Text.** The game's words are numbers into the dictionary: word 0
  "the", 1-63 the domains, 64 "of", 65-80 the terrains, then the rest.
  A word is a length code (letters + 1) and its letters, codes 1-26
  for a-z, packed five bits to a code with no gaps (`find_word`,
  `read_code`). Messages are lists of word numbers in the code after a
  CALL $F689 (`say_inline`), ended by $FF; $FE puts the next byte as a
  character, $FD joins the next word on without a space, $FC
  capitalises and $FB starts a line. The text window is set by a CALL
  $FFB8 (`set_window`) followed by six bytes.
- The routines that take arguments from the bytes after a call are
  `say_inline` ($F689, up to $FF) and `set_window` ($FFB8, six bytes).

## Sound

None. The only OUTs to port $FE set the border (`clear_screen`,
`draw_sky`, `end_screen`).

## The listing's error rate

Sample, seed 1984: 70 of the listing's 661 comments (60 written, 5 from
each of the two templates: the landscape images and the inline
messages), checked by a checker on claude-opus-5-5 that wrote none of
them. 9 were wrong in a detail, all in the written comments: the move
costs given in hours where the game counts half hours; "nothing reads"
on spare bytes that `random`'s wandering pointer can read; the night's
marks said to be the player's lords and strongholds where they are every
living, unhidden lord and every stronghold Doomdark does not hold;
`look` said to follow every command; the second figures font record
said to run to character 194; the think pages' order and the dead
lord's battle report; two capitals in `say_place`'s examples; and two
continuations credited to `say_domain` that belong to `say_place`. All
9 were corrected, with every other comment that said the same. 12.9 %
wrong, 95 % interval 6.9 % to 22.7 % (Wilson); the checker may have
missed some. An audit of every comment is recommended.

## Live tests

- *Live*, 12 December 2026, ZEsarUX 13.0 as a 48K Spectrum: four
  games of random keys from the hand-over, 25 nights each; one ended
  with "Luxor is dead and Morkin is dead. Victory to Doomdark!", after
  which only D (load) was taken. The executed addresses of all four
  feed `codemap.json`.
