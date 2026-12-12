# Skool Daze — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- Spectrum Computing, entry 4549 (https://spectrumcomputing.co.uk/entry/4549/Skool_Daze): credits (David S. Reidy, code and design; Keith Warrington, graphics and loading screen), the two tunes, the instructions as typed from the inlay, the inlay scan, the in-game screenshot and the POKEs file, read 12 December 2026
- The same entry's "known errors" list, which credits Richard Dymond's disassembly; Dymond's site (skoolkit.ca) answered HTTP 503 on 12 December 2026, so his disassembly was not read and nothing here comes from it
- TOSEC "Skool Daze (1984)(Microsphere).tzx" from the Internet Archive's ZX Spectrum TOSEC set (2017-11-01), the image this run analysed (`orientation.md`)

## Features

| Feature | Status | Where |
|---|---|---|
| Eric's report is in the staffroom safe; the combination is four letters, the Headmaster's first | open | |
| Hitting all 15 shields makes them flash | open | |
| A shield can be hit by jumping, by a pellet bounced off a teacher sitting on the floor, or by standing on a knocked-down boy and jumping | open | |
| With the shields flashing, a teacher knocked over says his letter | open | |
| The history master gives his letter only when he finds his birth year written on a clean board in his classroom; the year changes every game | open | |
| The combination is written on a clean board, then Eric jumps up to the safe; a wrong order does nothing | open | |
| Opening the safe stops nothing: every shield must be hit again to stop the flashing, then everyone moves up a class | open | |
| Lessons follow the timetable shown at the bottom of the screen; Eric goes where the swot goes | open | |
| Lines for being in the wrong place, for being in the staffroom or the head's study, for running or sitting in corridors, for hitting and firing | open | |
| Over 10,000 lines and Eric is expelled | open | |
| Playtime: boys must not be in a classroom | open | |
| School dinners are compulsory | open | |
| Keys: O left, P right, Q up the stairs, A down, Caps Shift for fast; S sit or stand; H hit; W write; J or L jump; 0 or F fire | open | |
| Joysticks: at the names prompt, N keyboard, K Kempston, I Sinclair Interface 2, C cursor | open | |
| Your own names for the cast | open | |
| Scoring: shields by difficulty, a bonus for all 15, a bonus for the safe, the swot's and the bully's lines add to the score, hitting the bully scores | open | |
| A tune as the game starts ("Girls and Boys Come Out to Play") and another ("Au clair de la lune") | open | |

## Beyond the documentation

Found in the code, not in the manual.

## Open questions
