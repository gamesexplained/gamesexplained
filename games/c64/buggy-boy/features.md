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
- Buggy Boy (ZX Spectrum) – Spectrum Computing, https://spectrumcomputing.co.uk/alt/746/ZX-Spectrum/Buggy_Boy, read 17 December 2026: Mark Cooksey wrote the Spectrum version's music; the C64-Wiki gives the HVSC file as MUSICIANS/T/Thomas_Dave/Buggy_Boy.sid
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
| Offroad is one circuit raced five times; the other four have five legs each | traced | Offroad's five legs share one bend stream; every course has five legs, and legs 4 and 5 replay legs 2 and 3 (`$9F8C`, `$9FBE`) |
| A clock counts down; a leg not finished in time ends the game | live | 48 frames a unit on Offroad (`$ECB0`), 17 December 2026; time out ends the game at `$1329` |
| Time gates add two seconds to the next leg (C64-Wiki); FRGCB says collected TIME flags show in the panel | traced | a TIME gate adds a flag in the panel and two units to the next leg's time (`$9BC1`, EXTEND TIME!) |
| Gates score 100 (yellow), 250 (blue) or 500 (red) points | traced | 500, 250 and 100 gate types; colours not checked |
| Flags score points, and the five flags collected in the order the panel shows give a bonus (about 2,000 by the C64-Wiki) | traced | 30 a flag, 2,000 for the set, then the order turns round (`$9A95`, `$9B0C`) |
| Kicking a football off the track scores a bonus (about 2,000) | traced | 2,000 |
| A second buggy, driven by the game, gets in the way | traced | object type $1B (`$BA20`): it drives at about 100 km/h, weaves by the six moves at `$BE0C`, and a touch crashes a buggy going straight and turns one that is steering; met on the kit's C64 in the Play tab's sessions |
| Logs and stumps throw the buggy into the air; it cannot be steered in the air; points for air time (arcade) | traced | `jump_sequence` (`$995F`); steering is skipped while `$02CD` is set; it gives no points for time in the air (`facts.md`) |
| Small stones tip the buggy onto two wheels for a while; points for it (arcade) | traced | the two-wheel shapes at `$4100`-`$42FF`; it gives no points (`facts.md`) |
| Tunnels, bridges, banked bends, water on some legs | live | tunnels are types $13/$25 then $14 (`$8003`, `$8852`), on every course but North's legs 1, 2 and 4; water with one bridge ($15) or two ($28/$29); seen in the emulator 18 December 2026. Banked bends not found: a bend moves only the road's far end (`$9288`) |
| Any impact stops the buggy (FRGCB) | traced | `crash_sequence` (`$9806`), 96 frames |
| Left and right steer; up accelerates | live | up held from the start line, after a change to HI: 51 km/h after 4 s, 135 km/h after 8 s, 17 December 2026 |
| Down slows; fire changes gear between LO and HI | traced | gear flag and the two lever drawings; LO tops out at 165 km/h, HI at 226 (`$B4A2`) |
| RETURN abandons the game | live | RETURN (keyboard line PB1) ends the race; RUN/STOP (PB7) pauses, 17 December 2026 |
| A separate bonus screen counts the bonuses (FRGCB) | traced | `$F2C1`; it adds a little more than it shows |
| A high-score table for each course, scrolled on the title screen, with name entry | traced | the title shows a NORTH table with 9000, 8000, 7000, 6000 |
| A tune on the high-score screen, short fanfares and flag jingles, no title tune | traced | ten tunes and five effects in the driver at `$C800`; tune 5 for a new high score, tune 4 the start screen |
| The top panel: course name, a map of the course with the buggy's place, time, leg, score, speed in km/h, the five flags, the gear | live | race screenshots |
| Control port 2 | live | fire on port 1 did nothing on the title |

## Beyond the documentation

Found in the code, not in the manual: a touch below 40 km/h speeds the buggy
up to 50 and crashes it, a race goes on after TIME 0 while the buggy rolls, a
buggy in the air passes over walls, the bonus screen adds more than it shows,
RUN/STOP pauses, a joystick in port 1 can end the race, legs 4 and 5 replay
legs 2 and 3, and a dozen routines the game never calls (`discoveries.html`).

## Open questions

- Banked bends (Zzap!64, the C64-Wiki): none found in the code.
