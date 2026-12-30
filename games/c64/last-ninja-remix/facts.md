# Last Ninja Remix — verified technical facts

Current truth for the game as a whole: what the parts share and how they
follow one another. Each part's own facts are in `parts/<id>/facts.md`,
where every address is that part's. Unless marked *live*, a fact comes
from reading the code in the snapshots `orientation.md` names.

## Build

- The copy cracked by The Force with Ikari+Talent's trainer, side A and
  side B (`orientation.md` names the images). Side A holds `LAST NINJA
  REMIX` (The Force's intro), `NINJA INTRO /I+T` (System 3's intro, the
  engine and Ikari+Talent's intro and trainer, packed), `01.CENTRAL PARK`
  and `02.THE STREET`; side B holds `03.THE SEWERS` to `07.FINAL BATTLE`.
- Sixteen parts: System 3's intro, the engine, and for each of the seven
  levels a title load and a play load. A level is one packed file
  (`0n*`, the name at engine `$117D` with the level's digit stored into
  `$117E`), which the engine's loader (`LoadAndExpandLevelFile`, engine
  `$1000`) unpacks backwards in two segments: the first ends with the
  title card drawn and the tune playing, the second, after Space or fire,
  is the level.
- The intro is gone once the game starts: its hand-over (intro `$0340`)
  gives the machine back to the KERNAL and loads `NINJA*` (intro `$03A6`).
- The trainer's options (unlimited lives, unlimited power, the ← key to
  skip a level) are the crackers'. Their code is in the engine's listing,
  at the end of the interrupt (`$1F52-$1F6B`, which X-Rated's crack does
  not have). Every snapshot was taken with both options off, so
  `BIT $03F2` (`$1F60`) and `BIT $0229` (`$1F65`) stay `BIT`s; the level
  skip is on in all of them: `STA $02AF` at `$1F5B` asks to end the level
  when `$0267` is `$FD` (the ← key alone), except in the Final Battle,
  where `CoordinateLevelLoad` makes it a `BIT` (`$1723`).

## Memory layout

In play, `$01` is `$35`: RAM everywhere, with the I/O at `$D000-$DFFF`
and no ROM. The video chip sees bank 0: screen `$0400`, multicolour
bitmap `$2000`.

| Thing | Where |
|---|---|
| Zero page, the stack, the game's variables | `$0000-$03FF`; the item flags `$03D8-$03FF`, one byte for each of 40 items; what goes on to the next level `$03B0-$03D7` (`SaveLevelState`, engine `$1C30`) |
| Screen colours of the bitmap | `$0400-$07E7` |
| The colour copy, written beside colour RAM and copied into it | `$0800-$0BE7` |
| Sprite images, two buffers of eight | `$0C00-$0FFF`; during a load the copy of pages 0 to 3 (`CoordinateLevelLoad`, engine `$16AD`) |
| The engine's code | `$1000-$1FFF`: loader and unpacker `$1000`, score `$1183`, text `$1583`, load coordinator `$16AD`, tile compositor `$17F6`, glyphs `$1AE8`, clock and score `$1C65`-`$1CA7`, sprites to the chip `$1DAD`, interrupt `$1E15` |
| The bitmap | `$2000-$3F3F`: the play window in columns 0 to 29 of rows 0 to 17, the status panel to its right and below |
| A level's first load | `$3FF3-$4DFF`: the hand-over vectors at `$3FF3` and `$3FF6`, the tune from `$4000`, the scene header; then the title card above `$4E00` |
| A level's second load | `$4E00` up to between `$F34A` and `$FFA8` by level: scene records, the level's code, frames, animations, packed sprites (some in the RAM under `$D000-$DFFF`), panel pictures, and near the end the buffer the wall compiler fills with the walls of the area on screen |

## Timing

- Two interrupts, both through `GameplayIrqDispatcher` (engine `$1E15`).
  CIA 1's timer A, latch `$4C00` (19,456 cycles, set from `$028C-$028D`),
  counts the game's tick in `$E2` with its high byte in `$F0`, and every
  fourth tick in `$B0`, unless the game is paused (`$02B7`). *Live*: 505
  ticks in 500 frames on PAL. The raster interrupt comes once a frame
  (*live*, 500 in 500 frames): it sets the sprites and the status panel,
  plays the tune and keeps the clock.
