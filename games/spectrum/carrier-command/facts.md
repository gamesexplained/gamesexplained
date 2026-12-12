# Carrier Command — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in `work/entry.sna`, the loader's hand-over to
$84D0 (`orientation.md`). *Lockstep* marks a fact the port holds to
against the game's own code in `port/test/lockstep.js`.

## Build

- Rainbird's 128K tape, TOSEC "Carrier Command (1989)(Rainbird)(128K)":
  a BASIC loader, a 512-byte machine-code loader at $8000 and seven
  headerless blocks, one per bank (banks 7, 6, 5, 4, 3, 2 from $C200,
  then 0). Bank 1 is loaded with nothing (`media.json`).
- The game runs on the 128's banks only: the loader writes port $7FFD,
  and the code calls into banks 0, 3, 4, 6 and 7 through the far call
  at $8A02.

## Memory layout

| Thing | Where |
|---|---|
| Screen (normal, bank 5) | $4000-$5AFF |
| Tables of squares (low, high), logarithms and their inverse | $5B00, $5C00, $5D00, $5E00, $5F00 |
| The 3D view's buffer, 24 bytes a row, 96 rows | $6000-$68FF |
| Sine table | $6D00 |
| Shape scratch page (corners, six bytes each) and the depth-sort tree | $7800, $7900 |
| Interrupt table (I = $83, every byte $85) | $8300-$8400 |
| Interrupt handler | $8585 |
| The game's start after the loader | $84D0 |
| Main loop | $8715 |
| Far call: CALL $8A02 followed by the bank and the address | $8A02 |
| The game's starting state, kept by setup (bank 3 $CFB6-$D7B5 copied here) | $B800 |
| The 24 things, 32 bytes each | $BD00-$BFFF |
| Islands' records, four bytes each | $BA00 |
| The carrier's eight systems' states, 0 to 100: superstructure, radar, turret, laser cannon, surface missiles, lift, engine, repair systems | $BB00-$BB07 |
| Their repair settings (2 high, 1 medium, 0 low) | $BB08-$BB0F |
| Countdowns in seconds (32 of them, low seven bits) | $BB10-$BB2F |
| Bank 0 at $C000 in play: the 3D view's code | $C000-$FFFF |

A thing's 32 bytes: +0 flags (bit 0 in use, bit 3 flies), +1 to +3 its x
and +6 to +8 its z (24 bits, low byte first), +4 and +5 its height, +9
its pitch, +$0A and +$0B its heading, +$0C its turning, +$0D its kind,
+$15 its speed, +$17 the speed wanted, +$19 its fittings and orders (bit
5: on a set course), +$1A its state, +$1B a count, +$1D its side, +$1E
its shields or fuel (`port/src/c-b6sim.js`). $BD00 is the island the
carrier is nearest, $BD20 our carrier, $BD40 and $BD60 the island's
defences, $BDA0 on the vehicles, drones, missiles, shells and debris.

Kinds (the table at $C7FC): 0 the island, 1 the carriers, 4 the island's
drone launcher, 8 debris, 9 and 14 vehicles on the carrier's deck, 10 a
Manta, 11 the enemy's aircraft, 12 a Walrus, 13 a shell, 15 a turret, 16
a missile, 17 a bomb, $12 a flare, $13 the pod that builds a command
centre, $14 a defence drone (`thing_new` $DA9A, its set-ups at $DAB2).

## Timing

- Interrupt mode 2, every interrupt to $8585, 50.02 a second (70,908
  T-states a frame on the 128, 311 lines of 228).
- The frame limiter (`frame_limit` $AC9E, called from the main loop at
  $8752) waits until the frame count
  at $B93B reaches 7 since the pass began; `wait_frame` ($A64F) then
  sets $B756 and waits for the interrupt to copy the finished view to
  the screen (bank 4 $D26A), which takes 65,000 to 77,000 T-states.
  The interrupt that falls due meanwhile is lost. *Live* and *lockstep*:
  a pass in play takes 9 frames on the 128, 10 or 11 in a busy view; 18
  moments of play gave 9.14 frames a pass on the machine and 9.05 on the
  page. So the game runs about 5.5 passes a second, where its limiter
  allows 7.15.
- The seconds ($A967, called at the end of every interrupt the game
  takes) step the countdowns at $BB10 once in 49 calls ($A97D). The
  128 takes about 44 interrupts a second in play, so the game's seconds
  run at 0.90 of real time there; with Fast CPU on the page they run at
  1.00 (*live* on the page, `test_fast.js clock`).
