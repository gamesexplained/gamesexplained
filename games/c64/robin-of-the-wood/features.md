# Robin of the Wood — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly in the emulator), **differs** (the code does
something else than the documentation says). "Absent" is not a status.

A status may be qualified by what a play-through shows, added after a
comma: "seen in a longplay" or "met in a longplay" means someone else's
play showed it, "not met in a longplay" that a run reached the ending
without it. That is weaker than **live** - it is not this run's machine -
and it never makes a row **confirmed** on its own. The longplay used here is
tool-assisted, so it shows what the game allows and not what a player runs
into: a row may say "not met" because the route went around it, and no row
counts a sighting as evidence about how often something happens.

Sources:

- C64-Wiki, "Robin of the Wood", https://www.c64-wiki.com/wiki/Robin_of_the_Wood
  (revision 39434), read 10 December 2026
- Gamebase64 entry 6,409, the `VERSION.NFO` inside the contributor's own
  `Robin-of-the-Wood_C64_EN.zip`, read 10 December 2026
- The game's own screens, seen in the emulator on 10 December 2026
  (`reference/`)
- The game's own documentation, one page of instructions the contributor
  downloaded from Lemon64 on 15 December 2026; its text is uncredited
  there. It is the only source that gives the story - Sherwood, the
  Sheriff's silver arrow, the tournament at Nottingham castle, the Ent, the
  hermit, the Bishop of Peterborough - and it is quoted in `facts.md`,
  "What the documentation says".
- DerSchmu, "C64 Longplay - Robin Of the Wood",
  https://www.youtube.com/watch?v=pbJMj1vH1rY, watched by the contributor,
  who reported what it showed on 15 December 2026. **Tool-assisted**, as
  its own description says: second-hand by nature - someone else's play, on
  someone else's machine, with a route chosen rather than found - so a
  claim resting on it alone says so, and nothing about how often a player
  meets a character may be drawn from it.
- A Brave search of the web on 10 December 2026 named the reviews used
  below (Zzap!64 issue 9, January 1986, 92 %) through their summaries
  only; no review page itself was opened. Claims taken from them are
  marked second-hand.

## Features

