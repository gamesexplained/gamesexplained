# Fist II: The Legend Continues — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The contributor allowed looking the game up online. On 30 September
  2026 this session's network refused every game site it tried
  (archive.org's copy of the Mindscape manual, Lemon64, CSDb, GameFAQs,
  C64 Online, the FRGCB blog). What is below comes from web search result
  summaries of those pages, read the same day: leads, weaker than a page.
- The C64 manual, Lemon64's docs image, given by the contributor on
  1 October 2026 and read in full: story, enemies, Chi, meditation,
  trigrams, controls, Tournament and credits. It replaces the summaries
  below wherever they differ.
- Search summaries of archive.org ("Fist: The Legend Continues",
  Mindscape manual text), Lemon64 and the FRGCB blog: developed by Beam
  Software, published by Melbourne House (UK) and Mindscape (US), 1986.
- Wikipedia's "Beam Software" article, read 1 October 2026: a Melbourne
  studio working for Melbourne House; its 1980s list includes The Hobbit,
  Sherlock, The Way of the Exploding Fist (Gregg Barnett, 1985), Rock'n
  Wrestle (1986), Shadows of Mordor (1987) and Samurai Warrior (1988),
  each released on the C64. The Overview's list of Beam's other games
  comes from here.
  Programming Gregg Barnett, music Neil Brennan, graphics Russel Comte and
  Greg Holland. The Warlord rules from a volcanic stronghold; the Fist
  Masters hid their secrets on scrolls and built shrines and temples for
  meditation. Find eight scrolls and bring each to its meditation chamber;
  the scrolls' power opens the way to the volcano. The life bar refills
  slowly outside fights; meditation rooms refill it and are respawn
  points. The C64 cassette's second side held a "Combat Practice
  Program".
- The same summaries on the controls: left and right walk; fire with a
  direction back turns round; up evades a sweep and climbs stairs; down
  ducks or climbs down; without fire, up-forward is a high punch and
  down-forward a jab; with fire: up a flying kick, up-forward a high kick,
  up-back a back kick, forward a mid kick, down-forward a low kick, down
  a sweep, down-back a rear sweep; a roundhouse kick.
- The game's own screens: the menu (Training, Adventure), the title.

## Features

| Feature | Status | Where |
|---|---|---|
| Two modes on the disk: Training and Adventure | live (menu) | `LL` at `$9800` |
| A large scrolling world of screens and areas | live (jungle, stone wall); 123 screens, 48 areas | `$4A71`, `$4AEC` |
| Walk left and right | live | move map `$33C3` |
| Turn round with fire and back | traced | `$33C3` |
| Up: evade, climb stairs; down: duck, climb down | traced | `$33C3`, `$33E3` |
| Punches and kicks by joystick position, with and without fire | confirmed (flying kick, sweep live) | `$33C3`, move scripts `$AF46` |
| Opponents fought one to one, with attack combinations | confirmed (one fought live) | `$2E0E`-`$32F8` |
| Dogs and other hazards | traced: hazard objects cost 2 or 10 energy and can be knocked away | `$2A57`, `$2BB4` |
| A life bar that refills slowly | confirmed (47 at the start live; +1 every 128 frames traced) | `$2D14` |
| Eight scrolls to collect | traced | flags `$0405`-`$040C` |
| Meditation chambers: refill, respawn point, progress kept | traced: rooms `$44`-`$4B`; meditation raises the maximum by beaten opponents; respawn in the last chamber | `$396F`, `$2D33` |
| Lives | live: 1 at the start; traced: +1 per scroll delivered | `$2D32` |
| Puzzles around scrolls and shrines | traced in part: area 5 drains the hero unless scroll 8 is delivered | `$2CE4` |
| The Warlord in the volcano | open: the fights in the volcano rooms were switched off; the ending scene that follows, room `$7A`, was played live on the page machine by falling through the holes of rooms 62 and 63 (Solution tab, The ending) | `$218C`, `$2DB5` |
| Score and high score | confirmed (score rises on a hit, live) | `$CC01`, `$CC21` |
| Music, three tunes by zone | confirmed (tune 3 in the jungle) | `$F400` |
| Sampled sound effects | traced | `$3D8B`, `$3DB8` |
| RESTORE pauses | live | `$3C23` |
| F5 restarts | traced | `$2444` |
| Training / combat practice mode | confirmed: a separate load, analysed as the part `training` (below) | `LOADIT`, `parts/training` |

