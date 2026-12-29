# Rambo: First Blood Part II — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`
(`work/entry.vsf`, stopped at `$C006`).

## Build

Ocean's original disk, master date 4 December 1985 (track 18, sector 2),
protected by the XROM system of Tequila Sunrise, Belgium. The game is one
load that fills every page of RAM; nothing is loaded during play. The
game's own credits are in the heroes table's default names (`$B0F0`):
coding Tony, Dave, Bill and Martin; graphics Steve, Tony and Dave; music
and sound effects Martin (the tune data also holds "MUSIC BY MARTIN
GALWAY" at `$922B`); tape loader Bill.

## Memory layout

| Thing | Where |
|---|---|
| Zero page: object tables, multiplexer copies, scroll and map state, driver sequence pointers | `$02`-`$FF` (runtime; `game_init` clears `$03`-`$FF`) |
| Jump table used by the helicopter stage | `$0337`-`$0381` |
| Jungle engine: main loop, items, enemies, POWs, energy, messages | `$0382`-`$2832` |
| Mission message scripts | `$0579`-`$07A3` |
| Helicopter stage | `$3000`-`$38E1` |
| Score digit font (seven bytes a digit) | `$3980` |
| Screen (video bank 1) and sprite pointers | `$4000`-`$43FF` |
| Panel sprites (ENERGY, SCORE, the bar, the digits) | `$4400`-`$447F` (pointers `$10`, `$11`) |
| Sprite shapes | `$4480`-`$77FF` (pointers `$12`-`$DF`) |
| The jungle's character set, at the hand-over and in play; the front end's while a message or front-end page shows | `$7800`-`$7FFF` |
| Arc table of thrown shots | `$8000`-`$801B` |
| Music and effects driver | `$8100`-`$90B8`; tables `$90B9`-`$9290`; tune data `$92DA`-`$AFB3` |
| Heroes table: scores, names, order | `$B000`, `$B0F0`, `$B41A` |
| Front end: printer, attract pages, name entry, front-end interrupt | `$C000`-`$CFFF` |
| The front end's character set, swapped with `$7800` for messages (RAM under I/O) | `$D000`-`$D7FF` |
| Working map (rewritten every game) | `$E000`-`$E76F` |
| Clean map, 119 rows of 16 tiles, row 0 the south end | `$E770`-`$EEDF` |
| Tiles, 8 by 8 characters each, tiles 0-66 | `$EF00`-`$FFBF` |
| RAM vectors (NMI to an RTI, so RESTORE does nothing) | `$FFF8`-`$FFFF` |

## Conventions

- Objects are zero-page arrays indexed 0-13: Y `$45,x`, X low `$7D,x`
  with bit 8 in `$61,x`, sprite frame `$8B,x`, colour `$99,x`. Slots 0-4
  are enemies (state `$11E5`, type `$11EA`; slot 4 is the special object
  placed at map marker `$FD`), 5-8 the enemies' four bullets and 9-11
  Rambo's three shots, one table of seven (X in two-pixel units at
  `$82,x`, active flags `$1919`; the shots' type `$191D` is entries 4-6), 12 the item or the helicopter, 13
  Rambo, drawn as hardware sprite 0 by `irq_top`.
- The stick byte `$1D06`: bit 0 up, 1 down, 2 left, 3 right, 4 fire,
  set when pressed (`read_stick`, which ANDs both CIA 1 ports).
- The map row `$FE`/`$FF` is the row at the top of the screen and grows
  northward; `$F8` is the column; `$E3` and `$E4` are the fine scrolls.
- `$C000` (`print_text`, at `$C077`) takes the two bytes after its
  caller's JSR as the address of a printer script and returns past them;
  18 calls do so. Scripts are characters, or `$FF` and a command (0 end,
  1 move, 2 colour, 3 fill, 4 large letters, 5 normal).
- The music driver has one entry, `$8100`, with a command number in A
  (31 commands through `$836E`/`$838D`). Several commands enter runs of
  BIT instructions part way, the hidden `LDY #n` choosing a tune or an
  effect; those BITs mint false symbols in other parts of the program
  (`$03A0`, `$0FA0`, `$11A0`, `$17A0`, `$23A0`, `$0BA0`, `$09A0`,
  `$05A0`, `$06A0`, `$07A0`, `$47A0`).

## Timing

The game interrupt alternates two handlers (`irq_game`): the multiplexer
(`$22C5`), which reschedules itself down the screen, and the panel and
input handler (`$217C`) from line `$DB`. The main loop waits on two
counts the interrupt sets (`frame_wait`), so it runs at most once a
frame; how often it actually keeps up was not measured.

## Controls

Joystick in either port (`read_stick` ANDs `$DC00` and `$DC01`). Space
selects the previous owned weapon (`weapon_select_key`, key code `$3C`),
S toggles sound effects and the tune (`music_toggle_key`, `$0D`),
RUN/STOP pauses (`key_pause_toggle`, `$3F`). *Live:* the stick and fire
move through the front end and the name wheel.

## Mechanics

- **Left and right together** (*live*; stick value 12, from two joysticks or one).
  `rambo_anim_start` (`$12CD`) has entries for 0-10, so 12 reads `$46` from
  the code after it, and the frame list runs on into `$131E`: 54 wrong
  sprite pointers, some of them in the screen and the character set.
  The scroll cancels out unless both are held when `$E4` is 7: then
  `scroll_jungle` asks for a coarse scroll each way, `coarse_scroll_dispatch`
  (`$1D1B`) does only the west one, and `$E4` is back at 7. The map moves
  eight pixels west a pass until `rambo_ground_check` meets scenery.
- After a coarse scroll the next pass scrolls only in directions that were
  held during it (`scroll_mask_keep`).
- Energy `$0CC3` starts at `$30`; damage accumulates in `$0B` and drains
  one unit a frame (`energy_tick`). A walking enemy touching Rambo adds
  4, an enemy bullet 7, the gunship's shot 5; in the helicopter the fuel
  timer adds one unit each time it runs out, reloaded from `heli_fuel_rate`
  (`$3064`): 18 on the first flight, 200 once the gunship pursues, so the
  bar drains about eleven times more slowly with the gunship behind.
- Rambo carries weapons 0-2 at the start (`$19ED` = 7); items add bits.
- `item_kind` (`$0BC3`) is `$10`, `$08`, `$FF`, `$20` against `weapon_bits` 01 02 04 08 10 20: item 0 gives weapon 4 (the machine gun), item 1 weapon 3 (grenades), item 2 (shape `$D7`) no weapon but sets `$0AFF`, the unlimited spawn flag, and item 3 the helicopter stage and weapon 5 (the rocket launcher).
- `item_pickup_check` (`$0A73`) returns at once unless the selected weapon `zpa_0E` is 0, so items are picked up only with the knife selected.
- The seven entry zones are positions on the screen, not the map (`spawn_x_base`, `spawn_y_base`, `spawn_type`): the left and right edges at any height, the top edge anywhere across, and the four corners. The 49 holes soldiers climb out of are map characters `$93`.
- `heli_landing_check` (`$356E`) accepts characters `$1B`-`$1D` under the helicopter. Once `zpa_E6` is set by the first landing, a landing counts only when the map row's high byte (`$FF`) is 3 or more; it adds the stage's points and calls `jt_lose_life` with 4.
- Enemies come from seven entry zones (`$11EF`-`$120B`), limited by a
  spawn budget `$119B` that explosions, thrown weapons and a 1-in-200
  chance a frame raise; once `$0AFF` is set they spawn without limit.
- Enemies fire with a chance that grows going north (`bullet_fire`).
- Explosions damage the map tile under them through `$1241`.
- Item slot 3 starts the helicopter stage; its first landing puts Rambo
  back in the jungle (`heli_landing_check`), which unlocks the hut
  (`$0B00`). Opening the hut with weapon 0 frees ten POWs and makes the
  gunship pursue on the next flight; landing then from map row `$300`
  northward ends the game with message 4.
- The gunship needs five hits from the rocket: `gunship_hit_test` counts `$3127` down from 4 and downs it on the hit that finds 0.
- The input lock `$1CE4` is read by `read_stick` and `scroll_mask_heli`
  but only the two routines at `$07A4` and `$07AA` write it, and nothing
  calls them: in this build the lock is never set.

## Sprites

- The shapes are in video bank 1, pointer p at `$4000` + 64p. Every
  store to an object's picture (`$8B`-`$98`), Rambo's (`$D1`, `$D2`) or
  the panel's pointers puts a shape from a table or an immediate the
  Graphics tab reads; nine shapes are pointed at by nothing: `$21`,
  `$25` and `$D8`-`$DE`. `$22` is empty, the icon of a weapon not owned.
- Rambo is two sprites: the black high-resolution outline (sprite 0,
  from `$D2`) and a multicolour body four shapes on (object 13, colour
  10), a step every fourth frame (`rambo_animate`, `$1281`). The outline
  is copied from `$D1` once a pass of the main loop (`objects_snapshot`,
  `$1D61`), so on some frames the game shows it a step behind the body
  (964 of 10,049 frames in a run of the test).
- The six weapons' shot types are 4, 5, 6, 9, 3 and 8 (`$1AA0`) and
  their colours 11, 4, 3, 5, 0 and 14 (`$1AA6`). Weapon 0 spins through
  `$39`-`$40` and opens the hut: the knife. Weapons 1 and 2 share the
  arrow shapes (`$1AB7`); 1, purple, explodes on a hit (types 5 and 8 do,
  `shot_hit` `$158B`). Weapon 3 is thrown in an arc (`shot_arc`
  `$183D`): grenades. Weapon 4 fires black bullets and adds 5 to the
  spawn budget. Weapon 5 is the only one the helicopter fires
  (`heli_fire_rocket` `$3140`): the rocket launcher.
- `explosion_start` (`$18EC`) stores the picture before the colour and
  `fire_check` a new shot's colour before its picture, so an interrupt
  between the two shows a shot slot for one frame in the other's colour
  (7 of 13,586 shot frames in the test's run).
- Soldiers step every third frame in one of four colours (`$11E1`);
  only the marker's soldier is type 0, kneeling, a step every 21
  frames. A falling soldier is white, five shapes a step every fifth
  frame; a rising one brown (`$0DCE`).
- The helicopter is objects 12 and 4, twelve frames (`$3793`-`$37AB`);
  the gunship objects 5-8, twelve frames of four shapes from
  `gunship_frames` (`$3630`), `$83`-`$B2`. One sprite, Rambo's sprite 0,
  draws both rotors, the helicopter's and the gunship's by turns each
  frame (`heli_sprites_place`, `$3827`), each stepping every second call
  (`heli_anim_timers`, `$369C`).
- `test_graphics.js` checks all of this against the kit's machine: the
  jungle played at random for 20,000 frames with every weapon owned, and
  a flight of 8,500 frames with the gunship pursuing.

## Data tables

The tune table `$91E3` holds twelve tunes (three sequence pointers
each); the effect sequence tables are at `$9241`-`$929A`. `$B6FB`-`$BFFE`
holds data in the driver's sequence format that no pointer found here
reaches. Its two sets of three voice pointers at `$B700` and `$B709`, played with command 28, give a copy of tune 12 (every write the same over 12,000 frames) and a copy of tune 5 (the same for 5,955 frames, then voice 3 differs); `test_music.js` checks both buttons.

The jungle character set holds 156 characters at `$3A00`-`$3EDF` that no map tile uses: letters and digits in a stencil style (drawn on Discoveries from `reference/unused-glyphs.png`).

## Sound

Martin Galway's driver: three copies of one voice routine (`$870C`,
`$8A46`, `$8D82`), sequences of note-and-length pairs and command bytes
`$C0`-`$DC` (return, call, jump, repeat, instrument loads, transpose,
native code), arpeggios and four-segment slides, pulse sweeps, and a
master volume sweep.

The cassette's loading tune sets voice 1 to `$224B` when its Morse starts (`$3174`); its music sequences call `$2E2B` and `$2E31` through command `$D4` (at `$2CEA` and `$2CF1`), which set voice 1 to `$1B38` at call 819 and `$19B1` at call 1331 (`test_loading_tune.js`).

## Register census

The game writes the video chip's sprite, scroll, memory, interrupt,
colour and mode registers; the SID's voice, filter and volume registers;
CIA 1's ports (stick and keyboard), timer A low byte (the random seed
`$DC04`) and interrupt control; CIA 2's port A (`$DD00`, video bank 1)
and, in unused code at `$CF0D`, its time-of-day clock. It never touches
the sprite collision registers (`$D01E`, `$D01F`): collisions are boxes
worked out in software (`box_hit`, `heli_box_hit`).

