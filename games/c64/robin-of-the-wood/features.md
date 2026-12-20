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
| Flip-screen forest, 16 screens across by 20 down, walked screen by screen | traced (the grid), live (the flip) | The grid is one 16 by 20 map of screen-picture numbers at `$E9E8`-`$EB27`, reached through 20 row pointers at `$E9C0` and indexed by `$87` (column, 0 to 15) and `$88` (row, 0 to 19): `$9206`-`$921D` reads the byte for the screen Robin steps onto and stores it in `$89`. Walking left off the left edge redrew a different forest scene and Robin entered it from the right edge; walking right back brought the first scene. The step routines write the two counters: the row at `$990C`/`$9914` going up and `$9928`/`$9932` going down, the column at `$994D` going right and `$996D` going left. Walked right across one edge, the covered map gained the bit of the next column (`facts.md`, "Live tests"). |
| Three magic arrows - the documentation's "3 charmed arrows ... not recognised at the Tournament" - bought from the Ent for three sacks of gold each, are the win condition | live (the sale and the win test, from poked states), and reached in a longplay | `buy_magic_arrow` at `$CCF2` is the sale: Robin in the seller's box on the seller's screen (`$20`/`$21`), `$A9` holding both weapons, `$D6` below three, and three entries of kind 4 in the carried list at `$1C84`, which `spend_three_gold` (`$CD37`) removes, before `INC $D6` at `$CD2A`. With `$D6` = 3 at `$88` = `$07` and `$87` = `$09`, `win_test` (`$8F2C`-`$8F44`) sets `$D3` = 1 and `$D4` = `$FF`, which runs the ending; it runs after the lost-life test in the same pass, so a win on the last life still wins. The sale was run live with bags poked into the carried list (the row below), and the win test with `$D6`, `$88` and `$87` poked (`facts.md`, "Live tests"); no run of this project walked to the seller. Longplay: the sale happened as the gates allow - sword, then bow, then three arrows, three gold bags each - and the ending followed on entering the room at `$88` = 7, `$87` = 9, which `$AF16` turns into the "CONGRATULATIONS" panel (`facts.md`, "The three weapons, and the shop that sells them"). The documentation calls them "3 charmed arrows which will ensure that you are not recognised at the Tournament", and that room is the tournament: its prize is the Sheriff of Nottingham's silver arrow, the "Shaft of Power" (`facts.md`, "What the documentation says"). |
| The Ent also sells the sword, then the bow and quiver | live | The same three sacks buy the two weapons, one gate each, and the order is enforced: `$CDF8` sets `$A9` bit 0 and returns once it is set; `$CCA4` sets bit 1 together with ten in `$D7`, and returns unless bit 0 is already set. Standing on the spot is what buys — the three gates are polled once a pass of the play loop, from `$8EB7`, `$8EBA` and `$8EC0`. All three purchases were run from `work/play-forest.vsf` on 15 December 2026, each with five bags in the carried list and Robin inside the band the buyer must stand in: the first set `$A9` to `$01` and took three bags, the second took it to `$03` with ten arrows and took three, and the third added one magic arrow and left the ten alone (`facts.md`, "The three weapons, and the shop that sells them"). Which bit is the sword is read from the documented order, not from a name in the binary. |
| Soldiers walk the paths and shoot; they come back after being killed | traced (the shot and the death), open (the return) | The shot is one bitmap byte, not a sprite: `fire_shot_left` (`$B775`; `fire_shot_right`, `$B7CD`, is the other way) starts it beside the character in character row 12 of the bitmap when `$4003 & $0F` reads zero, `draw_shot` (`$B825`) exclusive-ORs the byte on and off, and `step_shots` (`$B847`, entered at `shots_step_start`, `$B843`, which the interrupt calls at `$8D0F`) steps it one character cell a frame until its column reaches 0 or 39. It paints its own cell's colour nibble to 1, which is the harm code the cell test reads, and it puts `$89` in `$5A` for the sound. Live from the safe snapshot, 25 s with the stick and fire used: `$B775` 45 times, `$B847` 3,441, colour cells of rows 12 and 13 written 1,484 times, and `$B7CD`, the entry for a character walking the other way, never. What brings a killed soldier back is open. A killed character stops (the counter at `$1D0B` is read before its walk update at `$B2E3`), falls through the pictures the table at `$69D7` names, and is left as the painted corpse of `$F788`/`$F7A0` in rows 12 and 13 (`$BB1E`-`$BB90`), which stays until the screen is redrawn. |
| Hedgehogs take a life point when walked over | traced, and the hedgehog is the shape the game draws for its row walker, read from its frames | The hedgehog's test is `hedgehog_hit_test` (`$BB98`-`$BBCF`), once a pass of the play loop from `$8ECF`: it takes one point off the energy `$F7` when the record of Robin's map row stands in his column `$87`, his x `$75` lies from 11 below its x to 12 above, and his pixel row `$76` lies in `$35` to `$4A` - one point a pass, so the 38 points of a life last 38 passes in its way. It is not the cell test: `harm_test` (`$9F1F`) reads the colour of the cell under Robin and of the ones `$28`, `$50` and `$51` on from it (`$9F46`-`$9F7D`), and a low nibble of 1, which the soldiers' shots paint, costs five (`$9F80`-`$9F8B`); the hedgehog writes the video matrix, not colour RAM. `facts.md`, "What hurts Robin" and "The hedgehog that walks the row". The shape it is drawn with is read from the listing's bytes: the four 16-byte frames at `$755D`, which the table at `$7555` names, are a small round animal with a spiny back and a snout, eight rows tall and two cells wide, exclusive-ORed into the bitmap at `$2F00`. Lemon64's reader review of 14 October 2025 says what players made of it: "hedgehogs are far deadlier than the Sheriff's men!" (`graphics.html`, "The hedgehog"). |
| Three lives, then game over, counted as a numeral beside Robin's head | traced | `$8E28` puts three in `$5D`, `$9F99` takes one off when the energy `$F7` runs out (38 points: eight touches of a shot's cell at five each, or 38 passes in the hedgehog's way), and the last one sets `$D3` = 1 with `$D4` = 0 at `$9F9F`-`$9FA5`, which is what runs the game over screen. A pickup adds one back up to nine (`$C656`-`$C65E`). The number is not text: `$C67B` copies a 32-byte picture out of the ten-entry numeral table at `$F0D4`, indexed by `$5D`, into the bitmap at `$3BC0`/`$3D00`, and the numeral is repainted on every pickup (`$C660`) and every lost life (`$9FD0`). The paused machine with `$5D` at three holds entry three at those addresses, and calling the routine by hand with `$5D` at two put entry two there and changed the numeral on screen from a three to a two; no run was followed through a lost life to see the same happen on its own. |
| The hermit heals Robin near his home, and allows no weapons there (C64-Wiki calls him the Druid) | the cure confirmed; the weapons warning contradicted | The documentation: "an ancient hermit, who though thou be near death can cure thee of all ills — but be warned that this saintly man will allow no weapons near his home." The cure is `hermit_heal` at `$CE64`, called every pass of the play loop from `$8ECC`: Robin must stand on the hut's screen, `$88` equal to the hut's row in `$22` and `$87` to its column in `$23`, the low nibble of the Hermit's own column byte `$1C8D` must be that column too, and his box test `hermit_box_test` at `$CE39` must return the carry set; then `INC $F7` takes the energy up by one, capped at `$26`, and that is the only `INC $F7` in the image. No test of the carried weapon `$A9` sits beside it. Held on the page machine with the sword and the bow carried (`$A9` = 3) and ten points of energy: the energy reached 38 in about 90 frames and the weapons stayed (`test_scenes.js`, Discoveries "hermit"). The Hermit is drawn from the eight pictures at `$707D` and is the only figure drawn in white (`$01`, `$BA43`; `facts.md`, "The Hermit, walking his row"). |
| The King appears at random and moves Robin to the blue castle (C64-Wiki) | confirmed | The special screen is one of the eight cells at `$BE20`, picked by `choose_special_screen`. On it `start_attack` refuses the swing, `draw_special_figure` (`$BE5D`) paints a crowned figure from the five frames at `$75C7` that raises his arm, `special_figure_done` (`$BF5E`) stops Robin and sends two soldiers in, and `character_facing` (`$BF9B`) calls `warp_place` (`$BFD4`), which puts Robin at row 6, column 11, the castle's blue rooms, with his weapons, energy and lives unchanged. Held on the page machine (`test_scenes.js`, Discoveries "king"). The documentation has no king: its only royal is Prince John as Regent; Zzap!64 calls the figure the Sheriff. |
| The Bishop of Peterborough walks with a guard, and killing the guard pays gold | traced, and seen in a longplay | The payment is a flag: `place_characters` at `$B48D` places both figures at once and sets `$FC`, and `$CF7F`, in the second figure's corpse draw, reads `$FC`, clears it and puts two kind-4 entries at the front of the carried list at `$1C84`, so the second figure's death pays, at most once a placing. Only the second figure can be killed - by a swing that covers it or by the bow's flying object (`character_b_hit_test`, `$CE9C`) - and the first has no hit test (`facts.md`, "The wood as a map"). The characters are a pair ten pixels apart, drawn from two separate picture tables; the guard is C64-Wiki's account, and the game's own documentation names the Bishop of Peterborough and gives him no guard. Longplay: the run killed the guard and not the Bishop, and was paid. Which of the two pictures is the Bishop is still a reading of 24 pixels, not a label. |
| The Witch takes Robin's flowers and teleports him; without enough flowers she sends him to the castle | confirmed, and differs in part | Read and then measured in the emulator on 15 December 2026 (`work/witch_tiers.py`, one run a count): `take_flowers` at `$CC0D` removes every carried entry that is not kind 4 - the flowers, never the gold bag - up to six, and the count picks the tier at `$C0B3`. No flower at all: she clears `$A9` and `$D7`, so both weapons and the quiver go, and warps him to one of the four screens at `$C16A`, chosen with `random & 3`. One or two: column 11, row 6. Three or four: one of the same four screens. Five: the screen where the shop sells. Six: the same screen with `$F7` set to 38. So "sends him to the castle" holds for one or two flowers, whose screen is in the castle's blue rooms, and one time in four for none or three or four: of the four screens at `$C16A`, row 9 column 12 is in the blue part of the castle and the other three are forest. Held again on the page machine for every count from none to six (`test_scenes.js`, Discoveries "witch"). Which screen she appears on is chosen by `arm_witch_screen` at `$C03B` from six records at `$C003`, once a game and again after every visit, and `$9319` arms the scene when Robin walks onto it. A tool-assisted run that reached the ending went around her and never met her, so the ending does not need her. |
| Blue castle is at the north-west, the yellow-red castle at the south | open | The wood has one built-up region, map rows 3 to 10 and columns 6 to 13, walls of stone and brick outlining rooms, with a band of stone wall and a gate below it on row 11. It is drawn in two colourings: twenty-six screens in its east and north-east (rows 4 to 8 of columns 10 to 13, and columns 12 and 13 of rows 3, 9 and 10), which `screen_is_recoloured` (`$9442`) lists and `colour_numbers_to_vic` (`$94CC`) turns blue and purple, and the rest in grey stone (`facts.md`, "The wood as a map"). The code names neither part, so which is C64-Wiki's blue castle and where its yellow-red one is are unread. The room the ending tests - row 7, column 9 - is drawn as a door in a wall of the grey part (`facts.md`, "The three weapons, and the shop that sells them"). |
| Robin walks with the joystick, fights with fire plus a direction | live | Holding each of the four direction lines on control port 2 moves Robin's sprites: 26 pixels up or down and 50 pixels left or right per held press of half a second. Carried past an edge he leaves that screen and enters the next one from the opposite side. Fire starts an attack (`start_attack`, `$9AC0`), and `$A9` decides which through `choose_attack` (`$9B23`-`$9B46`): with no weapon the swing of the staff, `$AA` 4 to 7 (`swing_stepper`, `$9D44`); with the sword, bit 0, `$AA` 8 to 13 (`sword_stepper`, `$9EDB`); with the bow, bit 1, and an arrow left in `$D7`, `$AA` 0 to 3 (`attack_with_bow`, `$9CF2`), which spends the arrow, redraws the arrow indicator - a 24-by-32 picture `draw_arrow_indicator` (`$C7C0`) paints at character rows 21 to 24 and columns 10 to 12 and clears when the count reaches zero - and at its end launches the flying object along the row. Each step comes every six frames, takes its script from the table at `$83C9` and redraws Robin's own sprite data; held live with no weapon, no sprite was enabled, moved or repointed while the swing ran. A staff swing kills a character in the block it paints: `strike_block` writes `$A9` into the ten screen-matrix cells the strike covers (`$9DFE`-`$9E15`), and the first branch of `$BA90` reads that code under a character and sets its counter; `$BADC` steps the counter and `$BB1E` leaves the corpse. A character placed in the strike's columns died to one swing with `$76` = `$3E` and again with `$76` = `$46`, while `$76` = `$36` reached nothing because the block misses the row the test reads (`facts.md`, "What hurts Robin"). The second branch of `$BA90` belongs to the bow's flying object, not to the staff. |
| **Controls are on joystick port 1** (C64-Wiki) | **differs** | `$408A` reads CIA1 port A, `$DC00`, which is **control port 2**, and takes the five direction lines from it; the port was held line by line and Robin walks (see the row above). Held the same way on port 1, none of the five lines moves him. Gamebase64's entry for this release also says port 2. C64-Wiki's "port 1" is not what this code does. |
| RETURN pauses, CTRL ends the game (C64-Wiki; the documentation lists RETURN as "Pause/Restart Game") | live | `pause_key` at `$8F47` drives row 0 low and tests column 1, which the matrix at `kit/skills/c64/c64-reference` names RETURN, and clears `$B8`, holding the play loop until RETURN is let go and pressed again; `$8F17` drives row 7 and tests column 2, CTRL, and sets `$D3` = 1 with `$D4` = 0 (`facts.md`, "Controls"). Live, `work/pause_keys.py`: RETURN took `$B8` from 1 to 0, CTRL set `$D3`, and 3, SPACE and Q did nothing. The five codes at `$1CD6` that `key_match` (`$AD0A`) compares are the keys `redefine_keys` takes for left, right, up, down and fire (`facts.md`, "The code the executed-address map found"). |
| Main menu offers keyboard, key redefinition, joystick, or starting the game | live | `reference/menu.png`: `1 keyboard`, `2 redefine keys`, `3 joystick`, `4 start game`. Entries 1 and 3 are the ones that set the mode byte `$30`: `keyboard_mode` at `$AC16` writes 0 and `joystick_mode` at `$AC1E` writes `$FF`, and each then calls `input_icon_draw` at `$AB38`, which reads the same byte to draw the picture of the chosen control beside its line of the menu and clear the other's; `read_controls` reads it to take the stick on control port 2 or the keyboard (`facts.md`, "Controls"). The music player never reads `$30`. |
| A title picture and a title tune run before the menu | live (picture), traced (the menu's tune) | `reference/title.png`. The music is two SID voices playing twenty-one chained tunes from the records at `$A235` (`facts.md`, "Sound"). `title_menu` sets tune 1 at `$A8C2` as it draws the game's own menu, so the first loop, tunes 1 to 10, plays there; choosing 4 sets tune 21 at `$A8FC`, which hands into the second loop, tunes 12 to 20, for the game. The title picture is shown while the release is still loading, before the game is in place, and whether a tune plays under it is open. |
| The game uses the SID for effects on voice 3 | confirmed | `sfx_voice3` at `$A62B`, called from the interrupt at `$8CF0`: `$D412` takes the waveform and gate and `$D413`/`$D414` the envelope, and the frequency's high byte, kept at `$A679`, is stepped by `$A67A` each frame until it reaches zero. |
| Pause mode, a status panel, and the game's own messages | live (the panel and the pause key), open (the game's other messages) | Robin stood at the start position long enough to die, and the panel of `work/shots/matrix-base.png` appeared: `game over`, `magic arrows 0`, `area covered 00`, `overall 00`, `press fire`. Its lettering is the table at `$AE77` and the three numbers are `$D6`, `$3E` and `$3F`: the magic arrows held, the covered map at `$1C70` as a percentage (`area_percent`, `$CDB6`, five points for every eight bits set), and `$3F` = (arrows + 1) x (area / 4) (`$CDDF`). Held live: 16 bits covered and two arrows drew `10` and `06`. The panel is reached only when a run ends: `end_of_run`, its one caller, runs when `title_menu` returns from `play_game` (`$8E4A`). It waits for fire to be let go and pressed again (`wait_for_fire`, `$42AA`), and then `$8E4D` clears `$D4` and goes back through `start_play` to the title menu. The pause is RETURN (`pause_key`, `$8F47`). |