## Training

The part `training`; addresses are that part's (`parts/training/facts.md`).

| Feature | Status | Where |
|---|---|---|
| One player against the computer: beat each opponent twice to go up a dan | traced | `one_player_game` `$1E45`, `wins_needed` `$D1` |
| Ranks NOVICE, then 1ST to 10TH DAN; endless past 10TH DAN | traced | `show_rank` `$2436`, `one_player_endless` `$1EFE` |
| Two players: "eight sixty-second rounds, two in each of four locations" (manual) | **differs**: four rounds of 60 seconds, one in each location | `two_player_game` `$1DA6`, `$1DEF` |
| Points for every strike that connects | confirmed: a full point the move's hundreds, a half point half | `add_score` `$22A7`, `move_points` `$1297` |
| Points for the time left after a knockout | traced in a one-player game, 100 a second; a two-player knockdown scores the last hit again instead | `time_bonus` `$241A`, `two_player_bout` `$1E18` |
| Four locations, each with its own picture and colours | live (the temple); traced | `load_location` `$21C4`, pictures `$3CE2`-`$74FF` |
| A demonstration between games | traced | `demo` `$1F5D` |
| Keyboard play (F7) and joystick | traced | `read_keyboard` `$2AF8`, `read_joystick` `$2AB8` |
| Samples on and off (DEL) | traced | `read_function_keys` `$20F4`, `samples_off` `$EE` |
| RESTORE pauses | traced | `nmi` `$32C4`, `pause_flag` `$1166` |
| Music: a tune for the demonstration and each mode | traced; a fourth tune is never played | `music_update` `$09A5`, `tune` `$FF` |

## Beyond the documentation

- The game runs two tasks on two stacks: the scrolling is done by a
  background task that the interrupt switches to.
- Fighters are stored facing one way and mirrored as they are unpacked.
- The fighters' sprites are split down the screen in one of seven layouts.
- A second fighter on joystick port 1 is wired into the input routine.
- Training keeps the scoring of The Way of the Exploding Fist, half and
  whole point symbols, with nothing calling it (parts/training, `$1FEF`).
- Training's four samples lie in the bitmap under its one-colour floor, with
  a fifth sound beside them that nothing plays (parts/training, `$FCD3`).

## Open questions

In the adventure, the main game:

- Two AI combinations: `$31F2` stores into `$B4` without `,X`, so
  combination 8 sets up combination 5 in the hero's slot, which only
  `opponent_ai` reads, and only for a fighter with `$0454`,X set: never the
  hero (`$0454` = 0, `$0455` = 1, written nowhere).
- `$4A39` makes a negative step positive in place.
- Only voice 1 restarts its vibrato on a new note (`$F6F0`).
- 1,200 bytes at `$E910` have no reader found. The images at `$B746`-`$BEC5`
  are the fighters' heads, six for each graphics set, read through the
  pointer from `$26B9`/`$26BE` (`$26A9`, `$26AE`); the character set at `$E000`
  is scenery set 2's, chosen by `$0E40` = `$08` into `$D018` (`$3BFD`).
- An older build's start-up at `$C280`-`$C3BA` is never reached.
- How the port-1 second fighter would be switched on.

## Outside sources checked on 1 October 2026

- Magnus Andersson's GameFAQs walkthrough (final version, 30 May 2007;
  gamefaqs.gamespot.com/c64/571009-fist-the-legend-continues/faqs/48570),
  read through a fetch summary with quoted sentences. It collects every
  trigram "without using the "restore cheat"-trick at the waterfalls";
  numbers 39 enemies, the last two "Warlord 1" and "Warlord 2, glowing
  mask"; wolves "won't kill you, just drain your energy"; a trigram stops
  the "green radioactive (or poisionous, I don't know) chamber" draining
  energy (scroll 8, `$2CE4`, agrees); one gives night vision in the
  pitch-black place (scroll 7, `$10E5`, agrees); and "Fall down into the
  hole, and the game is completed". Checked against the tables: the
  volcano rooms 60, 61 and 63 each hold an opponent record, and the way
  on from 63 to the ending, room 122, is an exit of type 3 at column 69,
  which `scan_room_exits` treats as a hole (`$06E3`, as type 11): played
  live on the page machine, the hero walking over it falls into room 122,
  so the walkthrough's hole is right. Room 122 shows a jungle with the
  volcano and a flickering flame in the distance, and nothing else. The RESTORE key pauses the game (`$3C23`); how a pause would
  help at the waterfalls is open. The count of 39 has not been compared:
  the encounter table has 40 opponent records (flags bit 6 clear), and
  hordes add opponents beyond them.