- The clock (engine `$1F1B`) adds a second every 50 raster interrupts
  (`$0228`). *Live*: 10 seconds in 500 frames on PAL. On an NTSC machine
  the raster comes 60 times a second and the count stays 50, so the clock
  runs a fifth fast there.
- `MachineSetup` (engine `$0E00`) tells PAL from NTSC by asking for a
  raster interrupt at line 304 and keeping whether it came in `$AB`. With
  `$AB` zero the interrupt plays the tune on five frames in six
  (`$1EFB`-`$1F0E`), so the music keeps its PAL speed.
- The intro: the logo for 500 frames (intro `$08F3`, a count of `$01F4`),
  the temple, the figure, the lightning and the vision for about 1,030
  more, the city for 250 (intro `$0F09`), then the logo again. *Live*:
  the temple began by frame 505 and the city by frame 1,535, and the logo
  came back by frame 1,790.

## Controls

- Joystick in port 2 (`ScanAndNormalizeInput`, `$9418` in Central Park,
  the same in every level): the stick's five bits in bits 0 to 4 of `$7C`,
  and the second button in bit 5. The second button is a joystick button
  wired to port 2's POTX line, read as `$D419` below `$80` after `$DC00`
  is set to `$80` to select that port's paddle lines, as on Cheetah's
  Annihilator, the joystick that came with the C64GS, which has a second
  fire button on its base (Retro Gamer 180, page 42; Zzap!64, November
  1990, page 8, describes Cheetah's two-button joystick reading its B
  button through the paddle lines).
- Whichever button starts play becomes the fire button: the credits card
  that starts a level and comes back after a GAME OVER waits for a button,
  and the second button sets `$AC` (`$8EE8`-`$8EF9` in Central Park); the scan
  then swaps bits 4 and 5 whenever only one of them is pressed.
- The second button alone selects the next weapon the player holds
  (`$951B`, with Space doing the same), and both buttons together the next
  item (`$9497`). *Live*.
- Keys: F1 turns the sound off and on (`$AA`, read by the interrupt at
  engine `$1EEA`; turning it off clears the SID's registers
  `$D400-$D417`, leaving the volume at `$D418`), F3 and F5
  step through the items, F7 pauses (`$02B7`), Space selects the next
  weapon, J turns the stick's directions through an eighth of a turn
  (`$03F3`, 0 to 2, added to the heading at `$A50D` in Central Park, and
  shown as MODE where the score is), and RUN/STOP alone kills the ninja
  (`$0267` = `$7F` sets the death latch `$B6`).
- A hidden sequence ends any level: facing heading 1 (up and right), hold
  the second button and push up, centre, up, centre, left, centre, left,
  centre, right, centre, right, centre, down, centre, down, centre, left,
  centre. `$95AB`-`$95CE` in Central Park takes a reading of `$7C` only
  when the next scan finds it unchanged (the last reading is kept in
  `$AD`), compares it with the next entry of the table at `$95D6` (the
  count is `$BF`), and after the eighteenth sets `$02AF`, the request to
  end the level. *Live*: the ARE YOU SURE YOU ARE PREPARED
  FOR THE NEXT LEVEL question came up. `ResolveLevelCompletion` asks it
  only when an item the level needs is missing, and YES goes on all the
  same.
- In the intro, fire on port 2 or the second button leaves it
  (intro `$0905`-`$0927`), but not on the logo's first showing: `$4C`
  is set only when the city has been shown (`$0F16`). *Live*.

## Graphics

- Every screen is multicolour bitmap. A room is drawn into the play
  window by the scene renderer (`$8A52` in Central Park, at its own
  address in each level), which walks a tree of scene records: a picture
  (a size byte, then eight bitmap bytes for each cell, then a screen byte
  for each cell, then a colour byte for each cell, each kind in a block
  of its own) or a composite of placed scenes with optional colour
  swaps. Scene pointers have bit 15 set for a picture.
- The ninja and his enemies are built from software sprites: each frame
  record lists parts, each part a packed sprite, which the decoder unpacks
  (`$68` escapes the next byte, `$69` to `$6F` stand for one to seven
  zero bytes, 63 bytes out) and the compositor merges, masked and
  mirrored, into the eight hardware sprites of the buffer not on show.