## The listing's error rate

Sample, seed 20261102: 60 of the listing's 925 comments, drawn with
`sample.py` and checked by a fresh agent on claude-opus-5-5 that wrote
none of them. It found 18 wrong, all in a detail and none in what the
code is for: 30 % (95 % interval 20 % to 43 %), over the mark of 2 in 60,
and a lower bound, since a checker misses some. The wrong details were
mostly counts and ranges (the gunship takes five hits, not four; a
POW's step count; the rescue's state byte), a height table read as a
width, register and sprite numbers, which bytes a routine reads, and
two descriptions of scripts and characters ($106A prints no text; $5B is
the front-end font's space). All 18 were corrected, with every other
comment that said the same, and so were three beliefs found while the
sample was out: the seven bullet slots (four enemy bullets and Rambo's
three shots), the S key (it sets which voices the music may use) and the
driver's "fades" (repeating sounds). An audit of every comment is
recommended (TODO.md).

## Live tests

- *Live, 2 November 2026:* with the loader's first file open retried
  once, the game reaches its instructions about 75 seconds after the
  autostart and plays (`orientation.md`).
- *Live:* `$C006` is the first instruction run outside the loader's
  pages after the fast loader, with `$01` = `$37`.
- *Live, 28 December 2026, VICE 4.0.0, the Ocean disk:* left held, right
  added when `$E4` was 7: about 28 columns west in 50 frames, 4.5 pixels a
  frame, stopping at the scenery that stops a walk. At any other `$E4` Rambo
  flickers in place. One joystick in each port did the same.
- *Live, the same session:* in play `$D018` is `$0F` and the jungle's
  characters are at `$7800`.

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### discoveries.html

- The dash: `test_zip.js` runs the page's rules against the game's routines from the listing, pass by pass, and compares the wrong pictures. Its speed on the page is the one measured in VICE 4.0.0.
- This was read in the code and reproduced on the driver in `test_music.js`; it has not been checked by ear in the emulator.

### graphics.html

- The cassette's own bytes, recorded in VICE once the picture was in, and drawn as the video chip draws them.

### index.html and how-it-works.html

- The first instructions page and the start of play, from the emulator.
- The game's own driver (`$8100`-`$AFB3`, from the listing) runs on this page on the kit's 6502, once a frame, through a model of the SID with a 6581's filter.
- `test_music.js` beside this page runs the same commands on the whole listing and checks every write to the chip, frame by frame.
- The player runs the tune's own code and notes, as the cassette leaves them in memory, on the kit's 6502, once a frame as the cassette calls it.
- It was checked against the cassette loading in VICE: the sound chip's registers after each of the first 9,000 calls, three minutes of music, are the player's.
