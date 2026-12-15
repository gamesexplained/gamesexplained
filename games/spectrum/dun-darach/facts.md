# Dun Darach — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- The TOSEC tape `Dun Darach (1985)(Gargoyle Games).tzx` (sha256 in
  `game.json`) holds three files: the BASIC loader `DUNDARACH`, the
  loading picture `DUNS` (6,912 bytes at `$4000`) and the game `DUNP`
  (38,648 bytes at `$6908`). `media.json` answers each.
- The loader is one line: `BORDER 0: PAPER 0: INK 0: CLEAR 26887:
  LOAD ""SCREEN$ : PAPER 3: INK 3: PRINT AT 0,0;: LOAD ""CODE :
  RANDOMIZE USR 26888`. The game starts at `start_game` ($6908), a jump
  to `init` ($7A9E).
- The game is one load and never reads the tape again, except to save and
  restore a game (`save_game`, `restore_game`).

## Memory layout

| Thing | Where |
|---|---|
| Screen | $4000-$5AFF; the loading picture stays there until `options_screen` clears it |
| Scratch in the printer buffer | $5B00-$5BFF: the 56 lines under the player saved by `draw_scene_pose` ($5B00), a door's number drawn ($5BE0), the waypoint being worked on ($5BF6) |
| 32 zero bytes | $5C92, zeroed by `init`; `zero_bytes` copies from them |
| The view's two colour rows | $5E24 |
| The view buffer | $5E68-$6907: 80 lines of 34 bytes (32 shown), drawn by `draw_view_column` and copied to the screen by `blit_play_area`. It ends at the byte before the game |
| Locations, districts, the street-name words | `location_table` ($690B), `district_table` ($696B), `word_groups` ($69D7), `word_list` ($69F6), `long_words` ($7A48) |
| The streets and their scenery | `ew_streets` ($6BAE, 21 segments), `ns_streets` ($6CAC, 28 segments), `scenery_ew_north` to `scenery_ns_west` ($6DFE-$7671), `scenery_macros` ($B2CE) |
| The items | `item_sprites` ($7672), `item_names` ($76AE): 60 items |
| Code | $7907-$B0D5, with tables among it |
| The game's state, saved to tape | $B0D6-$BB81 (`save_block`): money, bank, carried things, the player's place, the room graph and the characters |
| The rooms | `room_graph` ($B5C4): 107 records, room 0 the city's own |
| The characters | `character_records` ($B945): 12 records of 41 bytes |
| Sprites | `sprite_table` ($BB8C, 256 entries of 4 bytes); pictures $BF8E-$FDDD |
| The game's own letters | `game_charset` ($FDDE-$FFFF), used with CHARS at $FC00 |

## Timing

- `main` ($79B7) waits for FRAMES and runs a tick when FRAMES is 5 or
  more past `last_tick` ($B11F), then adds 5 to `last_tick`. A tick is
  `blit_play_area`, `restore_under_player` and `game_tick`, so the game
  runs at 10 ticks a second while a tick takes less than five frames,
  and runs ticks back to back to catch up after one that took longer.
- *Live*: in the port's timing sessions (12 sessions of 3,000 passes),
  the median pass took 235,000 to 252,000 T-states of the 349,440 in
  five frames. A pass that draws the whole view again, on going through
  a door or turning the camera, took up to 2.2 million T-states, about
  30 frames.
- Day and night: `day_flag` ($B0D6) follows bit 13 of FRAMES, set by day
  and clear by night, so day and night each last 8,192 frames, about 2
  minutes 44 seconds. At each nightfall, as the flag clears
  (`game_tick`), the bank adds its interest. The street torches
  (`lamp_actor`) are out by day, drawn with the blank sprite $15, and by
  night their flames flicker between sprites $A2 and $A3 a tick each.
  Seen on the game itself: the same torch with bit 13 of FRAMES poked
  set shows no flame.
- Key 5 freezes the game in `main`: interrupts off until the key is
  released, pressed and released again. Key 6 returns to the options
  screen, key 4 switches the autorun.

## Controls