- A figure's animation is a stream of commands, each naming a frame,
  how many ticks it stays and how far it moves the actor. The walk is
  not a stream: `PlayerDriver` (`$A422` in Central Park) moves the
  frame's low three bits on by one once four ticks have gone by
  (`$A47C`), within frames 0-7 facing up the screen or 8-15 facing down
  it. An enemy's actions take the delay its area's entry in
  `SpawnEnemy`'s fifth table picks (`$D3`, into the table of four at
  `$B372`), for every command that brings none of its own; the tables
  hold 18 areas in six levels and 16 in The Street. The kind `SpawnEnemy`
  puts in `$7F` adds a sprite to every frame below 49, and to none from
  49 on (the composer reads it at `$BC24` in Central Park). A star in flight is drawn into
  the last of Armakuni's four sprites, and `ComposeSprites` flips bit 3
  of its kind (`$0280`, at `$BCD3`) each time it runs, so the star shows
  its two images in turn. `test_graphics.js` holds these against the
  code in all seven levels.
- The status panel is loaded with the engine and stays: the USING and
  FOUND boxes, the score, the clock and two square spirals for the
  enemy's and the player's energy, 44 half-cells each (engine `$1D4B` and
  `$1D78`), recoloured by the interrupt.
- Text is drawn into the bitmap from 41 glyphs (engine `$1AE8`) by the
  inline-text routine (engine `$1583`), which takes its column, row,
  colours and glyph codes from the bytes after the `JSR` and returns past
  their closing zero.

## Mechanics

- Energy: 44 for the player (`$0229`) and for the enemy (`$022A`). The
  shown values (`$022B`, `$022C`) follow them a step at a time.
- Lives: item 26's flag (`$03F2`), 4 at the start (the state
  `MachineSetup` leaves, engine `$0EAF`). Each death takes one
  (`LoseLife`, `$93C4` in Central Park, its `DEC` at `$93DB`); when none
  is left, item 8 (`$03E0`), a spare life, is spent if the player has it
  (`$9012`), and otherwise GAME OVER is printed and the level's credits
  card comes back (`ResetSceneAfterDeath`). The end of a level also turns
  a spare life into a life (`SaveLevelState`, engine `$1C30`).
- Items: the flags at `$03D8`, indexed by item number. The levels'
  object records say where each item lies and what taking it does; some
  call a routine first, which may refuse unless a given item is selected.
- Weapons are items 1 to 4: sword, staff, nunchakus, shuriken. Space or
  the second button selects the next one held (`$89`, at once in the
  USING box, `$951B`), refused while a star flies; the hand (`$70`) takes
  it at the middle frame of a short animation the next time the player
  stands still (`EventCopyState89To70`, `$AAA4`). Taking the shuriken
  gives nine stars (`$C028`); the last star thrown sets the hand back to
  fists and empties the box (`$B70B`). Nothing takes a weapon away.
- Where they are: Central Park area 12 the staff (drawn), area 5 and
  area 7 the two halves of the nunchakus (items 5 and 6, not drawn;
  taking one while holding the other gives item 3,
  `ObjectLinkState03DEToPair`, `$C1B0`), area 9 the shuriken (not
  drawn, facing up and right); The Street area 15 the sword (drawn, facing
  up and left). Each object record (`object_record_00`, 14 bytes) holds
  the area, a box the player's position must be in, the heading (0 for
  any) and the crouch frame (0 to 2, events 9 to 11) on which it is taken
  (`ObjectEngine`, `$BFC3`). Each weapon adds 500 points.
- Moves: with fire held, the stick direction d (0 up, clockwise to 7)
  gives action d*4+8, plus `$20` when the hand is empty or holds the
  shuriken (`InterpretNormalizedControls`, `$A640`). The mode (`$6D`) is
  `player_action_mode_bases` at action/4 plus heading/2; the animation is
  a word from the table `SelectPlayerAnimationForAction` points at.
  Armed: up a thrust, right a low thrust, down a kick, left a swing;
  unarmed: up, right and left a punch (right and left also throw a star
  with the shuriken), down a kick; up-diagonals block, down-diagonals
  crouch. A move starts after 4 ticks in one direction, 8 on a diagonal
  (`player_action_delay_by_heading`, `$A694`).
