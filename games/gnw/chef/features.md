# Chef — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources, read on 3 December 2026:

- The Super Mario Wiki's page on the game, <https://www.mariowiki.com/Chef>:
  released in the Wide Screen series on 8 September 1981. A chef walks
  about a kitchen and keeps food in the air with a frying pan; one point
  for each food hit on the pan. A piece that reaches the floor is taken
  by a "rat thief", a miss. The cat on the left sometimes catches the
  leftmost food with a fork to keep it from falling. The food speeds up
  as the game goes on. The misses are cleared at 200 and 500 points;
  three misses end the game. Game A has three pieces of food, Game B
  four. In Game & Watch Gallery, Gallery 2 and Gallery 4; its B button
  move is the origin of Mr. Game & Watch's neutral special in Super
  Smash Bros.; its German name was "Die verrückte Küche".
- The Game & Watcher blog,
  <https://gameandwatcher.blogspot.com/2013/08/game-and-watch-chef-widescreen.html>
  (August 2013): about 1,000,000 made; says "FP" stands for Frying Pan.
  The cat holds the food with its fork and then drops it instead of
  tossing it, leaving little time to reach it. A mouse in the corner
  runs along the floor, picks the dropped food up and carries it away.
  Three lives; 999 the highest score; all lives restored at 200 and at
  500. The alarm's sign is a kettle, which whistles and steams when the
  alarm rings.
- A web search on 3 December 2026 summarised MobyGames (not opened, the
  page refused the fetch): Chef was to be called "Food Panic", hence
  FP-24. Arcade History's page (<https://www.arcade-history.com/game/100946/>)
  refused the fetch too.
- MAME 0.289's driver block for FP-24 (`src/mame/handheld/hh_sm510.cpp`):
  the Sharp SM5A labelled FP-24 51YB, die label CMS646, ROM ID 74 (the
  one SM5A of the 15 units that MAME's notes say was decapped); R3 K3
  right, K4 left; R4 K1 Time, K2 Game B, K3 Game A, K4 Alarm; BA
  (alpha) "Infinite Lives (Cheat)", a factory test pad, unpopulated on
  the board, that "only works after power-on"; no B port. The
  Elektronika Vesyolyy povar (Merry Cook, 1989) runs the same ROM with
  slightly different graphics.
- reference/photo-unit.jpg: Xabi Vazquez, 2008, CC BY 2.0,
  <https://commons.wikimedia.org/wiki/File:Chef_-_Game%26Watch_-_Nintendo.jpg>,
  re-encoded at 1000 pixels wide without its metadata.

## Features

| Feature | Status | Where |
|---|---|---|
| A clock with AM and PM, shown at rest | open | |
| An alarm, its sign a kettle that whistles and steams | open | |
| Game A with three pieces of food, Game B with four | open | |
| The chef moves left and right under four columns | open | |
| A food hit on the pan flies up and comes down again | open | |
| One point for each hit | open | |
| A food on the floor is taken by a mouse, a miss | open | |
| Three misses end the game | open | |
| The cat sometimes holds the leftmost food with its fork, then drops it | open | |
| The food speeds up as the game goes on | open | |
| Misses cleared at 200 and 500 points | open | |
| The highest score 999 | open | |
| The Infinite Lives test pad on alpha, read only after power on | open | |

## Beyond the documentation

Found in the code, not in the manual.

## Open questions
