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
- The land is drawn in white ink on white paper; `paint_day` ($FBAC)
  and `paint_night` ($FBBF) then set the attributes, so the whole view
  appears at once.
- The landscape images take $9000-$D0E9, 16,618 bytes, 39.7 % of the
  41,807-byte game.
- **The loading picture** (tape block 5, 6,912 bytes) copies three of
  the game's figures cell for cell: Doomdark's riders (figure 2, 26 of
  26 cells, at column 5 row 16), the dragon (figure 6, 22 of 22, at
  19,18) and the Utarg on foot (figure 14, 15 of 15, at 15,18); and
  Luxor's shield (18 of 18 cells) and Morkin's (16 of 18). The tall
  cloaked figure matches no figure in the game.

## Mechanics

- **Time.** A lord's day is 16 half hours (`dawn_lord`), and the
  game counts in half hours. A move (`move_ahead`) costs 2 (an hour)
  for a square and 3 for a diagonal, doubled on foot; downs add 1,
  mountains 4, a forest 3 unless the lord is Fey; Farflame (lord 31)
  always pays 1. Energy pays the same. A lord can step with any time
  left (`move` stops him only at 0), and time and energy stop at 0
  (`move_ahead`).
- **Choose** (`choose_options`): 1 Seek unless hidden; 2 Hide for a lord
  with no men who is not Morkin; with no enemy on his square, 3 Fight
  the creature there, 4 Recruit a lord there (`find_recruit`), and at a
  citadel or keep of his kind with 25 or more fives in its garrison, 5
  Recruit 20 fives (while he has fewer than 235) and 6 Stand 20 fives
  on guard (when he has 20 or more); 7 To battle! when the square ahead
  holds the enemy, fewer than 29 of his side's units stand there, and
  his courage is above 0. A lord on a creature's square gets the choose
  page for Q (`move`). At the start the map holds wolves 222, dragons
  151, ice trolls 113, skulkrin 200, wild horses 109, shelter 221,
  guidance 37, the Shadows of Death 9, the Waters of Life 78, the Hand
  of Dark 22, the Cup of Dreams 32, Wolfslayer 48, Dragonslayer 38, the
  Ice Crown 1 (Luxor carries the Moon Ring).
- **Leaving a battle** (`move`): with an enemy on his square a lord can
  move only with all 16 half hours left, at dawn.
- **Life** (lord +$13): 100 to 220 at the start, written only to 0 at
  death (`fight_alone`).
- **A failed load** (`load_game_now`): "Loading failed! Press OLD GAME
  to try again." and only D is taken after it.
- **Hunters' arrival** (*live*, the Play tab's machine, six wars with
  no lord moving): the first of Doomdark's armies reached the Tower of
  the Moon between day 9 and day 12; Morkin's three hunters start about
  30 squares away and close two or three squares a night.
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
- **The Moon Ring and the fear** (`ice_fear`): the routine loads
  Luxor by his number (0) for the second distance, whoever carries the
  Ring, so once Luxor is dead the term is 127 even with the Ring on
  Morkin. *Live*: Luxor killed in the first night at x 8 y 40, Morkin
  taking the Ring there on day 3 (113 keys from the hand-over); on day 3
  Corleth at the Tower of the Moon finds the fear 306 (53 + 127 + 48 +
  78), "quite cold", and is "very bold". With Morkin's distance (5) in
  place of Luxor's, as the manual describes, the sum is 184, "mild",
  and "utterly bold". The Ring on Morkin does bring the lords Luxor led
  back under command at the next night (`end_check`,
  `change_allegiance`).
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
- **Hunters** (`hunt_lord`): an army with orders $80 steps towards its
  lord's square each night; when he is dead it hunts Luxor, and when
  Luxor is dead too, Morkin. At the hand-over the armies' targets are:
  10 hunt Luxor, 3 hunt Morkin, and 21 hunt one other lord each (34
  hunters). The three after Morkin start at Ushgarak (x 29, y 8).
  *Live*, on day 3 of the Moon Ring play: 0 hunt Luxor, 13 Morkin.