- Blows: the move's animation raises an event on one frame, and only
  then the game tests the enemy (`TestActorCombatOverlap`, `$AC7A`). The
  row is ((mode - `$14`) / 4) + 4 * weapon (weapon 0 for the shuriken)
  into `combat_horizontal_min` (`$AD46`) and the three tables after it:
  facing right the across distance is enemy x - player x - 2 (`$ACA2`),
  facing left player x - enemy x. A blocking enemy facing the other way
  takes nothing (`$AD16`). Damage is `player_attack_enemy_damage`
  (`$ABBA`), from the enemy's 44, ten points to the score for each.
  Fists 2 2 3 2 (up, right, down, left), sword 5 9 3 8, staff 3 7 3 6,
  nunchakus 5 8 3 7 in the first four levels; The Office and The Mansion
  2 2 3 2, 4 7 3 6, 3 5 3 4, 4 6 3 5; the Final Battle 1 1 1 1, then
  2 3 1 3 for each weapon.
- A star takes 44 from any enemy it reaches, in every level (`LDA #$2C`
  before `DamageEnemy`, `$B8B9`); only one flies at a time (`$B6E0`).
- A level ends through `ResolveLevelCompletion`: it checks the items the
  level asks for (Central Park four, The Street two, the rest none), and
  if one is missing asks ARE YOU SURE YOU ARE PREPARED FOR THE NEXT
  LEVEL, where YES ends the level all the same and NO goes back to it;
  then it adds 5,000 to the score (`$50` to the hundreds and thousands
  digits, engine `$1183`), takes away the items used only in that level, saves
  the items, score and clock (`SaveLevelState`, engine `$1C30`) and calls
  the load coordinator (engine `$16AD`) for the next level.
- The clock is also a code. The Basement, as it ends, copies the clock's
  minutes and seconds into the lock code at `$0297`-`$029A` (engine
  `$1D3F` gives the digits' places); The Office shows the code when the
  player takes object 0 in its area 3, and copies the clock into it again
  after a GAME OVER there; the Final Battle's lock asks for those four
  digits. `MachineSetup` starts the code as 1111.

## Data tables

- Clock digits as glyph numbers at engine `$1C77`, their places at
  `$1D3F` and their limits at `$1D45`.
- The energy spirals' cells at engine `$1D4B` and `$1D78`.
- The unpacker's offset widths at engine `$17E6-$17F5`; each level file
  brings the last three.

## Sound

- Each level's tune is in its title load, with its player at `$4000`
  (`$4000` to start, `$4003` every frame, five frames in six on NTSC).
  The engine's interrupt plays it (engine `$1F0E`), and so does the
  loader between the level file's two segments, while it waits for Space
  or fire (engine `$111D`); it turns the volume down before it reads the
  level. Six tunes for seven levels: The Mansion and the Final
  Battle have the same one, byte for byte over `$4000-$4D66`.
- Each tune carries a line of text at `$400C` that nothing reads, crediting
  Reyn Ouwehand with the music and Falco Paul with the player, and in
  most of them the sounds too, in different words each time (Central
  Park's names only the player, and The Office's gives the music to both
  of them); the tune for The Mansion and the Final
  Battle says it was composed WHILE BEING BUGGED BY FALCO, RICHARD &
  JOHN! The title parts' facts give each text.
- The intro has a driver of its own at intro `$B000` (`$B000` to start,
  `$B003` every frame), with its own pattern and instrument formats
  (`parts/intro/facts.md`). Its 3,139 bytes, `$B000-$BC42`, driver and
  tune, are the same, byte for byte, as The Last Ninja's tune for play in
  the Dungeons, as `games/c64/the-last-ninja/music.html` carries it (its
  eighth track, at `$B000`). Chris Abbott's Remix64 article "Last Ninja 2
  vs Ninja Remix - what's the deal?" credits that tune, and the driver,
  to Anthony Lees.

## The listing's error rate

Seed 20261024, population 11,351 comments over the 16 parts: 4,441
written one at a time (by hand, or Central Park's carried over to the
routine at the same place in each later level) and 6,910 generated from
templates, one template for each kind of record (packed sprites, frames,
scenes, pointers and the like). A sample of 60 from the first and 20
from the second, the 60 spread over the parts by their size, was checked
against the bytes by an agent on claude-opus-5-5[1m] that wrote none of
them. 19 of the 80 were wrong in a detail: 15 of the 60 and 4 of the 20.
That is 24 % (95 % interval 16 % to 34 %), or 22 % with each stratum
weighted by its size, and a lower bound, since a checker misses some.
What was wrong: the frame templates called the second header byte a
vertical offset, where the composer doubles it into the mirror width for
an actor facing the other way, and said the actor's state always picks
one of a frame's three alternatives, where the low two bits of `$92`
pick one or none; the wall template left out the script command byte
that follows a length with bit 0 set; the exit thresholds' template
missed that byte 0 belongs to no area and that the closing `$FF` is
compared too; the pitch-list template named the wrong instruction as the
table's reader; the unpacked images' template said two extra-sprite
kinds use them, which no area's enemy has. Central Park's comments,
carried to the same routines in every level, misread the sprite blitter
(it overwrites the sprite, and `$F1` is the mirror flag), the routine
placing a part (which does not keep A), the enemy's steering, the
dissolve (one random mask and one random offset a pass, over the sprite
buffers), the routine setting up a level's status (which builds no
scene), a negative height change (which wraps), the timing of the
player's actions, where two no-op handlers return to, and a register
list that left out `$6D`; a Basement note said several walls carry a
command that one wall carries. All 19 were corrected, each with every
comment that said the same: 1,109 comments changed in all.