| Feature | Status | Where |
|---|---|---|
| Flip-screen forest, 16 screens across by 20 down, walked screen by screen | traced (the grid), live (the flip) | The grid is one 16 by 20 map of screen-picture numbers at `$E9E8`-`$EB27`, reached through 20 row pointers at `$E9C0` and indexed by `$87` (column, 0 to 15) and `$88` (row, 0 to 19): `$9206`-`$921D` reads the byte for the screen Robin steps onto and stores it in `$89`. Walking left off the left edge redrew a different forest scene and Robin entered it from the right edge; walking right back brought the first scene. The flip writes the two counters (`$9928`, `$9932`, `$9948`-`$994E`) but no run watched the map byte change, so the grid's shape is read from the data and the flip from play. |
| Three magic arrows - the documentation's "3 charmed arrows ... not recognised at the Tournament" - bought from the Ent for three sacks of gold each, are the win condition | traced, and reached in a longplay | `$CCF2` is the sale: Robin at the Ent's spot, `$A9` holding both weapons, `$D6` below three, and three entries of type 4 in the carried list at `$1C84`, which `$CD37` removes, before `INC $D6` at `$CD2A`. With `$D6` = 3 at `$88` = `$07` and `$87` = `$09`, `$8F2C`-`$8F44` runs the ending (`$D3` = 1, `$D4` = `$FF`), where the last life runs the game over (`$D4` = 0). Read from the play snapshot; no run of this project reached the Ent, so nothing here was exercised here. Longplay: the sale happened as the gates allow - sword, then bow, then three arrows, three gold bags each - and the ending followed on entering the room at `$88` = 7, `$87` = 9, which `$AF16` turns into the "CONGRATULATIONS" panel (`facts.md`, "The three weapons, and the shop that sells them"). The documentation calls them "3 charmed arrows which will ensure that you are not recognised at the Tournament", and that room is the tournament: its prize is the Sheriff of Nottingham's silver arrow, the "Shaft of Power" (`facts.md`, "What the documentation says"). |
| The Ent also sells the sword, then the bow and quiver | live | The same three sacks buy the two weapons, one gate each, and the order is enforced: `$CDF8` sets `$A9` bit 0 and returns once it is set; `$CCA4` sets bit 1 together with ten in `$D7`, and returns unless bit 0 is already set. Standing on the spot is what buys — the three gates are polled every frame from `$8EB7`, `$8EBA` and `$8EC0`. All three purchases were run from `work/play-forest.vsf` on 15 December 2026, each with five bags in the carried list and Robin inside the band the buyer must stand in: the first set `$A9` to `$01` and took three bags, the second took it to `$03` with ten arrows and took three, and the third added one magic arrow and left the ten alone (`facts.md`, "The three weapons, and the shop that sells them"). Which bit is the sword is read from the documented order, not from a name in the binary. |
| Soldiers walk the paths and shoot; they come back after being killed | traced (the shot and the death), open (the return) | The shot is one bitmap byte, not a sprite: `$B775` (the left-facing entry; `$B7CD` is the right) starts it one cell from the character in row 12 of the bitmap when `$4003 & $0F` reads zero, `$B825` exclusive-ORs the byte on and off, and `$B847` steps it one character cell a frame until its column reaches 0 or 39. It paints its own cell's colour nibble to 1, which is the harm code the cell test reads, and it puts `$89` in `$5A` for the sound. Live from the safe snapshot, 25 s with the stick and fire used: `$B775` 45 times, `$B847` 3,441, colour cells of rows 12 and 13 written 1,484 times, and `$B7CD`, the entry for a character walking the other way, never. What brings a killed soldier back was not looked for. A killed character stops (the counter at `$1D0B` is read before its walk update at `$B2E3`), falls through the pictures the table at `$69D7` names, and is left as the painted corpse of `$F788`/`$F7A0` in rows 12 and 13 (`$BB1E`-`$BB90`), which stays until the screen is redrawn. |
| Hedgehogs take a life point when walked over | traced, and the hedgehog is the shape the game draws for its row walker, read from its frames | Two ways, one a cell and one an object. The cell test, `$9F46`-`$9F7D`, reads the cell under Robin and the ones at `$28`, `$50` and `$51` from it, and a cell whose low nibble reads `$01` costs five of the energy in `$F7` (`$9F80`-`$9F8B`), eight of them costing a life. The object's own test, `$BB98`-`$BBCF`, costs one when its column matches his `$87`, his x `$75` lies within twelve pixels of it and his row `$76` lies in `$35` to `$4A`, and it is the only thing in the code that walks a row, paints three cells and puts them back. `facts.md`, "What hurts Robin" and "The hedgehog that walks the row". The shape it is drawn with is read from the listing's bytes: the four 16-byte frames at `$755D`, which the table at `$7555` names, are a small round animal with a spiny back and a snout, eight rows tall and two cells wide, exclusive-ORed into the bitmap at `$2F00`. Lemon64's reader review of 14 October 2025 says what players made of it: "hedgehogs are far deadlier than the Sheriff's men!" (`graphics.html`, "The hedgehog"). |
| Three lives, then game over, counted as a numeral beside Robin's head | traced | `$8E28` puts three in `$5D`, `$9F99` takes one off when the energy `$F7` runs out (eight cells at five each), and the last one sets `$D3` = 1 with `$D4` = 0 at `$9F9F`-`$9FA5`, which is what runs the game over screen. A pickup adds one back up to nine (`$C656`-`$C65E`). The number is not text: `$C67B` copies a 32-byte picture out of the ten-entry numeral table at `$F0D4`, indexed by `$5D`, into the bitmap at `$3BC0`/`$3D00`, and the numeral is repainted on every pickup (`$C660`) and every lost life (`$9FD0`). The paused machine with `$5D` at three holds entry three at those addresses, and calling the routine by hand with `$5D` at two put entry two there and changed the numeral on screen from a three to a two; no run was followed through a lost life to see the same happen on its own. |
| The hermit heals Robin near his home, and allows no weapons there (C64-Wiki calls him the Druid) | the cure is traced; the weapons warning is open | The documentation: "an ancient hermit, who though thou be near death can cure thee of all ails. But be warned that this saintly man will allow no weapons near his home." The cure is `hermit_heal` at `$CE64`, called every pass of the play loop from `$8ECB`: Robin must stand on the hut's screen (`$88` = `$22`) in the hut's column (`$87` = `$23`), the Hermit's own column byte `$1C8D` under its high nibble must be that column too, and his box test `hermit_box_test` at `$CE39` must return the carry set; then `INC $F7` takes the energy up by one, capped at `$26`, and that is the only `INC $F7` in the image. No test of the carried weapon `$A9` sits beside it, so the "no weapons near his home" half is still the documentation's word alone. Seen in a longplay (`facts.md`, "What a complete run met"): a character the contributor reads as a white-clad bearded man walks the row the hut stands on - that is the Hermit, drawn from the eight pictures at `$707D` and placed with `$0F` (`facts.md`, "The Hermit, walking his row") - and a tool-assisted route does not stand still in his box, which is why the run saw nothing. `facts.md`, "The second character, and the characters", has the shape of both types of walker. |
| The King appears at random and moves Robin to the blue castle (C64-Wiki) | open | Neither the code nor the longplay has shown him, and the game's own documentation has no king in it: its only royal is Prince John as Regent. The longplay did nothing with any character but the Ent and the Bishop, so a finished run does not need him; whether he appears at all is unread. |
| The Bishop of Peterborough walks with a guard, and killing the guard pays gold | traced, and seen in a longplay | The payment is a flag: `place_characters` at `$B48D` sets `$FC` and calls both records at once, `$CF7F` reads `$FC`, clears it and puts two type-4 entries at the front of the carried list at `$1C84`, so the first kill made while the Bishop is about pays. The characters are a pair ten pixels apart, drawn from two separate picture tables; the guard is C64-Wiki's account, and the game's own documentation names the Bishop of Peterborough and gives him no guard. Longplay: the run killed the guard and not the Bishop, and was paid. Which of the two pictures is the Bishop is still a reading of 24 pixels, not a label. |
| The Witch takes Robin's flowers and teleports him; without enough flowers she sends him to the castle | confirmed, and differs in part | Read and then measured in the emulator on 15 December 2026 (`work/witch_tiers.py`, one run a count): `take_flowers` at `$CC0D` removes every carried entry that is not kind 4 - the flowers, never the gold bag - up to six, and the count picks the tier at `$C0B3`. No flower at all: she clears `$A9` and `$D7`, so both weapons and the quiver go, and warps him to one of four forest screens. One or two: column 11, row 6. Three or four: one of the same four screens. Five: the screen where the shop sells. Six: the same screen with `$F7` set to 38. So "sends him to the castle" holds for the three-and-four tier only, and then one time in four: of the four screens at `$C16A`, row 9 column 12 is drawn as masonry inside the castle region. Which screen she appears on is chosen by `arm_witch_screen` at `$C03B` from six records at `$C003`, once a game and again after every visit, and `$9319` arms the scene when Robin walks onto it. A tool-assisted run that reached the ending went around her and never met her, so the ending does not need her. |
| Blue castle is at the north-west, the yellow-red castle at the south | open | The montage of all 320 screens has one built-up region, rows 2 to 10 and columns 5 to 12, read as masonry and rooms, and no second one was found; the two castles the documentation names were not separated. What the longplay adds is that the room the ending tests - row 7, column 9 - is drawn as a door in a masonry wall inside that region (`facts.md`, "The three weapons, and the shop that sells them"). |
| Robin walks with the joystick, fights with fire plus a direction | live | Holding each of the four direction lines on control port 2 moves Robin's sprite: 26 pixels up or down and 50 pixels left or right per held press of half a second. Carried past an edge he leaves that screen and enters the next one from the opposite side. Fire runs an 11-step attack animation (`$AA` from 4 to `$0E`, one step every six interrupts, frames from the table at `$83C9`), which redraws the figure's own sprite data rather than firing anything: no sprite is enabled, moved or repointed while it runs. A second path, when `$A9` bit 1 is set and `$D7` holds a count, spends one of them and redraws the count's own 24-by-32 indicator, which `$C7C0` paints at character rows 21 to 24 and columns 10 to 12 of the bitmap and erases when the count reaches zero. Which of the three attacks fire starts is `$A9`'s to say: no weapon runs the stepper at `$9D44`, bit 0 the one at `$9EDB`, and bit 1 with arrows left the one at `$9CF2` (`$9B23`, `$9B37`, `$9AF2`). A staff swing kills a character in the block it paints: `$9DFE` writes the terrain code `$A9` into the block's ten map cells, and the first branch of `$BA90` reads that code under a character and sets its counter; `$BADC` steps the counter and `$BB1E` leaves the corpse. A character placed in the strike's columns died to one swing with `$76` = `$3E` and again with `$76` = `$46`, while `$76` = `$36` reached nothing because the block misses the row the test reads (`facts.md`, "What hurts Robin"). The second branch of `$BA90` belongs to the bow's flying object, not to the staff. |
| **Controls are on joystick port 1** (C64-Wiki) | **differs** | `$408A` reads CIA1 port A, `$DC00`, which is **control port 2**, and takes the five direction lines from it; the port was held line by line and Robin walks (see the row above). Held the same way on port 1, none of the five lines moves him. Gamebase64's entry for this release also says port 2. C64-Wiki's "port 1" is not what this code does. |
| RETURN pauses, CTRL ends the game (C64-Wiki; the documentation lists RETURN as "Pause/Restart Game") | live | `pause_key` at `$8F47` drives row 0 low and tests column 1, which the matrix at `kit/skills/c64/c64-reference` names RETURN, and clears `$B8` while it is held; `$8F17` drives row 7 and tests column 2, CTRL, and sets `$D3` = 1 with `$D4` = 0 (`facts.md`, "Controls"). Live, `work/pause_keys.py`: RETURN took `$B8` from 1 to 0, CTRL set `$D3`, and 3, SPACE and Q did nothing. The five codes at `$1CD6` that `$AD0A` matches are a separate path, still unread. |
| Main menu offers keyboard, key redefinition, joystick, or starting the game | live | `reference/menu.png`: `1 keyboard`, `2 redefine keys`, `3 joystick`, `4 start game`. Entries 1 and 3 are the ones that set the mode byte `$30`: `keyboard_mode` at `$AC16` writes 0 and `joystick_mode` at `$AC1E` writes `$FF`, and each then calls `play_strips` at `$AB38`, which reads the same byte to draw one of two pairs of strips round the play row, so choosing a control redraws the panel to match (`facts.md`, "Controls"). The two entries were named `music_off` and `music_on` until 18 December 2026; the music player never reads `$30`. |
| A title picture and a title tune run before the menu | live (picture) | `reference/title.png`. The music is two SID voices playing twenty-one chained tunes from the records at `$A235` (`facts.md`, "Sound"). The two stores that start a tune are now read: `$A8C2` sets tune 1 as a game begins and `$A8FA` sets tune 21 when a game ends. Nothing yet names a tune for the title screen, so that stays open. |
| The game uses the SID for effects on voice 3 | confirmed | `sfx_voice3` at `$A62B`, called from the interrupt at `$8CF0`: `$D412`/`$D413`/`$D414` set envelope, and the frequency in `$A679` is stepped by `$A67A` each frame. |
| Pause mode, a status panel, and the game's own messages | live (the panel and the pause key), open (the game's other messages) | Robin stood at the start position long enough to die, and the panel of `work/shots/matrix-base.png` appeared: `game over`, `magic arrows 0`, `area covered 00`, `overall 00`, `press fire`. Its lettering is a table at `$AE78` and the three numbers are `$D6`, `$3E` and `$3F`: the magic arrows held, the covered map at `$1C70` as a percentage (`$CDB6`, five points a byte), and `$3F` = (arrows + 1) x (area / 4) (`$CDDF`). Held live: 16 bits covered and two arrows drew `10` and `06`. The panel went back to the main menu without a keypress being seen to do it. The pause was found since: RETURN, `$8F47`. |

