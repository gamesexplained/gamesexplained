# Dropzone — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- C64-Wiki, "Dropzone - C64-Wiki", https://www.c64-wiki.com/wiki/Dropzone, read 28 December 2026 (description, controls, screen display, characters, points, cheats, reviews; its screenshots saved to `reference/`)
- Atari Game Manuals archive, "Atari Game Manual: Dropzone" (the mission briefing PDF, "DROPZONE Mission Briefing"), https://archive.org/details/agm_Dropzone, read 28 December 2026 — the Atari 8-bit edition of the manual; the C64 port's own booklet was not at hand. Lemon64's manual page (https://www.lemon64.com/doc/dropzone/202) was behind a bot check on 28 December 2026 and could not be read directly.
- The contributor's own image, played in vice-mcp v4.0.0 on 28 December 2026 (all **live** rows below); screenshots in `reference/`.

The contributor approved looking the game up online for this run.

## Features

| Feature | Status | Where |
|---|---|---|
| Setting: year 2085, moon base on Io mining Ionian crystals for the Tachcon drive; aliens from Jupiter attack | open | manual + wiki agree; in-game text to be found in the sweep |
| Player: jetpack hero with pulse laser, can carry one extra man, cloak makes him invisible and indestructible for a time | open | |
| Start game from title or Hall of Fame with fire (manual: fire or START key) | live | fire on joystick port 2 starts play from the title (work/boot5.py) |
| Joystick up/down: vertical thrust; gravity pulls the hero down; no thrust ends on the surface | live | 30-frame tests from work/play-round1.vsf (reference/controls-30-frames.png): up rises to the top of the screen, down sits on the surface, no input falls to the surface |
| Joystick left/right: horizontal thrust, longer hold = faster, reverse to stop; the world scrolls | live | same 30-frame tests: terrain scrolls opposite the stick |
| Fire: one pulse laser bolt per press, in the facing direction; light-blue bolt | live | 6-frame fire test, pixel diff vs no input: ~40 light-blue pixels appear in the play area (work/fx1.py) |
| Fire backwards: hold the joystick opposite at the instant of firing | open | not exercised yet |
| SPACE: strata bomb, destroys all aliens in sight except Androids; a released spore leaves fewer trailers | live (flash) / open (effect) | 30-frame SPACE test: the whole play area flashes pink (reference/strata-bomb.png); which aliens die is not yet verified |
| Any key except SPACE and the pause key: cloak on (invisible, indestructible while energy lasts) | live (activation) / open (invulnerability) | 30-frame A-key test: the hero's figure changes and the CLOAK bar drains (reference/cloak-active.png); invulnerability not yet tested |
| Cloak warning signal 3 seconds before the energy runs out | open | sound not yet recorded |
| F1 (C64) pauses; continue with fire (wiki) / any key or joystick (Atari manual) | live (pause) / open (resume key) | after F1 two screenshots 1 s apart are identical; control run without F1 differs (work/pause1.py); the resume key not yet tested |
| Objective: rescue the men carrying crystals, one at a time, onto the elevated landing pad at the moon base | open | |
| Men walk slowly toward the moon base at wave start; "Men Out" count shows how many are on the surface | live (counter) / open (walk) | idle observation: MEN: OUT read 8, then 6 after 12 s with no input (reference/play-idle-12s.png) |
| A man whistles for help when a Planter lowers an Android to attack him | open | sound not yet recorded |
| Attack indicator: arrow showing direction and shortest route when an android attack begins | open | panel seen in screenshots; arrow not yet observed firing |
| Planters drift over the surface, rise over volcanoes and the base; on attack the Android lowers to chase a man, leaving the Planter (which becomes a Nemesite) | open | |
| Spores release 4 Trailers when triggered; Trailers are hard to destroy (direct hit on the head) | open | |
| Blunder Storms hover, rumble and change colour about a second before striking (acid rain / proton flashes) | open | |
| Nmeyes are sent when a wave takes too long; successive Nmeyes are harder; they drop bombs | open | |
| When all men are dead: Anti-Matter knots form, an earthquake hits, volcanoes erupt white-hot magma lumps | open | |
| Volcanoes otherwise shoot small magma lumps | open | |
| Planters, Nemesites, Anti-Matter and Nmeyes shoot small bright bombs at the player | open | manual and wiki contradict each other on what moving at the same velocity does (manual: the bombs destroy you; wiki: you destroy them) — code must settle it |
| Panel: men counts (out / safely returned), attack arrow, cloak time bar, spare lives (up to 3 shown), strata bombs (up to 3), score, planet scanner covering 6x the main screen with a colour key per cast member and the landing pad as a white cross | live (panel exists, cloak bar drains, men-out count changes) / open (rest) | reference/play-wave1.png, reference/cloak-active.png |
| Waves numbered 1-99, then 95-99 repeat; each wave random | open | |
| Wave ends by destroying all Planters, Spores, Trailers, Blunder Storms and landing all men; bonus = rescued men x wave number, max 500 per man, also for each man landed during the wave | open | |
| Every 5th wave a new consignment of men arrives, preceded by a Trailer Invasion wave | open | |
| Extra life + strata bomb every 10,000 points; +7 s cloak per wave; no more bonuses after 1,000,000 points | open | |
| Start: 8 men to rescue, 15 s cloak, 3 strata bombs, 3 lives | open | panel shows lives and bombs icons; counts not yet read from memory |
| Saving and landing all 8 men ends android attacks for that wave; with fewer saved, an android invades the moon base now and then | open | |
| Losing a life while carrying a man replaces him on the surface | open | |
| Hall of Fame: top eight, 3-letter initials entry with a colour sequence, 60 s to enter; RESET restarts without erasing it | open | string sweep found `YOU HAVE QUALIFIED FOR ENTRY INTO THE DROPZONE HALL OF FAME` and `YOUR RANK IS` stored at $39DE-$3D00; whether this 2010 crack saves the list to disk (the "Remember" version does, the original does not) is unknown |
| Mission ranks, from no rank under 10,000 points to Megastar at 1,000,000 | open | string sweep found the rank list at $39DE-$3D00: NOT LISTED / PRACTICE RECOMMENDED, DEXTRAL DODGER, TREKIE, MOON CADET, PLANETSMAN, ACE, PLANET MARSHAL, PLANET LORD, STAR WARRIOR, SOLAR PRODIGY, MISSION COMPLETED / YOU ARE A MEGASTAR; the point threshold per rank is open |
| Wave-end and event messages: `COMPLETED`, `BONUS`, `NO BONUS AWARDED`, `TRAILER INVASION`, `GAME OVER` | open | stored at $39DE-$3D00 (string sweep); when each appears is open |
| Scoring: men 100-500 rescued / 100-500 surviving / 0 destroyed; Android 50 descending, 50 chasing, 500 falling from a destroyed Planter; Planter 250; Nemesite 150; Anti-Matter 150; Blunder Storm 250; Spore 750; Trailer 250; Nmeye 100; loss of life -10 | traced | the award routine is j_38E9 (jump-table entry $A91E): the code arrives in X, X<12 selects a BCD pair from the table at $3968 (entries: 0, 750, 250, 0, 0, 50, 150, 500, 10, 100, 0, 250 — 750/50/500/100/10 match Spore/Android/falling/Android-loss/Nmeye), X>=$80 adds a caller-preset value in $B8D4/$B8D5; the code is stored in $B8D0 by the event paths (writers at $1962, $19D1, $1A55, $1C81, $1D02, $1D12, $25E0, $26EA, $26F9). Searched: all callers of $A91E and all writers of $B8D0 read; which code each creature's death writes is not yet read, so Planter vs Nemesite (250 vs 150) stays open — the title screen shows them swapped against the manual |
| No music, sound effects only (wiki) | open | SID writes to be checked in the sweep |
| Collision detection imprecise; many elements are bitmap graphics rather than sprites (wiki) | open | the hero is drawn as a small bitmap figure in our screenshots, consistent |
| Crack differences: this image's title reads "SUPPLIED BY 2010" where the original title screen carries a different line; what else the crack changed is unknown | open | reference/title.png vs reference/title-c64-wiki-frame0.png |

## Beyond the documentation

Found in the code, not in the manual. (To be filled during the sweep and
coverage passes.)

## Open questions

- Which points value is right for Planter and Nemesite — the title screen table (150/250) or the manual and wiki (250/150)?
- What does moving at the same velocity as an alien bomb do — destroy the bomb (wiki) or get you destroyed (manual)?
- Does this 2010 crack save the Hall of Fame to disk, and what else did the crack change against the original?
- What does the resume-from-pause key do on the C64 — fire only (wiki) or any key (Atari manual)?
- Which tune, if any, plays on the title screen, and what does the help whistle sound like? (The contributor may know.)