- Regions with the interrupts off: $84D0-$84E4, $888A-$888E,
  $8A57-$8A70, $8A81-$8AAF, $90E7-$90F2, $A680-$A686 (`clear_view`'s
  PUSHes), parts of bank 0 between $E4CA and $F536, bank 3 $C31B-$C321,
  bank 4 $D0C0-$D0E9 (the title tune) and $D1BF-$D1CB.

## Controls

- $B748 picks the controls: 0 Sinclair (6 left, 7 right, 8 down, 9 up,
  0 fire), 1 cursor, 2 Kempston mouse, 3 Kempston joystick, 4 the
  player's own keys (table $B710). The options screen (O on the title)
  sets it with keys 1 to 5; 0 opens the keys screen, where Y keeps the
  keys and N redefines nine: left, right, down, up, fire, control,
  faster, slower and stop.
- The keys for faster, slower and stop ($B71C, $B71E, $B720) change the
  set speed (+$17) of the vehicle in direct control: by 1 for the
  carrier, 2 for a Walrus, 4 for a Manta (`speed_keys` $9059); a vehicle
  on a set course (bit 5 of +$19) ignores them.
- On screens $0B and $0F and above, keys 1, 2 and 3 click the icons at
  x = 32, 56 and 80, y = 144.

## Graphics

- The 3D view is 192 by 96 pixels, drawn into the buffer at $6000 with
  filled polygons in dither patterns and lines, then copied to the
  screen by the interrupt (`c-b0poly.js`, `c-b0line.js`).
- Shapes are built from a box round each thing's middle and a short
  program of corner commands (`c-b0shape.js`, shapes at $D106 in bank 0).
- The sea is a row of dots every fourth row in the pattern at $E4E9,
  stepped by the speed and turned with the heading or roll (`sea` $E253).
- The panel uses four fonts in bank 4: a 6-pixel font, a 4-pixel one, an
  8-pixel one and that one doubled. The text renderer uses the
  undocumented SLL instruction (CB 33 at $DA2A).

## Mechanics

- Each pass the world's turn (`objects_turn` $C79C) moves every thing
  in use by its kind's routine and checks it against the others, then
  runs the islands' turn (bank 3 $C3F6) and bank 7's ($CB05); it runs
  once more for each pass counted at $B98E.
- The manual's word: bank 7 $C008 asks for PAGE, PARA and WORD; the word
  is named by the pointer at $C176 (bank 7); two wrong answers run an
  LDIR with BC = 0 from $4000 that clears all memory, the running code
  included, and the machine resets.
- The title tune plays from a busy loop with the interrupts off,
  368,680 turns of the player (about 1,880 frames, 37 seconds), unless
  a key stops it (`c-music.js`; *lockstep*, `port/test/boot.js music`).

## Data tables

- $C7FC: the kinds' routines. $DAB2: the set-ups of kinds from 8.
- $6D00: sine table, 256 entries; cosine read 64 entries on.
- $B800: the game's starting state.

## Sound

- AY effects through the interrupt's sound bytes $B9EA-$B9FD; the title
  tune on three AY channels, a tick every 1,340 + 140 × (AY writes)
  T-states, a plain turn 344 T-states on average (*live*, measured over
  the whole tune).

## The listing's error rate

A sample of 65 comments (seed 1212: 60 written by hand, 5 of the 145
generated far-call comments), checked on claude-opus-5-5 by an agent
that wrote none of them, found 19 wrong (29 %, 95 % interval 20 to 41 %);
every finding held when read against the code, and all 19 were
corrected, with the comments that repeated them. The worst cluster: the
carrier's damage screen in bank 3 ($C000, $C1C7) and its icons ($98DB)
had been read as an island map, and the carrier's eight systems at
$BB00-$BB07 as fuel and supplies. The sample is over the mark; an audit
of every comment is recommended, bank 3's economy first (the island
ownership bits in byte 2 of the $BC00 records: bit 0 ours, bit 1 the
enemy's).

## Live tests

- `port/test/lockstep.js`: every one of 137 saved states of play runs
  the port beside the game's own code, byte for byte, pass after pass.
- `port/test/boot.js`: from the loader's hand-over, the play, music,
  options, wrong-word and reset scripts run in step with the game.
- `test_play.js` and `test_fast.js` hold the published Play tab and its
  Fast CPU; `port/test/play-browser.js` and `port/test/fast-browser.js`
  drive it in Chromium.
