# Samurai Warrior — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources (all read on 15 December 2026):

- Zzap!64 issue 37, May 1988, pages 12-13: the review, a Sizzler, 91 % overall,
  by Gordon Houghton, Paul Glancey and Julian Rignall; scores and quotations
  read off the scan, https://archive.org/details/ZZap64Issue0371988May/page/n11/mode/1up
- Jack Yarwood, "How A Cult Comic About A Samurai Rabbit Became A Classic
  Commodore 64 Game", Time Extension, 24 December 2025 (Pauli Kidd and Doug
  Palmer interviewed): https://www.timeextension.com/features/how-a-cult-comic-about-a-samurai-rabbit-became-a-classic-commodore-64-game
- The Spectrum and Amstrad instructions, Firebird 1988 (the C64 inlay was not
  found online): https://spectrumcomputing.co.uk/zxdb/sinclair/entries/0004326/SamuraiWarrior(EN).pdf
  The keys and the joystick diagram there are for those machines.
- "Samurai Warrior: The Battles of Usagi Yojimbo", Hardcore Gaming 101, Audun
  Sørlie, 4 May 2017: https://www.hardcoregaming101.net/samurai-warrior-the-battles-of-usagi-yojimbo/
- "Retro Revisited: Samurai Warrior" (C64), Vintage is the New Old, Alec,
  15 March 2018: https://vitno.org/2018/03/15/beautifully-crafted-but-disappointingly-short-we-look-back-at-one-of-the-c64s-finest-samurai-warrior-the-battles-of-usagi-yojimbo-reviewed/
- Wikipedia, "Samurai Warrior: The Battles of Usagi Yojimbo": credits,
  publishers and the US release, https://en.wikipedia.org/wiki/Samurai_Warrior:_The_Battles_of_Usagi_Yojimbo
- C64-Wiki has no page for the game (checked 15 December 2026).
- The game's own screens: `reference/` holds the loading picture, the title,
  the practice area and one picture of each of areas 1 to 17, reached by
  setting the next-area byte `$AC` and the leave-area flag `$AE` from a
  snapshot in play (`work/scripts/areas.py`), then walking right.

## Features

| Feature | Status | Where |
|---|---|---|
| Title menu: F1 switches PRACTICE and GAME, F3 switches JOYSTICK and KEYBOARD, F7 starts | live | menu `$3BCB`, text `$169E` |
| A demonstration starts after a short wait at the title; a key or the stick returns to the menu | live | `$3BCB` (count `$DD`), demo input `$5195` |
| Practice: sword strokes on nine sheaves of wheat; finishing returns to the title (Zzap!64) | open | area 0 (`reference/practice.png`) |
| Two modes, peaceful and fighting; drawing or sheathing the sword switches them | live | control tables `$6A67` (peaceful) and `$6AA7` (fighting); drawing asks for sound 11 and then tune 6, sheathing sound 12 and then tune 1 (`test_music.js`) |
| The portrait at the top left shows the mode, as normal, angry and despairing faces (Zzap!64) | traced | `cmd_portrait` is given frames `$21`-`$24` only (Graphics `#portrait`) |
| Three strokes by the length of the press: parry (quick), side-swipe (longer), overhead cut (longest); the sword moves on release | confirmed | `$689D`, `fire_released` `$51FC`; strokes `$68F2`, `$6908`, `$692F` (`test_graphics.js`, `test_how.js`) |
| Jumps back, up and forward; turn; walk; run in fighting mode | open | |
| Bow (fire and down); must bow to higher status, should to equal status; an insulted lord sets his guards on Usagi | open | |
| A passer-by may speak after a bow: a clue or a saying at the top of the screen | live | messages `$605A`, words `$6172` |
| Ryo: money, 3 at the start; taken from defeated enemies | live (3 shown) | `$F1`, panel `$5FCD` |
| Food at an inn: bow, offer money, the innkeeper brings a meal, Usagi eats and recovers | traced | the meal's script calls `health_regain` (`$53BC`, 3 plus a random 0-3, at `$69A5`); not played live |
| Gambling: pay the gambler, win or lose ryo | live | `$6BF0`: +1 karma, then `cmd_if_random`: `cmd_ryo_up` or `cmd_pay`; eight bets from a cold start in area 7 (`test_discoveries.js`) |
| Alms to monks and beggars raise karma | traced | `cmd_karma_up` at `$75F2` (monks) and `$6BC9` (peasants) after a ryo is taken; not played live |
| Karma rises for good acts and falls for striking the helpless, hassling animals, killing priests | confirmed | 29 karma commands in the scripts (How it works `#karma`, `test_how.js`); the spider is an exception: striking it gives +2 (`$7892`) |
| Karma at zero: Usagi takes his own life (hara-kiri) and the game ends | live | `cmd_karma_down` gives Usagi event 15 (`$69AD`: message `$15`, then the game ends); two exceptions, the first stream and the child's thanks (Discoveries `#stream`, `#child`, `test_discoveries.js`) |
| Karma is carried forward to future lives | live | `karma_rebirth` (`$3CC7`): five bands of the last game's karma pick the first area and the starting karma (`work/scripts/rebirth.py`, facts.md) |
| A ten-unit energy bar each for the player and the enemy; falling down a hole empties it | live (bars) | `$5FE4` |
| Choices of path: under an entrance, up with fire takes the upper path or the doorway | traced | the area record's second exit `$AD` |
| Push-scrolling landscape; a junction or a new stage flicks to the next screen | live | scroller `$5976`, `$5E62` |
| The goal: rescue Lord Noriyuki from Lord Hikiji's men | traced | the child at the end of area 16 (type 38) thanks Usagi for saving it, +50 karma, and moves the game to area 17; the game never names Noriyuki |
| High-score table, "THE TOP FIVE", with names | traced | `$3D43`, table `$3D05` |
| Pause (F7 in play) and restart (F1 in play) | traced | `$38DC` |
| Music: a travelling tune, a fighting tune when the sword is drawn, more (three tracks, HG101) | live | tune 1 on the road, 6 in a fight, 4 for a death and the end; tunes 2 and 3 are never asked for (How it works `#music`, `test_music.js`) |
| Dying figures show a skull in a speech bubble; some are beheaded; the defeated fade away as ghosts | open | |
| Bandits disguised as peasants do not bow first, and attack when Usagi turns away (Vintage is the New Old) | open | |

