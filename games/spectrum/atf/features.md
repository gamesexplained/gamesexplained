# ATF: Advanced Tactical Fighter — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- World of Spectrum Classic, "ATF", https://worldofspectrum.net/item/0000305/, read 12 December 2026: credits (Ian Beynon, Kevin J. Bezant), publisher, year 1988, 48K/128K, Interface 2 and Kempston, the file list.
- The instructions `ATF.txt` (The Spectrum Games Database's text, with the YS Tipshop Tipsionary review), listed on that page and read the same day: the keys and the story.
- The code sheet `ATF_CodeSheet.jpg` and the pokes file `ATF (1988)(Digital Integration).pok`, listed on the same page, read the same day.
- The game's own screens: title menu, arming screen, war reports, flight.

## Features

| Feature | Status | Where |
|---|---|---|
| Security check: a number from 0 to 500, answered from the code sheet | confirmed | `$E800`; the routine's answers match all 36 entries legible in the sheet's photograph (67-84, 105-122) |
| Title menu: START GAME, CONTROL, PILOT RATING, SOUND | live | `$6A5B`, `$6FEE` |
| Controls: keyboard (5-8, 0), Kempston, Interface 2 | traced | `$F000`; the keyboard was used live, the joysticks were not tried |
| Bank left 5, bank right 8 | live | `$8EF8` |
| Climb 6, dive 7 | confirmed | `$8E0C` |
| Fire 0 or SPACE (cannon) | live | `$9FDA`, `$A15B` |
| Thrust up Q, down A | live | `$8E63` |
| Undercarriage U | live | `$AF0C`, `$AFEF` |
| Automatic landing L, with the AL lamp near a friendly base | traced | `$BADF`, `$BBC6` |
| Terrain following T (slower, halves the interceptors' chances) | traced | `$AF0C`, `$94BF` |
| Terrain lines SYMBOL SHIFT | traced | `$C390` |
| Jammer J against SAMs | traced | `$B09A` |
| Missile launch M, missile type N (ASRAAM, Maverick) | traced | `$9FDA`, `$A2F0`, `$A454` |
| Computer screens C: map, database, weapons, status | live | `$B1FE` |
| Database: D allied or enemy, E category, F/R step, G nearest, ENTER lock-on | traced | `$B39E`-`$B5F2`, `$BE48` |
| Arming: cannon, ASRAAM, Maverick, fuel within 6,000 kg | live | `$8AD1` |
| Take-off at full thrust; stalling below speed 8 | confirmed | `$8E0C` |
| Head-up display: thrust, speed, ground height, altitude, heading, bearing and range | live | `$AD9B`, `$AAF6` |
| Scanner beside the view: terrain and nearby objects | live | `$AB4F` |
| Fuel bar, UC, SAM, AL and TF lamps | live | `$B07C` |
| Message window | live | `$B868`, `$BE48` |
| SAM warning alarm | traced | `$B09A`, `$831F` |
| War report on landing: gains and losses, status, intelligence | live | `$7273`, `$7838`, `$73CD` |
| Intelligence: new enemy installations entered into the database | live | `$77B9`, `$73CD` |
| Title tune, AY on a 128K, beeper on a 48K | traced | `$E73C`, `$E243`, `$ED29`; both players read; the AY version not heard (the emulator ran as a 48K) |

## Beyond the documentation

Found in the code, not in the manual.

- H holds the game (HOLD), `$8702`.
- CAPS SHIFT, SPACE and all ten digit keys held for 24 frames restart the program, `$831F`.
- The war between sorties: strengths grow with the communications and factories each side holds, land and sea forces move and fight, captured installations change sides (`$CCF6`).
- The world wraps round in both directions (`$D099`, `$B976`).
- The game ends when one side has no land or sea forces left: MARGINAL, STRATEGIC or OVERWHELMING victory (`$D48C`, `$D4A8`); or when the third of the player's aircraft crashes (`$FF5E`, `$80DB`).
- The base the ATF stands on cannot be attacked or approached by the enemy's forces while it is there (`$F090`, `$D37F`).
- New installations get rarer as the war goes on: after 15 sorties the factories build in one turn of 16 (`$7EFE`).
- The pilot rating gives the enemy stronger starting forces and faster growth (`$89A0`, `$CD08`).
- The code sheet is worked out by a shift register, not stored (`$E800`, `$EA4A`).
- A third wrong security code makes the stack run over all of memory (`$E931`).
- Unused: a routine at `$81CA`, one at `$B4DD`, a gain counter at `$C933`, a noise effect at `$CA9A`, a small picture at `$DB3C`, library routines at `$EA70` and `$EAFA`.

## Open questions

- A Maverick whose target lies more than 60 degrees off its course veers away; what the player sees of it was not observed.
