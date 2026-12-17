# Buggy Boy — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- Buggy Boy – C64-Wiki, https://www.c64-wiki.com/wiki/Buggy_Boy, read 17 December 2026
- Buggy Boy – Wikipedia, https://en.wikipedia.org/wiki/Buggy_Boy, read 17 December 2026 (a stored copy of 28 September 2026)
- Buggy Boy (Tatsumi/Taito, 1985) – FRGCB (Finnish Retro Game Comparison Blog), https://frgcb.blogspot.com/2022/11/buggy-boy-tatsumitaito-1985.html, read 17 December 2026
- Buggy Boy (Encore) – Centre for Computing History, https://www.computinghistory.org.uk/det/26584/, read 17 December 2026 (search summary)
- Zzap!64 issue 32 review, through a search summary of https://everygamegoing.com/larticle/Buggy-Boy-1-000/28559 (the page itself came back empty), 17 December 2026
- The game's own screens, in VICE, 17 December 2026

Who made it is not agreed. The C64-Wiki names Dave Thomas as developer and
Bob Thomas as musician; Gamebase 64 (through a search summary) names Dave
Thomas as programmer and musician and Bob Thomas as graphic artist; the
FRGCB post says Dave Thomas wrote it and Bob Thomas drew it; Wikipedia
names Mark Cooksey as the composer of the C64 version. The game itself
says only "© Taito Corporation 1987, developed by Tatsumi".

## Features

| Feature | Status | Where |
|---|---|---|
| Five courses chosen on a menu: Offroad, North, East, West, South | live | course menu after fire on the title |
| Offroad is one circuit raced five times; the other four have five legs each | open | |
| A clock counts down; a leg not finished in time ends the game | open | `TIME` at the top of the panel |
| Time gates add two seconds to the next leg (C64-Wiki); FRGCB says collected TIME flags show in the panel | open | |
| Gates score 100 (yellow), 250 (blue) or 500 (red) points | open | |
| Flags score points, and the five flags collected in the order the panel shows give a bonus (about 2,000 by the C64-Wiki) | open | the five numbered flags at the top right |
| Kicking a football off the track scores a bonus (about 2,000) | open | |
| A second buggy, driven by the game, gets in the way | open | |
| Logs and stumps throw the buggy into the air; it cannot be steered in the air; points for air time (arcade) | open | |
| Small stones tip the buggy onto two wheels for a while; points for it (arcade) | open | |
| Tunnels, bridges, banked bends, water on some legs | open | |
| Any impact stops the buggy (FRGCB) | open | |
| Left and right steer; up accelerates | live | up held from the start line: 51 km/h after 4 s, 135 km/h after 8 s, 17 December 2026 |
| Down slows; fire changes gear between LO and HI | open | the LO/HI marker in the panel |
| RETURN abandons the game | open | |
| A separate bonus screen counts the bonuses (FRGCB) | open | |
| A high-score table for each course, scrolled on the title screen, with name entry | open | the title shows a NORTH table with 9000, 8000, 7000, 6000 |
| A tune on the high-score screen, short fanfares and flag jingles, no title tune | open | |
| The top panel: course name, a map of the course with the buggy's place, time, leg, score, speed in km/h, the five flags, the gear | live | race screenshots |
| Control port 2 | live | fire on port 1 did nothing on the title |

## Beyond the documentation

Found in the code, not in the manual.

## Open questions

- How is the road drawn: a bitmap the game scrolls, characters, or both? The raster interrupts switch from text to bitmap at line 179.
- How does the game turn the course data into the road and the objects on it?
- Where are the legs, gates and flags of each course stored, and how long is each leg?
- What does the clock count, and how much time does each leg give?
- How does the other buggy move?
- What happens with nobody touching the stick on the title screen, and in a race?