## Beyond the documentation

Found in the code, not in the manual.

- The disk does not hold the game as files. The loader unpacks a picture of
  memory taken while the game sat at its title, and returns into it
  (`orientation.md`).
- The developers' own start-up is still in memory at `$0C00`: it loads eight
  files by name, `PIC.TITLE` and seven banks (`BNK1A`, `BNK2A`, `BNK2B`,
  `BNK3A`, `BNK3B`, `BNK4A`, `BNK4B`), and starts
  the game at `$3800` (`dev_boot_leftover`; Discoveries `#disk`).
- The attract demonstration replays recorded stick movements from `$FF70`,
  but the people Usagi meets act on the random numbers, so the demo plays
  out differently each time (seen in `work/shots/attract-*.png`).
- Eighteen areas, each a record of 28 bytes (`$78E5`/`$78F7`): seven layers
  of scenery, objects, the people who appear and where, a tile set, the
  colours, and two exits.
- Two sets of background tiles: one in place, the other kept in the RAM under
  the I/O chips, exchanged when an area needs the other (`$66FA`).
- The game's file on the disk is EORed with a key byte, `$7C`, that the
  drive builds by timing a track a copier cannot copy, track 38. A copy
  without that track would get another key, and the depacker would run on
  bytes that are not its program (`media.json`,
  GM1 and track 17).
- The disk also holds files no loader reads: the developers' boot code,
  the loading picture whole in a paint program's file, and an earlier
  viewer for it that waits for a key (`media.json`, tracks 19-22).
- Messages are stored as word numbers. A word can have alternatives, and one
  is picked at random each time.

- The second exit `$AD` is taken from the ground: Usagi's events 11 (a
  fork, `$6A10`) and 13 (a doorway, `$6A2E`) run a test routine and look
  for up on the stick (`cmd_call_test`, `cmd_if_controls`); area 16's
  second exit is taken by the child's `cmd_other_exit` (Maps `#road`).
- Extra meals raise health above the bar's ten units, as Vintage is the
  New Old says: `health_regain` has no cap, and the bar stays full (How it
  works `#fight`).
- A step into a stream costs 5 karma inside Usagi's event script and the
  order to atone is lost, at either stream; a ryo from a fallen figure at
  1 karma is heard and ends the game (Discoveries `#stream`).
- The child's script runs on after `cmd_other_exit` into its struck line,
  the order to atone; the area change in the same frame hides it. A
  player whose last karma goes on the last guard starts to atone and is
  saved by the child's exit (Discoveries `#child`).
- The demo and the practice ground clear the karma carried from the last
  game (Discoveries `#demo`).
- Each bet with the gambler adds a karma point, win or lose (Discoveries
  `#gamble`); 20 ryo or more print as 1 and a font character
  (`ryo_print`, Discoveries `#ryo`).
- While the road's tune plays at priority 4 on all three voices, a sound
  effect of priority 3 or less gets no voice (How it works `#sound`).

## Open questions

- What decides who bows first, and how the game tells a disguised bandit
  from a peasant?
- Does a parry protect Usagi from a blow, or only reach the figure as
  event 1?
- Which figures can `figures_spawn` pass over for good when all four
  figures are on screen?