Seed 16184, the maintainer's check (air): 60 comments from the same
11,351, spread over the parts by their size, checked against the bytes
by a fresh agent on claude-opus-5-5[1m]. 10 of the 60 were wrong in a
detail: 17 % (95 % interval 9 % to 28 %). The projectile launcher was
said to set a speed and an owner, where it stores a lifetime and a kind
and always launches the player's slot; a byte of a tune's arpeggio
pointers was called a list of its own, where the low and high tables
overlap by a byte; the intro tune's order list was said to hold 41
patterns and run 1,601 ticks, where it holds 40 and runs 2,064; the
per-area store of enemy energy at `$3F92` was called a status-panel
cell; the projectiles' scenery test was said to read the collision map,
where it tests the bytes of the drawn sprite; a sweep said to change a
voice's frequency changes its pulse width, or the filter's cut-off; a
vibrato setting's table offset left out that the byte is halved first;
`$74` was called a target, where it is the actor's height, which `$EF`
freezes; a table's comment named the wrong routine after it in The
Final Battle; and a sprite list was said to serve the wrong enemy kinds.
All ten were corrected, each with every comment that said the same.
Since more than 2 of the 60 were wrong, every comment was then audited.

The audit (air): fresh agents on claude-opus-5-5[1m] checked every
comment against the bytes, in seventeen ranges, and every claim in the
facts files. The 1,428 comments carried unchanged from Central Park to
the later levels stand with the Central Park comment they copy, and each
copy's calls and constants were compared with Central Park's: about
sixty that differed were rewritten for their level and checked again.
Of the 1,942 items read (a template's comments counted once and checked
through its instances), 382 were wrong in a detail, and 66 of the 355
claims in the facts files. What was wrong most often: counts given in
ticks that are in steps of the tempo or of an animation; callers and
readers named wrongly or left out; comparisons read the wrong way round
or off by one; an exit's `$FF` called "none", where it ends the level;
Central Park's description kept where a level's code differs; and the
end of the engine's interrupt, `$1F52-$1F6B`, called the game's, where
it is the crack's trainer. All were corrected, each with every comment
that said the same: 2,257 comments differ from the listing the seed
16184 sample was drawn from, and 70 were written new.

Seed 25956, the maintainer's second sample (air): 60 comments from the
9,970 that are not unchanged copies, spread over the parts by their
size, checked against the bytes by a fresh agent on claude-opus-5-5[1m]
that wrote and audited none of them. 1 of the 60 was wrong in a detail:
1.7 % (95 % interval 0.3 % to 8.9 %), within the mark of 2. The
condition lists' template called the second byte of an entry the
smallest depth at which the actor is tested against the picture, where
it is the largest. The audit had found it and corrected only the
six lists it was shown; the other 66 were corrected now. A search for
other corrections that had stopped short found twelve more comments in
The Mansion, The Final Battle and The Office, and they were corrected
too.

## Live tests

