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
| 16 fragments of the Fireblade to find; the panel builds a picture of the blade as they are collected | open | panel `$FF01`; count `$664E` |
| Self-mapping: only the parts of the Undercity Hiro has visited are drawn; hidden rooms and passages | open | visited bits `$6D00`-`$6EFF` |
| Score (eight digits), lives (two digits), shown on the panel | live | `$6656` score, `$664D` lives |
| Vitality meter; losing it loses a life, resets the power-ups and drops the weapon (not during a boss fight); 2 seconds of invulnerability after | open | |
| Weapon indicator with a bullet meter beside it; out of bullets returns Hiro to his fists | open | `$664B` |
| EXTRA and BONUS letters: EXTRA spelled gives a life, BONUS gives 10,000 points | open | |
| Combat power meter: hold fire to charge; punch in the first quarter, high kick in the second and third, low sweeping kick in the last | open | `$6644`, `$6645` |
| Seven weapons: Blade, Scorchball, Dart, Spinblade, Needle bolts, Trispike, Fireblade, each using the power meter differently | open | |
| Bonuses: smashing a brick or flask 10; gems 50, 100, 200, 400, 700; flask 700; orbs 1,000, 2,000, 5,000 that break on the floor unless caught | open | |
| Weapon shields (one per weapon and a fist shield); bullet shield (or 50 points when fighting by hand) | open | |
| Power-up shield (up to 8), speed-up shield (up to 3); hitting either turns it into its reset shield; reset shields 400 points | open | |
| Vitality replenish; invulnerability for sixteen seconds with an orbiting ball of energy | open | |
| Fragment 10,000 points, 50,000 more for the whole blade; Hiro then switches to the Fireblade | open | |
| Hazards worth nothing: flames, floor spikes that sense Hiro, blackballs | open | |
| Enemies: Spikelice 50, Cybats 100, Mansnakes 100, Spidorbs 100, Crestheds 200, Reptilons 250, Scorpoids 250, Flamehogs 300, Kobras 300, Striders 300, Razorbs 350 | open | |
| Bosses at 5,000: Giant Spikelouse, Giant Scorpoid, Giant Cybat, Giant Roborganism | open | |
| Havok, 50,000, only the Fireblade defeats him; 20,000 for each life left at the end | open | ending text near `$8300` |
| Run, jump (longer with a run-up), climb ladders up and down | open | |
| P pauses; holding fire and pressing P quits | open | pause flag `$664C` |
| Music or sound effects chosen with left and right on the title | live | title loop `$5C4D`, note icon |
| High-score table, ten entries, with name entry | open | `$8100` table |

## Beyond the documentation

Found in the code, not in the manual.

- A name typed into the high-score table is compared with `SLOPPY` at the
  next new game (`$5C68`); when it matches, holding 1, 2, 3 or 4 as the
  game starts puts Hiro somewhere other than the first screen (`$5C93`).
  **traced**
- The tape carries the 128's sound driver in bank 4; on a 48K the sound
  comes from the beeper (`$853F` is the 128's interrupt sound). **traced**

## Open questions

- Does the Spectrum have all seven weapons and every bonus the booklet
  lists? The booklet covers three machines.
- What decides where a brick or flask hides a bonus, and what it is?
- Which of the four bosses are on the Spectrum, and where?
- What does the score table do with the SLOPPY entry once typed?