## Beyond the documentation

- The interrupt handler keeps a ten-byte block at `$8CC2` up to date by
  copying it from `$0002` each interrupt; what reads it was not found.
- The menu is drawn in the game's own character set, not the machine's,
  so a text reader needs that set's address before it can read any of the
  game's own lettering.
- Robin is one of the eight sprites, and the status panel at the bottom
  of the play screen is not: it is painted into the bitmap, which is why
  it stays put while he walks. The panel is Robin's head and, beside it,
  the number of lives left, drawn from a ten-entry table of numerals
  (`$F0D4`) that the game prints every number on the screen with.
- No sprite in this game can hurt him by touch. The video chip's collision
  registers are never read, and the one character comparison in the code
  (`$BA70`, a column match) sets a bookkeeping flag rather than costing
  energy. Two things do bite: a colour code in the cell he stands in, and
  a painted object that walks his map row and takes a point off the energy
  when he stands in its way (`$BB98`). Both are cells, so a character's
  sprite passes over him harmlessly.
- The strip of bank above the path is a place to leave the machine
  sitting. A character's touch is what ends a run, and two presses up from
  the start position put Robin out of it for as long as the run cared to
  wait.

## The copy analysed

Everything above describes the game. The bytes this run read come from a
Gamebase64 tape image, entry 6,409 (`ROBINOTW.T64`): a cracked release,
whose loader shows an intro and a trainer menu before the game starts.
Neither was armed, so the code analysed is the game as its crackers
published it, and the note is here because a reader deserves to know
which copy a claim rests on. `game.json` records the same in "Build
analysed", and no other statement on these pages depends on it.

