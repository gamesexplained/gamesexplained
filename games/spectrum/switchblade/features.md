# Switchblade — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- Gremlin's instruction booklet, one for every format in four languages
  (Spectrum, Amstrad CPC and C64 in one text), Spectrum Computing's
  `Switchblade(MULTI-LANG).pdf`,
  https://spectrumcomputing.co.uk/zxdb/sinclair/entries/0005089/Switchblade(MULTI-LANG).pdf,
  read 12 December 2026. The booklet is written for all three machines, so
  each row below says what the Spectrum code does.
- World of Spectrum's entry,
  https://worldofspectrum.org/archive/software/games/switchblade-gremlin-graphics-software-ltd,
  read 12 December 2026: the inlay (front and back), three fan maps (the
  whole Undercity and two of its levels), the in-game screen, credits
  (Ben Daglish for the music, Jeff Calder), controls (Cursor, Interface 2,
  Kempston).
- Wikipedia, https://en.wikipedia.org/wiki/Switchblade_(video_game), read
  12 December 2026: Simon Phipps' Atari ST original (Core Design, 1989),
  the ports, and the magazines' scores.
- The game's own screens and stored text: the joystick menu, the title,
  the four story pictures and their captions, the high-score table, the
  ending text.

## Features

| Feature | Status | Where |
|---|---|---|
| Choice of controls at start: Joystick 1 (Interface 2 left), Joystick 2 (Interface 2 right), Kempston, Protek or Cursor | live | start-up menu `$6A7B`, patches `$84CA`, `$850C`-`$8528`, copies the reader to `$8529` |
| 16 fragments of the Fireblade to find; the panel builds a picture of the blade as they are collected | confirmed | `blade_piece` `$9908` counts them at `$664E`; `panel_fragments` `$FF3C` prints six characters for each count from `blade_strings` `$7F1D`; the sixteenth reached in lockstep (`port/test/forced.js`, last-blade) |
| Self-mapping: only the parts of the Undercity Hiro has visited are drawn; hidden rooms and passages | confirmed | a room's cells belong to areas (`$6700` bits 2-7); `hide_unseen` `$8852` blacks out unlit areas, `area_visible` `$A569` lights the area ahead of Hiro; lit bits per room at `$6D00`-`$6EFF` |
| Score (eight digits), lives (two digits), shown on the panel | live | `$6653`-`$6656` score (BCD), `$664D` lives |
| Vitality meter; losing it loses a life, resets the power-ups and drops the weapon (not during a boss fight); 2 seconds of invulnerability after | confirmed | `lose_energy` `$9615`: the start values come back, ten bytes (energy, meter, throws and weapon), or seven while a Medusa-type is out in the room (`$9A59`), so the weapon stays in a boss fight; the shield lasts `$AA` frames, 3.4 seconds |
| Weapon indicator with a bullet meter beside it; out of bullets returns Hiro to his fists | confirmed | `panel_weapon` `$FF01`: the bar from `$6649`; at none, `set_weapon` from `$5DF8` (the fists) |
| EXTRA and BONUS letters: EXTRA spelled gives a life, BONUS gives 10,000 points | confirmed | `letter` `$9997`: EXTRA a life and message 1, BONUS `$C2` (10,000) and message 2; both reached in lockstep (forced.js, last-extra and last-bonus) |
| Combat power meter: hold fire to charge; punch in the first quarter, high kick in the second and third, low sweeping kick in the last | confirmed | `frame_timers` `$8472`: the meter `$6645` charges by `$6644` to `$20`; let go, a punch below 9, a high kick below `$19`, a sweep above |
| Seven weapons: Blade, Scorchball, Dart, Spinblade, Needle bolts, Trispike, Fireblade, each using the power meter differently | traced | seven thrown types `$40`-`$46` (`weapon_templates`); `hiro_attack` `$926E` gives the shuriken (`$42`) the meter x 4, `$43` the meter by eighths, `$44` the move; which name is which type is not checked |
| Bonuses: smashing a brick or flask 10; gems 50, 100, 200, 400, 700; flask 700; orbs 1,000, 2,000, 5,000 that break on the floor unless caught | traced | `points_table` `$5D82`: `$CE` 10 for a block broken; the things' points from their templates (`reward` `$98B6`, types below 7); orbs are creature kinds `$20`-`$22`, drawn as frames 151-153 of set 0, the tiles' set (`thing_template` `$65B8`) |
| Weapon shields (one per weapon and a fist shield); bullet shield (or 50 points when fighting by hand) | confirmed | `reward`: `$11`-`$17` a weapon; `$1B` 16 more throws, or 50 points (`$82`) with bare hands |
| Power-up shield (up to 8), speed-up shield (up to 3); hitting either turns it into its reset shield; reset shields 400 points | confirmed | `reward`: `$19` the meter's least up 2 to `$10` (eight steps), `$1A` its rate up 1 to 3; `hit_one` `$970A` turns a struck `$19` or `$1A` into another type (`$5ED6`, `$5EDA`); `$1C` and `$1D` reset, `$8E` (400 points) |
| Vitality replenish; invulnerability for sixteen seconds with an orbiting ball of energy | confirmed | `reward`: `$1E` energy to `$20`; `$1F` the shield (type `$48`) for `$355` frames, 17 seconds |
| Fragment 10,000 points, 50,000 more for the whole blade; Hiro then switches to the Fireblade | confirmed | `blade_piece` `$9908`: `$C2` each, `$C6` at the sixteenth, then `set_weapon` |
| Hazards worth nothing: flames, floor spikes that sense Hiro, blackballs | traced | creature types with no points: `$2A` (the door), `$32`, `$33`, `$35`, `$36`, `$3E`, `$3F` (the Graphics tab draws each); `trap` `$93A8` and `lurk` `$9390` wait for Hiro to come near; which booklet hazard is which type is not checked. `hiro_touch` `$9801`: types `$37`-`$3D`, which carry points, catch and hold Hiro (`held_touch`); `$3E` and `$3F` do nothing when touched |
| Enemies: Spikelice 50, Cybats 100, Mansnakes 100, Spidorbs 100, Crestheds 200, Reptilons 250, Scorpoids 250, Flamehogs 300, Kobras 300, Striders 300, Razorbs 350 | traced | the points are a creature template's `$0B`, an entry of `points_table` (50 to 350 among them); which name is which type is not checked |
| Bosses at 5,000: Giant Spikelouse, Giant Scorpoid, Giant Cybat, Giant Roborganism | confirmed | the Medusa-types `$26`-`$29` (frame set 2), each `$BE` (5,000); three guard the doors of rooms `$27`, `$3A` and `$5D` (`enemy_dies` `$97A8`, `door_clear`) |
| Havok, 50,000, only the Fireblade defeats him; 20,000 for each life left at the end | differs | Havok is type `$25`, energy `$2A`, worth `$C6` (50,000), and each life left `$CA` (20,000) (`enemy_dies`); `hit_one` takes no energy from a Medusa-type for Hiro's own blows, but any thrown weapon wears it down by its power, the Fireblade or another |
| Run, jump (longer with a run-up), climb ladders up and down | confirmed | `jump_start` `$9023` (the jump by the run-up at `$24`), `climb_start` `$906C`, `climb_move` `$9C4A`; climbing in five rooms in lockstep (forced.js) |
| P pauses; holding fire and pressing P quits | confirmed | `pause` `$6682` |
| Music or sound effects chosen with left and right on the title | live | `title_music_toggle` `$859E`, `$8455` |
| High-score table, ten entries, with name entry | confirmed | `score_table` `$8119`, `hiscore` `$A806`, `name_entry` `$A861`; reached in lockstep (forced.js, over-key) |

## Beyond the documentation

Found in the code, not in the manual.

- A name in the high-score table equal to `SLOPPY` (`$8214`) is looked
  for at the next new game (`cheat_name_scan`, `$5C68`); when it is there,
  holding 1, 2, 3 or 4 as the game starts puts Hiro in room 40, 66, 113
  or 114 instead of room 4 (`$5C93`). **confirmed** (forced.js, over-key
  with key 3, over-nokey)
- The tape carries the 128's sound driver in bank 4; on a 48K the sound
  comes from the beeper, and the story is shown once at the start rather
  than before every game. **traced**
- Six doors are listed (`$76D2`), one of them for room `$88`, which the
  map does not have. **traced**

## Open questions

- Which of the booklet's names belongs to which creature type, weapon
  and bonus.
- What a door in room `$08`, which no Medusa-type guards, does in play.