- Mallo's review on The King of Grabs (19 January 2023, C64): developed
  by Beam, "mostly by the same people who made Fist One", published by
  Melbourne House in 1986, music by Neil Brennan; "bugs that make
  defeated enemies re-appear" (the code makes this deliberate, `$2820`);
  "no end game screen, and no title screen" (the Mindscape disk studied
  here shows a title picture while loading, and the ending is the final
  scene `$2DB5`; the review's copy is not named); a one-on-one tournament
  version "given away for free on side two".
- The Mindscape manual for the US release, *Fist: The Legend Continues*
  (gamesdatabase.org PDF, filed under Melbourne House; read through a fetch
  summary with short quotes, 1 October 2026). Copyright Beam Software,
  "From Melbourne House Publishers Ltd", Mindscape; no individual credits.
  It describes the disk's Training mode: one player "must defeat each
  opponent twice to advance to the next dan"; two players fight "eight
  sixty-second rounds, two in each of four locations"; points for every
  strike that connects and for time remaining after a knockout. It lists
  the trigrams in the same order as Lemon64's copy and adds that meditation
  "cures poison", and "underwater hazards" among the dangers. Neither of
  these two has been checked in the code.
- The pasted text guide ("FIST 2 the legend continues Commodore 64/128
  Guide to the entire game") is by the Lemon64 member exploding fist64,
  linked from lemon64.com/forum/viewtopic.php?t=67329 (2 March 2018) as a
  Google Drive document; the contributor confirmed the thread from a
  screenshot on 1 October 2026.
- Gamebox64's scans of the Melbourne House cassette manual (two leaflet
  pages and a supplementary sheet, MH 352/353; given by the contributor on
  2 October 2026, copies in the project files, not committed). The same
  text and credits as Lemon64's copy, plus: the tape loads with the
  "PAVLOVA" fast loader in about 3 minutes; RESTORE pauses and pressing it
  again restarts play; F5 "will terminate the game, and return you to demo
  mode" (the disk restarts instead, `$2444`); "you will be unable to smash
  through strong barriers ... with insufficient Chi" (the barrier test
  `$0A2E` reads no energy); a poisoned hero "will not regain Chi" until
  meditation cures him (no poison state found; regeneration `$2D14` tests
  none); Chi drains "underwater, and in poisonous gas chambers" (area 5,
  `$2CE4`); entering a temple, the hero walks to the shrine by himself, and
  fire ends the meditation; sweeps and somersaults are "restricted" in
  swamps and river currents; some opponents "will still pursue you even if
  you choose to run"; shoguns often follow "hordes of warrior guards"
  (hordes, `$27A1`); the main game is joystick only, in the rear port.
  The swamp, current and pursuit claims have not been checked in the code.

- Read 2 October 2026, given by the contributor: Super Chart Island's pages on Fist II and The Way of the Exploding Fist (Gallup number one for the week ending 18 October 1986, one week; the first game twelve weeks; C64 reviews in Commodore User, Your Commodore and Zzap!64; Barnett's "reskin" remark to Retro Gamer), C64.com's 2011 interview with Nigel Spencer (screen editor, packing the levels into memory) and Tsumea's interview with Gregg Barnett (joined Beam in 1982). Reviews in Computer & Video Games and Your Computer were left out because the version reviewed is not stated. Super Chart Island also reports a reviewer's complaint about the hero getting "stuck in a loop while the screen moves" and no death message; neither has been checked in the code.
- Remix64's interview with Neil Brennan (Neil Carr, 28 November 2020), given by the contributor on 2 October 2026: his working method with Fred Milgrom and a 4-track; it says nothing about Fist II itself.
- Helen Stuckey's PhD thesis (Flinders, 2016), given by the contributor on 2 October 2026: Bill McIntosh's trapdoor and nine warriors (trapdoor confirmed in room 76, `$0659`/`$0660`; warriors not found, no horde record in `$E609`); Barnett as Beam's Commodore expert; the Tsumea interview by Souri dated 2014. Its story of a hidden figure in Fist II's shrubbery is about the Spectrum version and was left out.