## Beyond the documentation

- The interrupt handler copies the ten zero-page bytes `$02`-`$0B` to
  `$8CC2` as it starts (`$8CE5`) and copies them back before it returns
  (`$8D14`), so the routines it calls can use those pointers without
  disturbing the ones the play loop was using.
- The menu, the panel a run ends on and the key names are not drawn in a
  character set. Each letter, digit and sign is a 32-byte picture two
  cells wide and two rows tall, named by the word table at `$F0A0` and
  copied into the bitmap, and a text row holds letter numbers into that
  table (A to Z are 0 to 25, the digits 26 to 35), so a text reader needs
  the table, not a character set's address.
- Robin is two of the eight sprites, 0 and 1, one 21 lines below the
  other (`place_robin_sprites`, `$9A89`). The status strip at the bottom
  of the play screen is no sprite: it is painted into the bitmap below the
  play area, which `draw_screen` leaves alone, and that is why it stays
  put while he walks. `status_strip_draw` (`$C668`) paints it as a game
  starts: Robin's head with the lives numeral beside it, the magic arrows
  held, the arrow indicator, the weapon, the carried items and the energy
  bar. Every number the game draws, the lives here and the figures on the
  panel a run ends on, comes from the ten digit pictures named at `$F0D4`.
- No sprite in this game can hurt him by touch. The video chip's collision
  registers (`$D01E`, `$D01F`) are never read, and the character hit tests
  (`hit_test_characters`, `$BA70`, and `character_b_hit_test`, `$CE9C`)
  run the other way: they start a character's fall when Robin's strike or
  flying object reaches its cell, and cost him nothing. Only two things
  take energy: colour 1 in one of the colour cells at his feet, five
  points (`harm_test`, `$9F1F`), and the hedgehog that walks his map row,
  one point a pass while it is within reach (`hedgehog_hit_test`,
  `$BB98`). Neither looks at a character's sprite, so a character passes
  over him harmlessly.
