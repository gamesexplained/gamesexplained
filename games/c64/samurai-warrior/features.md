# Samurai Warrior — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources (all read on 15 December 2026):

- Zzap!64 issue 37, May 1988, pages 11-12: the review, 91 % overall. Read as
  the text layer of the scan, https://archive.org/details/ZZap64Issue0371988May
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
| Two modes, peaceful and fighting; drawing or sheathing the sword switches them | open | |
| The portrait at the top left shows the mode, as normal, angry and despairing faces (Zzap!64) | open | portrait sprites, script command `$4EA5` |
| Three strokes by the length of the press: parry (quick), side-swipe (longer), overhead cut (longest); the sword moves on release | open | |
| Jumps back, up and forward; turn; walk; run in fighting mode | open | |
| Bow (fire and down); must bow to higher status, should to equal status; an insulted lord sets his guards on Usagi | open | |
| A passer-by may speak after a bow: a clue or a saying at the top of the screen | live | messages `$605A`, words `$6172` |
| Ryo: money, 3 at the start; taken from defeated enemies | live (3 shown) | `$F1`, panel `$5FCD` |
| Food at an inn: bow, offer money, the innkeeper brings a meal, Usagi eats and recovers | open | |
| Gambling: pay the gambler, win or lose ryo | open | |
| Alms to monks and beggars raise karma | open | |
| Karma rises for good acts and falls for striking the helpless, hassling animals, killing priests | open | karma add `$3B41`, take `$3B55` |
| Karma at zero: Usagi takes his own life (hara-kiri) and the game ends | open | |
| Karma is carried forward to future lives | live | `karma_rebirth` (`$3CC7`): five bands of the last game's karma pick the first area and the starting karma (`work/scripts/rebirth.py`, facts.md) |
| A ten-unit energy bar each for the player and the enemy; falling down a hole empties it | live (bars) | `$5FE4` |
| Choices of path: under an entrance, up with fire takes the upper path or the doorway | traced | the area record's second exit `$AD` |
| Push-scrolling landscape; a junction or a new stage flicks to the next screen | live | scroller `$5976`, `$5E62` |
| The goal: rescue Lord Noriyuki from Lord Hikiji's men | open | |
| High-score table, "THE TOP FIVE", with names | traced | `$3D43`, table `$3D05` |
| Pause (F7 in play) and restart (F1 in play) | traced | `$38DC` |
| Music: a travelling tune, a fighting tune when the sword is drawn, more (three tracks, HG101) | open | play request `$5400`, driver `$E000` |
| Dying figures show a skull in a speech bubble; some are beheaded; the defeated fade away as ghosts | open | |
| Bandits disguised as peasants do not bow first, and attack when Usagi turns away (Vintage is the New Old) | open | |

## Beyond the documentation

Found in the code, not in the manual.

- The disk does not hold the game as files. The loader unpacks a picture of
  memory taken while the game sat at its title, and returns into it
  (`orientation.md`).
- The developers' own start-up is still in memory at `$0CA9`: it names the
  files `BNK2A` and `BNK2B`, and `PIC.TITLE` sits at `$0C1C`.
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

## Open questions

- What makes the second exit `$AD` the one taken?
- Can extra meals raise health above the bar's ten units (Vintage is the New
  Old says so)?
- What decides who bows first, and how the game tells a disguised bandit
  from a peasant?