`read_controls` ($99C4) turns the keyboard into the bits of `controls`
($B129): walk right (X V N Symbol Shift), walk left (Z C B M), turn the
camera one way (A D G J L) or the other (S F H K), offer (the four corner
keys Caps Shift, Space, 1 and 0), pick up (Q E T U O), drop (W R Y I P),
select (2 3 7 8 9 on the top row). ENTER (`enter_key`, $B12A) goes
through a door. Each tick it adds the control bits to `random_stir`
($B11E), which the dice use. With the autorun on (`autorun`, $B120),
the bits come from there instead and the player walks on his own; when
he stops side-on at a street's end, `game_tick` turns the camera so that
he walks on.

## Graphics

- The view is 256 by 80 pixels (screen rows 6 to 15), built off screen at
  $5E68 one byte-wide column at a time. `draw_view_column` finds the
  scenery that covers the column (`draw_scenery_column` walks the
  street's scenery records: gaps, shop fronts, doors, lamps, signs) and
  XORs that sprite's slice into the buffer.
- Walking scrolls the view 4 pixels a step (`scroll_view`) and draws a
  new column every second step.
- The view has one colour for the whole street (`fill_view_attrs`, the
  location's colour byte at +7 of its record, or the room's own).
- Each walking figure is drawn through its mask (`draw_sprite_clipped`):
  the pose's picture and, from `mask_for_pose` ($9EFD), its mask, which
  is stored inverted on the tape and inverted by `init`. The bytes under
  each figure are saved first (`save_list_append`) and put back next tick
  (`restore_saved_backgrounds`).
- `sprite_table` entries: +0 the picture's offset (`init` adds $BF8E),
  +2 the height in character rows, +3 the width in bytes with the mirror
  flag in bit 7. `mirror_sprite` turns a picture round in place and flips
  the flag.
- A door's number is drawn into the door's sprite by `draw_door_number`;
  a street sign's name into the sign by `draw_street_sign`, in a
  half-width font (sprite 213, two letters to a byte). As the tape holds
  them, the sign (sprite 143) reads "great" and two letters, an R and a
  letter that is a D or an O in that font, and the door's plate (sprite
  146) reads 68. The street-name dictionary (`word_list` and the long
  words at $7A48) has no "great", and the door table made for the Map tab
  (112 street doors) has no 68.

## Mechanics

- The city: 21 east-west and 28 north-south street segments, each with a
  scenery list for each side and two word numbers for its name. A name is
  built from `word_list` by `build_sign_text`. A place is (x, y), x growing
  southwards and y eastwards: high gate is at x 700 and claw lane, the city's
  south wall, at x 2220; west wall is at y 540 and east wall at y 2060, as on
  the maps of the time. The view looks into the screen, north, east, south or
  west, at one side of a street that runs across it. Eight short north-south
  segments in the castle, `row a` to `row h`, cross no other street, so
  only doors lead onto them.
- Districts: `show_district` finds the rectangle of `district_table`
  that holds the player and prints its name under the view with a beep.
  Eight districts and one rectangle round the whole city whose name is
  blank.
- House numbers: each scenery record of a street side carries the number
  of its first door and a step of 2 or -2 (`draw_scenery_column`), so a
  side is numbered odd or even like a real street. King Street has doors
  numbered 4 and 2 on one side and 1 on the other.
- Rooms: `room_graph` ($B5C4). Each record's second byte holds its kind
  (high nibble) and the walls with doors (low nibble). The kinds are the
  locations 2-12: shop (29 rooms), buyer (5), house with a shelf (37),
  locked house (2), gaming house (1), shelf room (4), four shelves (4),
  room with a text (9), bank (1), portal (4) and the pearl room (1). Room
  0 and rooms 67-74 lead out to streets. `try_door` checks the door's
  key against what is carried ("locked"), then the location's exit
  check.
- Shops: `enter_room` reads the thing for sale and its price. A price is
  two BCD bytes, or, when its second byte is nought, one digit and a
  count of noughts: $41 is 1 followed by four noughts, 10,000 iridi.
  The licence and platina cost 10,000; the cheapest things cost 100.
- Buyers pay more than the shops charge for the same thing: a relic
  costs 500 and sells for 750, a gold bar 600 and 800, wine, pepper and a
  swatch 150 and 200.
- Buying: pick up the thing (it is carried with bit 7 set, unpaid), then
  offer money; `offer_countdown` takes the price with `bcd_subtract`.
  Leaving unpaid: `exit_shop` keeps the player in ("locked") with the
  licence or platina, and lets him out with anything else, saying "stop
  thief!".
