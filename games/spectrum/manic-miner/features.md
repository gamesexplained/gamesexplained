# Manic Miner — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- Wikipedia, "Manic Miner", https://en.wikipedia.org/wiki/Manic_Miner, read 12 December 2026
- World of Spectrum, the game's entry and its inlay text (`ManicMiner.txt`) and history
  notes (`ManicMiner_historical.txt`), https://worldofspectrum.org/archive/software/games/manic-miner-bug-byte-software-ltd, read 12 December 2026
- The title screen's own scrolling message (`$9D00`)

## Features

| Feature | Status | Where |
|---|---|---|
| 20 caverns, played in order; finishing the last returns to the first | live | `NXSHEET` `$9028` |
| Collect every flashing item, then reach the portal | live | `draw_items` `$8F63`, `check_portal` `$8FC5` |
| Air runs out: a life is lost | confirmed | `decrease_air` `$8A3C`, `air_tick` `$87EB` |
| Leftover air counted into the score at the portal | live | `air_bonus` `$90B4` |
| Three lives; an extra life every 10,000 points | live | `NOMEN` `$8457`, `carry_digit` `$90EA` |
| Keys: Q to P left and right (alternate keys), bottom row to jump | live | `on_floor` `$8BDD`, `check_jump` `$8C57` |
| Kempston joystick | traced (no interface attached in the emulator; the reads are at `$861C`, `$8C2A`, `$8C72`, `$8878`, `$933D`) | `kempston_check` `$861C` |
| A to G pause | live | `check_pause` `$8801` |
| H to L tune on and off (ENTER too) | live | `check_music` `$881D` |
| CAPS SHIFT and SPACE quit to the title | confirmed | `check_break` `$87F1` |
| Crumbling floors, conveyors, poisonous plants and spiky bushes (nasties) | confirmed | `crumble` `$8BBA`, `on_floor`, `check_cells` `$923A` |
| Falling too far kills Willy | confirmed | `on_floor` `$8BDD` |
| Eugene guards the portal in Eugene's Lair once the items are taken | live | `eugene` `$8DF8` |
| Kong Beast: two switches open a wall and drop him | live | `kong_beast` `$9135` |
| Skylabs fall and crash | confirmed | `skylabs` `$8E75` |
| Solar beam drains air | confirmed | `solar_beam` `$8D73` |
| Demo mode after the title scroll, every cavern in turn | live | `start_demo` `$867F`, `NONOTE4` `$885F` |
| Title tune (The Blue Danube) with a lit piano keyboard | live | `play_tune` `$92DC` |
| In-game tune (In the Hall of the Mountain King) | live | `play_note` `$8836` |
| Cheat code 6031769, then 6 with 1-5 to pick a cavern | live | `CKCHEAT` `$88A8`, `NODEM1` `$8884` |
| Game over: the boot comes down on Willy | live | `FEET` `$8963` |
| The ending: Willy home, with a swordfish | live | `swordfish` `$903E` |
| High score kept between games | confirmed | `ENDGAM` `$8944` |
| POKE 35136,0 for infinite lives (history notes) | live: `$8940` is the `DEC (HL)` that takes a life; three deaths with it poked left the lives at 2 | `MANDEAD` `$88FF` |

## Beyond the documentation

Found in the code, not in the manual.

- 192 lines of Matthew Smith's assembler source left in the game at `$934C`-`$9CFF`, with his
  labels; the code they assembled to is `$8855`-`$89F3`. More source (the title tune's `DB`
  lines) sits in the cavern buffer at `$8000` until the first cavern overwrites it.
- Leftover records past the end markers: two items in The Bank, one in The Sixteenth Cavern,
  three of The Endorian Forest's guardians in Skylab Landing Bay's table (`facts.md`).
- The swordfish, the plinth and the boot are kept in spare bytes of the first three caverns.
- The right switch in the Kong caverns does nothing until the left one is flipped.
- Willy walks off a ledge safely from 4 cells up, but after a jump a drop of 3 cells below the
  take-off point kills him: the two falls start counting from different numbers.
- The game is about 9 % faster with the in-game tune off (*live* timing).
- On the title screen Willy turns to and fro (frames 0, 2, 4 and 6).
- `draw_cavern`'s tile search runs over the tiles' pixel bytes as well as their colours.
- A tune switched off stays off for the next game.

## Open questions

- Is the safe-drop asymmetry (4 cells walking off, 2 after a jump) reachable as a trap in a
  cavern, and does any cavern's layout need the longer drop? To test in the Play port.
