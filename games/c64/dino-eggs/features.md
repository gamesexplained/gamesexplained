# Dino Eggs — features

What the game is documented to do, with its status against the binary.
Statuses: **open**, **traced**, **confirmed**, **live**, **differs**.

Sources, all read 24 December 2026:

- The game's own story, panel messages and loading screen
- Wikipedia, "Dino Eggs", <https://en.wikipedia.org/wiki/Dino_Eggs>
- Chris Federico, strategy guide, 2011,
  <https://orphanedgames.com/articles/The%20SSC/dinoeggs.htm>
- David H. Schroeder, "Infinity Is More Than Ten, Right?", 14 October 2015,
  <https://gamedeveloper.com/business/infinity-is-more-than-ten-right->, and
  "How Much is 48K?", 26 October 2015,
  <https://gamedeveloper.com/audio/how-much-is-48k->
- David H. Schroeder, "The 3 original versions of Dino Eggs", 26 May 2015,
  <https://www.dinoeggsrebirth.com/single-post/2015/05/27/the-3-original-versions-of-dino-eggs>
- Shaun Jex, Old School Gamer Magazine, 10 February 2019,
  <https://oldschoolgamermagazine.com/dino-eggs-for-the-commodore-64>
- AtariAge forum thread, <https://forums.atariage.com/topic/213388-8-bit-game-author-reviving-1983-game-dino-eggs/>
- The C64-Wiki page could not be fetched, and no manual was found.

## Features

| Feature | Status | Where |
|---|---|---|
| Four storeys joined by ladders, no gaps in the lowest | live | `build_level` |
| Collect eggs, three at a time, and warp them out | live | `tile_action`, `score_warp` |
| The power flower lifts the limit | live | `egg_limit`; the guide's six is the most the ledges offered its author, the code sets a limit that its decimal count never equals (after 79 the count becomes `$80`, the mark for carried wood) |
| Wood and fire keep Dino Mom away | live | `run_mom_timer`, `move_foot` |
| Two fires are needed on level 9 | live | `run_mom_timer` |
| A fire is safe at 9 and at 1 | live | `check_fire` |
| A fire can be fed by jumping over it with wood | confirmed | `run_jump` |
| Boulders hide eggs, wood or the flower | live | `drop_boulder` |
| Jumping over a hatchling cages it | live | `run_jump` |
| Snakes, spiders and, later, centipedes contaminate | live | `touch_tim` |
| Contamination ends in a spider unless Tim reaches the warp | live | `run_health`, `devolved_tim` |
| Spiders carry off hatchlings from level 3 | confirmed | `spider_at_ledge` |
| Cutting a thread kills the spider for a point | live | `lower_spider` |
| Fires and boulders kill creatures for a point (Wikipedia) | differs | a boulder's kill scores, a fire's does not |
| Extra life at about 400 points (Wikipedia) | differs | 200, judged when the third life ends |
| Bonus of 10 for a clean level, 50 on level 9 | live | `leave_level` |
| Leaving eggs costs points | live | `leave_level` |
| Level 9 repeats for ever | confirmed | `build_level` holds `skill_level` at 9 |
| A new layout every time | live | `build_level` |
| Attract mode with story and sample level | live | `scroll_story`, `move_foot` |

## Beyond the documentation

- Dino Mom's skin is the program's own machine code.
- A piece of the assembler source was left in the program.
- The hatchlings of one trip are worth more and more: 6, 8, 12.
- Every further touch makes the health clock run faster.
- Loose hatchlings follow Tim, which is why their touch is a danger.
- RESTORE starts a new game.
- The disk check reads track 18, sector 18 and wants an error.
- F5 and F7 are read and never used.
- A nest can be empty of eggs from the start.

## Open questions

- What were F5 and F7 meant to do? The keyboard routine reads both and no
  code tests them.
- Was the disk sold with a printed list of the controls on the keyboard?
  No manual was found to check them against.