- The strip of bank above the path is a place to leave the machine
  sitting. A character's touch does not hurt; what does is colour 1 in a
  cell at his feet, which a soldier's shot paints as it flies along
  character row 12, and the hedgehog, whose test needs `$76` from `$35` to
  `$4A`. Held live, two presses up from the start position kept Robin out
  of the way of both for as long as the test waited.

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
the title picture — follows it, and the space at the title runs an
unpacker at `$0100`-`$01E8` that puts the game in place and hands over at
`$4000`, the game's first instruction. The chain is in `orientation.md` and
`facts.md`, and `work/entry.vsf` is the machine at that hand-over. A
snapshot of the original tape's game at its title menu
(`work/orig-menu.vsf`) holds the same code from `$4000` to `$CF95` but for
the bytes the game writes as it runs, and one difference the crack made:
the original's cartridge signature at `$8000`-`$8008`, which sends a reset
to a routine that zeroes `$8010`-`$810F` and hangs, is zeroed in this
release.

## Open questions

- Which place of the instructions is which part of the wood? The map is
  `$E9E8`-`$EB27`, and the screen the ending needs (`$88` = `$07`, `$87` =
  `$09`) is drawn from picture `$21` as a masonry wall with a green arched
  door, in the grey part of the built-up region. The code names neither
  colouring of that region as the blue castle or the yellow-red one, and
  two cells read `$FF`, a picture number past the 41 the table holds.
- Whether a tune plays under the title picture, and who wrote the music.
  Gamebase64 credits Fred Gray as the musician, and the retrogames.biz
  page read through a search names "Odin Computer Graphics Ltd" instead
  (second-hand). Nothing in the binary names either.