- **Hide** (`choose_options`): offered to a lord with no riders and no
  warriors unless he is lord 1, Morkin. *Live*: on the first morning at
  the Tower of the Moon, Luxor's choose page offers Seek and Hide,
  Morkin's only Seek.
- **No NEW GAME** (`start`, `main_loop`): the game goes from the loader
  to Luxor's view; `main_loop` has no entry for A (NEW GAME on the
  overlay), and after the war ends only D is taken ($8FCB). The manual
  says the game asks NEW GAME or OLD GAME when loading ends.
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
- **The save** (`save_game`): 6,290 bytes from $676E to $7FFF, where a
  terrain map of 64 rows would end; with 61 rows the last 192 bytes are
  the first three rows of the domains map. `read_map` ($F3E4) reads a
  square outside rows 1-61 as frozen wastes, and `move` ($62C0) never
  steps onto them: at most 3,869 squares to stand on.
- **Printing** (`copy_screen`, $F64D): Z prints the screen ($61DF);
  every night's message and battles are printed with no key ($66F7), and
  so is the screen that ends the war ($8FC8).
- **Unused words.** Eight words are never printed: 131 "others", 145
  "successful", 161 "midnight", 163 "land", 165 "first", 166
  "between", 178 "many", 208 "all". No message or word table holds their
  numbers, and the words the code works out (places by domain and
  terrain, directions, numbers, the levels from $D1) fall elsewhere.
  *Live*: `find_word` hooked over three games of random keys (150,000
  frames each, up to day 26), four games played to each end of the war
  (Luxor and Morkin dead, Xajorkith fallen, Ushgarak taken, the Ice
  Crown destroyed) and the Moon Ring play: 192 different words asked
  for, none of the eight.
- **Place names** (`say_place`): bit 6 of a square in the domains map
  ($7F00 + y × 64 + x) gives "a <terrain> in the Domain of <domain>"
  (340 squares); a henge is "<domain>henge", a lake "Lake <domain>",
  and every other square "the <terrain> of <domain>", with "the" before
  domains 7, 32 and 57 (the Lost, the Moon, Targ). Bit 7 is the
  night's mark. The 3,904 squares of rows 1-61: plains 1,509, mountains
  881, forest 589, downs 367, lith 93, village 92, keep 86, ruin 73,
  lake 69, frozen wastes 35, cavern 33, snowhall 25, tower 20,
  citadel 16, henge 16.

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

## The port

- `play.html` runs the port: 211 JavaScript functions, one for each
  routine of the listing the game runs (`port/src`), on the game's own
  memory at its own addresses, with the game's data and none of its
  code. Differences from the machine are listed on the page
  (`port/page/differences.html`): the random byte the refresh register
  gives is drawn at random, and the cassette is the page's own.
- Each routine alone (`port/test/check.js`): 44 routines, 60 cases each
  (3 for `move_armies`) from three moments of play, the game's code on
  the kit's Z80 beside the port, memory $4000-$FFFF and the returned
  registers compared: all match.
- The whole program, three long runs (`port/test/lockstep.js`, 12
  December 2026): from the hand-over, a player pressing random keys,
  memory compared at 500 views in each; identical in all three, the
  longest 155,880 frames to day 49 (the others to days 41 and 25).
- The whole program (`test_play.js`, 12 December 2026): from the
  hand-over, 160 views beside the game with a player pressing keys,
  every byte of memory the same at each (59,418 frames, 24 nights, the
  war ended and the saved game loaded); from edited hand-overs, Luxor
  and Morkin dead (30 views) and the Ice Crown carried to Lake Mirrow
  (30 views), both identical. The page's machine on the page's memory
  matched the game at all 160 views.
- Pace (`port/cost.json`, fitted by `port/scripts/fit-cost.js`): the
  page took 1,193.8 s of the Spectrum's time where the game took
  1,166.7 s (2.32 %); half the views within 4.6 %. The cassette takes no
  time on the page; the cost rows were measured with the tape trapped.
- A save on the page's cassette is 6,290 bytes and loads back. A load
  with nothing on the cassette fails; after it the game takes only D
  (`load_game_now`), on the page as on the machine: 5, Q, C, U and J
  then change nothing.