The release arrives packed. A zero-page depacker, which the file's own
bootstrap copies out of the tape image, unpacks the front end that draws
the cracktro; a second program in the same file — the trainer menu, then
the title picture — follows it, and the space at the title runs a copy at
`$0100`-`$01FF` that puts the game in place and hands over at `$4000`,
the game's first instruction. The chain is in `orientation.md` and
`facts.md`, and `work/entry.vsf` is the machine at that hand-over.

## Open questions

- Which picture is which place? The map is `$E9E8`-`$EB27` (above), and
  the screen the ending needs (`$88` = `$07`, `$87` = `$09`) is drawn from
  picture `$21` as a white masonry wall with a green arched door inside the
  built-up region. Which of the 38 pictures draws the blue castle and which
  the yellow-red one is still unread, and two cells read `$FF`, a picture
  number past the 38 the game uses.
- Settled: the magic-arrow count and the two counters on the game-over
  panel are drawn by `magic_arrow_draw`, `counters_draw` and `$B05C` from
  the numeral table at `$F0D4`, and the two counters are the covered map
  as a percentage and `$3F` built from it and `$D6` (`facts.md`, "The
  game-over panel"). What remains open is which screen the "press fire"
  wait returns to, and whether any run of the panel is reached without a
  game over.
- Which tune plays at the title, and is the music Ben Daglish's or Fred
  Gray's? Gamebase64 credits Fred Gray as the musician, and the
  retrogames.biz page read through the search names the musician as
  "Odin Computer Graphics Ltd" instead (second-hand, 10 December 2026).
  Nothing in the binary was matched to either.