- The intro's hidden credits: holding L on the logo starts a scroller
  across the badge (credits state `$3D` = `$80`); 803 characters came in
  3,210 frames, one every fourth frame, and the logo stayed up while it
  ran. A screenshot shows the text between the badge's S and 3.
- The intro's fire: port 2 fire held for 100 frames on the logo's first
  showing did not end it (`$0B85` not reached); with `$4C` set to 1, port
  2 fire and the second button each did.
- The intro's scenes: the temple by frame 505, the city by 1,535, the
  logo again by 1,790, timed with checkpoints in steps of five frames.
- The hidden level skip in Central Park: after turning to heading 1, the
  sequence above with the second button held counted `$BF` from 0 to 17
  and then set `$02AF` to `$FF`; the next-level question came up. Facing
  heading 3, the same input reset `$BF` on every pass.
- The second button: with weapons 1, 2 and 4 given to the player, four
  presses selected weapons 1, 2, 4 and 0; with items 7 and 9 given, three
  presses of both buttons selected items 7, 9 and 0.
- The tick and the clock: in 500 frames of Central Park, the CIA interrupt
  came 505 times and the raster interrupt 500 times; the clock moved ten
  seconds and the tune was played on every frame.

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### discoveries.html

- The page's recogniser is a port of the check at `$95AB`-`$95D5`; `test_discoveries.js` runs it and the game's code on the kit's 6502 side by side on 20,000 joystick readings, random and with the sequence among them, and they agree on every one.
- `test_discoveries.js` runs the port and the intro's routines side by side through the whole text, and the strip agrees in every frame.
- The leftover routine at `$6000`, run in the page on the kit's 6502 over the engine and the title load, up to its wait for the fire button at `$606B`, and drawn by the site's renderer.
- `test_discoveries.js` runs it the same way and checks that it reaches the wait with the text drawn, its interrupt vector set to `$60A0`, and an `RTI` at `$4002`.

### how-it-works.html

- The picture beside them is the panel's USING box, drawn by the level's own `DrawUiImageRecord` (`$B411`) on the kit's 6502 into the frame of section 03.
- `test_index.js` holds each port against the game's routine in all seven levels: every stick direction and heading with every weapon, each of the player's 36 animations record by record, every frame they show with each weapon, and 41,520 placings of the two fighters in each level.
- Each area is drawn by the level's own renderer on the kit's 6502, with the objects not yet taken (`DrawInactiveObject`), as in section 04.
- One frame of Central Park, recorded in the emulator and drawn here by the site's renderer from the bitmap at $2000, the screen colours at $0400, colour RAM and the sprites.
- All 104,448 pixels of the drawing match the emulator's own picture of the frame; the game changes none of the video chip's registers while the frame is drawn.
- The level's own renderer runs on the kit's 6502 in the page and stops at each call of `RenderUiSceneRecord` (`$8B49` in Central Park), which draws one picture.
- Each card is drawn in the page by the level's own DrawTitleCard ($4E00 in every first load) on the kit's 6502, over the engine's memory.
- In all seven levels every pixel of the play window matches the emulator's picture with the card on show, and for Central Park, the card a new game opens with, so does every pixel of the screen; `test_index.js` keeps a fingerprint of each.
- The unpacker on this page is ported from `DecodeSpriteMaskRle63` (`$BF3F`); `test_index.js` unpacks all 242 with the port and with the game's routine on the kit's 6502, and they agree in every byte.
- `test_index.js` runs the port and the game's routine on the kit's 6502 over 4,378 pairs of times, every boundary and wrap of the counter among them, and the spiral port against the engine's code for every energy, counting up and counting down; they agree on every one.
- The code comes from the engine's clock by a port of CopyClockToCode ($B9B2 in The Basement); `test_index.js` runs the port and the game's routine on the kit's 6502 for all 3,600 minutes and seconds, and they give the same code for every one.

### sound.html

- Each button runs the tune's own player on the kit's 6502 in the page and plays what it writes to the sound chip through a model of the SID.
- `test_music.js` checks every write of 6,000 frames of each tune against the same player run on the kit's simulator over the listing.

### levels.html

- Each picture is the game's own code run on the kit's 6502 in the page: the engine's routine at $140E clears the play window, then the level's `RenderSceneForRoomInA` draws the area's scene from the level's scene file.
- The area each level's snapshot was taken in matches the emulator's picture of it, all 34,560 pixels of the play window, in all seven levels.