- The yeoman is ryde, character number 2 (`draw_characters` tests +$0E at $A6D1, within 12 units): close
  to the player while in one of the five states listed at $A630, he
  catches a player carrying unpaid goods. `caught_stealing` holds him 15 ticks
  ("halt for the yeoman!"), then takes everything carried and all the
  money carried ("thievery is costly.."). Money in the bank is safe.
- The bank: dropping (`drop`) moves 1,000 iridi a press from the money
  carried to `bank_balance` ($B0D7); picking up takes the whole balance
  out. At each nightfall `game_tick` adds the four BCD bytes from $B0D8 to the
  four from $B0D7: the balance moved one byte along, which is the
  balance divided by 100, so the interest is 1 % a day, rounded down.
  `bcd_add_capped` stops at 99,999,999.
- Houses with a shelf (kind 3): leaving without everything brought in
  costs 50 iridi (`exit_deposit`, "deposit taken 50ir"), or the door
  stays shut ("not enough!").
- Portals: going through the far door costs 200 (`exit_portal`, "fee
  deducted 200ir"). The four portals lead to each other.
- The pearl room: the pearl can be carried out only with the licence
  (`exit_pearl`).
- Locked houses: `letter_wheels` turns each of three wheels to the next
  letter while its shelf is empty; `exit_locked` opens the far door only
  when the wheels show the room's three wanted letters (+6 to +8 of its
  record).
- The gaming house: `gaming_house` gives 80 ticks of "place your bets",
  then rolls two dice. One byte, `random_stir` plus FRAMES, gives each
  die a count: its low or high nibble plus 18. Each die then steps on
  from the face it showed last, one face every four ticks, for that
  count. The board (`dice_board`): a minimum stake of 200; bet a pays
  2 to 1 on 2, 3, 4, 10, 11 or 12; bet b pays evens on 5, 6, 8 or 9; on
  7 the house takes both bets. With fair dice both bets break even on
  average.
