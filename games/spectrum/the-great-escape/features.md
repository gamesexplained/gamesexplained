# The Great Escape — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The game's instructions, from Ocean's compilation *Live Ammo*, typed up
  for World of Spectrum by R. Stuart on 29 December 1999, with a
  solution typed by Vaxalon in 1994 after it:
  https://worldofspectrum.org/pub/sinclair/games-info/g/GreatEscapeThe.txt,
  read 12 December 2026.
- CRASH issue 35's review (a Smash, 96 % overall):
  https://crashonline.org.uk/35/greatescape.htm, read 12 December 2026
  (paraphrased by the fetch tool).
- Wikipedia, "The Great Escape (1986 video game)", read 12 December 2026.
- Spectrum Computing's entry refused the fetch (a bot check); its credits
  (John Heap of Denton Designs as author, Bob Wakelin's inlay art) are
  second-hand, from a web search's summary of the page, 12 December 2026.
- World of Spectrum's in-game screenshot, saved as
  `reference/wos-in-game.png`.
- David Thomas's annotated disassembly of the same tape,
  https://dpt.github.io/The-Great-Escape/ (2012-2024, SkoolKit 9.0), and
  its Bugs, Trivia and Graphic glitches pages, read 12 December 2026 as a
  reference while reading the code. Its labels and comments are not
  copied into this game's listing, which is written from the bytes; where
  a finding on the pages was his first, the page says so.

## Features

| Feature | Status | Where |
|---|---|---|
| Controls menu: keyboard, Kempston, Sinclair, Protek; `0` selects | live | menu at the hand-over |
| Redefinable keys, "CHOOSE KEYS", confirmed with Y or N | live | |
| BREAK, or CAPS and SPACE, starts a new game | open | |
| Morale flag on the left: its height is the hero's morale | live | |
| Flag green while the hero follows the routine, red once he breaks it and can be arrested | open | |
| Morale rises on finding or using escape equipment and with Red Cross parcels; falls when items are found by the guards, with searches and arrests, and slowly with time | open | |
| Morale at zero: the hero loses control and follows the routine for good | open | |
| Left alone, the hero follows the daily routine himself (bed, roll call, breakfast, exercise) | live | idle session from `play-wake.sna` |
| Bell: a short ring for each routine event with a message; a continuous ring when an escape is noticed | open | |
| Messages at the bottom of the screen ("TIME TO WAKE UP") | live | |
| Guards on patrols that take about the same time each round; towers; sentries; the commandant goes anywhere | open | |
| Guards see the hero only in their line of sight; they arrest on touch | open | |
| Security tightens with each capture | open | |
| Dogs patrol the perimeter | open | |
| Searchlights at night | open | |
| Tunnels under the camp; without a torch they are dark and the hero gets lost | open | |
| Two items carried at once; fire and up picks up, fire and down drops, fire and left or right uses | open | |
| Items can be cached; items the guards find are confiscated, and items carried when caught are lost | open | |
| Caught: the cells for a moment, then escorted back | open | |
| Fellow prisoners can be bribed to make a diversion | open | |
| Red Cross parcels arrive during the game | open | |
| Score: points for finding objects, using them and escaping | open | |
| Escape routes: tunnel, cutting the wire, bluffing the gate with papers (and a uniform) | open | |
| Items named in the solution: key, tool kit, spade, torch, papers, wire cutters, compass, chocolate | open | |

## Beyond the documentation

Found in the code, not in the manual.

## Open questions

- What does the score count, exactly, and when?
- How does the game decide the hero is "out of bounds"?
- What makes an escape succeed, and what does the game say when it
  does not (an escape without the right items)?
