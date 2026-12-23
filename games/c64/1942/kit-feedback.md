# 1942 — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`).

## Skill text that changed what I did

- `70-minisite`: "test the port against the game itself before it goes on the page": the comparison of the wave port with the game's code failed on one register, and that difference was the big bomber's bug, the best find of the run.
- `12-media`: "or leftovers of writing the disk": the two sectors without a file were read byte by byte instead of being waved off, and held the start program and directory of a Ghosts 'n Goblins disk.
- `60-verify`: "Draw about 60 comments at random from the whole": the checker found nine wrong details in 85 comments that I had read more than once.

## What was changed in the kit

None. The failures this run met either showed themselves or could not be named in a second game.

## Candidates

- **Name a picture only from a large drawing of it.** The 19 sprites at
  `$7B40` were named "soldiers with rifles" from a contact sheet a few
  hundred pixels wide. The name went into the listing, the notes and a page
  draft. Drawn at four times the size they are plainly ninjas with blades, and
  that word led to a web page that discusses them. A skill could say: before a
  sprite's name goes into a comment, draw it large enough to see its hands.
- **Write a page's rules from the code, not from the notes.** A page draft said
  the wide gun ends with the stage. The notes said only that wingmen put it
  aside, and the rest was filled in. Listing every write to `wide_gun` took a
  minute and showed it lasts until a life is lost.

## Maintainer asks

- **Check whether the Ghosts 'n Goblins and Bomb Jack disks carry Elite's own loader.** The Ghosts 'n Goblins page (`games/c64/ghosts-n-goblins/game.json`, `facts.md`) calls its image a cracked release because its loader holds the words `AAAACK WILFA #0`. The disk of 1942 has `CK WILFA #0` and `KOKOTONI` in its start program, a leftover Ghosts 'n Goblins start program on the same disk has both too, and the Bomb Jack image has `BOMBJACK WILFA #0` and `KOKOTONI`. Elite published Kokotoni Wilf in 1984, so the words look like Elite's own mark and not a cracker's greeting. This run changed neither game. The text in the Ghosts 'n Goblins folder may need correcting.

## What cost the most time

A way to run `test_kit.py --changed` on a new game folder in two or three minutes would have saved the most: on this two-core container it took about ten minutes.

Host: Linux x86_64 cloud container (Ubuntu 24.04.5); VICE x64sc with vice-mcp v4.0.0, which needed eight Ubuntu libraries unpacked into `tools/vice-libs`, as the install notes say; regenerator2000 0.9.20; Node with Playwright's Chromium.