- Offers: `offer_selected` holds the thing out for 22 ticks; then
  `offer_to_character` answers. Money offered to any character is all
  given away ("how generous!"). A thing goes to the character's handler
  in the table at $84CA. `offer_exchange` swaps the wanted thing for the
  one given; a pickpocket keeps a thing he did not want ("how
  generous!"); the others refuse ("i dont want ...s"). The rat answers
  "i am only a rat!".
- The exchanges: ryde the map "galicia is far" for the shield of belinus;
  kara, keli and kahn the philtre for the scrips "eve", "did" and "pop";
  dain the lyre for the shield of midir; mhor the book "verit ghoom" for
  the book "look for my rest"; teth the statue for the d-key; pita each
  of the four jewels for its own scrip; loeg the l-key back.
  `offer_skar`: while skar is unseen she takes only the spell "show the
  lady!" ("i am seen!"), then the pearl for the scroll "2**25".
  `offer_bren`: while bit 5 of his flags is set he wants the moleskin
  for the map "gold in ashes!", otherwise platina for "galicia is far";
  each sale flips the bit.
- Pickpockets (flag bit 3: kara, keli, kahn) within 2 units, every fifth
  close tick (`pickpocket`): with money selected they take all the money
  carried, otherwise the selected thing unless it is one of the seven in
  `unstealable_items`, and say "your pardon".
- The telestone, offered, shows for 60 ticks the view from skar's place
  (`search_view`).
- Inventory: three things carried (`inventory`, $B14F); "your hands are
  full" for a fourth.
- Characters: each walks a route of waypoints through streets and rooms
  (`ai_next_waypoint`, `ai_plan_path`), greets the player once when near
  ("good day" by day, "good evening" by night; bren "a map for a fur" or "a
  map for platinum"). Dain, teth and loeg start the game standing still
  in rooms 95, 83 and 79 (bit 6 of the flags, which `step_character`
  tests); `offer_exchange` clears the bit, so each walks off once he has
  made his exchange.
- Saving: `save_game` asks for a letter A-Z ("enter version letter"),
  saves a header named `dun` and the letter, then $B0D6-$BB81.
  `restore_game` loads headers until one matches all 17 bytes. BREAK
  during either is "abandoned".
- The options screen offers 1 play, 2 save, 3 restore and 4 demo mode,
  which starts with the autorun on.

## Data tables

- `location_table` ($690B): 8-byte records, location n at $6903+8n: the
  street lists for each axis, the kind, the exit check and the colour.
- `room_graph` ($B5C4): length, kind and door walls, colour, the kind's
  own bytes (a shop's thing and price, a shelf room's wanted thing and
  prize, a locked house's letters, a text's address), then one record
  for each door: 7 bytes for a door to a street (key, location, place),
  3 for a door to another room (key, room), 2 for the door back to the
  street the player came from.
- `character_records` ($B945): skar, ryde, kara, keli, kahn, dain, mhor,
  teth, pita, bren, loeg and the rat, in that order.

## Sound

The game makes five sounds, all through the ROM's BEEPER ($03B5) with
interrupts off, and plays no music. Frequencies from the T-states between
the speaker's edges in the port's BEEPER, taken instruction by
instruction:

| Sound | Routine | DE, HL | Pitch | Length |
|---|---|---|---|---|
| a message | `show_message` | 5, $02BC | 600 Hz | 8.3 ms |
| a district's name | `show_district` | 7, $015E | 1,153 Hz | 6.1 ms |
| into a room | `enter_room` | 7, $0159 | 1,168 Hz | 6.0 ms |
| picking up | `pick_up` | 5, $02EE | 561 Hz | 8.9 ms |
| dropping, a bank deposit, a stake | `drop` | 5, $0190 | 1,019 Hz | 4.9 ms |

## Cheats

The trainer pokes in `cheats.md` act on `try_door` ($864A, keys),
`step_character` ($A1E3) and the carried things and money ($B14F-$B155).

## The listing's error rate

Sample seed 61215: 60 of the listing's 433 comments, drawn by
`sample.py`, checked by claude-opus-5-5, a reader that wrote none of
them. 11 had a wrong detail (18.3 %, 95 % interval 10.6 % to 29.9 %):
the deposit house's "taken" path put inside `not_enough`; the list of
which location kinds run a routine each tick; the carry flag of
`object_in_view` the wrong way round; `show_item` described as drawing
when it XORs the picture on and off; the second sprite of a pose called
the legs when it is the mask; the rows and the choice of the names
`show_character_names` prints; a user of `bcd_operand` left out; the
layout of the wall textures at $B0F9; `last_tick` described as FRAMES
when it counts on by 5; bit 5 of bren's flags the wrong way round; the
other uses of the scratch bytes at $BB88. All 11 were corrected, with
the same beliefs elsewhere in the listing. The sample is over the mark
of 2 in 60, so an audit of the whole listing is recommended.

The port behind the Play tab corrected two comments before the sample:
the direction of `bcd_subtract` and the address of `build_room_exits`.

Building the Map and Graphics tabs, with the port's drawing code along
every street and the game's own day and night, corrected twelve comments
after the sample. The two street tables and their four scenery lists had
north-south and east-west the wrong way round, and so did the location
records' street lists and the player's two coordinates: the street names
(the west wall at the smallest y, claw lane at the largest x) and the
maps printed in 1985 put x southwards and y eastwards. `item_record` was
said to return a price, when it returns the byte of `item_sprites` that
the item is drawn with. `day_flag` and `lamp_actor` said the flag was set
at night, when the greeting it picks is "good day" while it is set, so
the bank's interest comes at nightfall and the torches burn by night.

## Live tests

- The port (`port/src`) runs in lockstep with the game on the kit's
  machine (`kit/spectrum/lockstep.js`), the whole of memory compared
  after every stretch: from the options screen into play with the seeded
  players of `port/test/lib.js`, 16 sessions of 1,500 to 3,000 passes
  started at the doors of every kind of room, and a game saved to tape
  and restored (`port/test/t-tape.js`). All identical.
- `test_play.js` runs the page's own port against the game: four
  lockstep sessions, the tape session, the options and the freeze key,
  the beeper, the screen and the page's pace (within 3 % of the game over
  600 passes).
- The trainer poke at $A1E3 (`RET`): over 3,000 frames of play with the
  explorer, the characters' places changed in 1 of 5 samples, against 5
  of 5 without it.
