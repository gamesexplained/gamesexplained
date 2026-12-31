# Dropzone — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- C64-Wiki, "Dropzone - C64-Wiki", https://www.c64-wiki.com/wiki/Dropzone, read 28 December 2026 (description, controls, screen display, characters, points, cheats, reviews; its screenshots saved to `reference/`)
- The game's manual, transcribed on Lemon64 from the Project 64 etext of the DropZone manual (converted to etext by Neil Tomlinson; reformatted and cleaned by Lemon64), https://www.lemon64.com/doc/dropzone/202 — the contributor fetched the page and supplied its text on 28 December 2026 after automated access had been refused. This is the primary manual source below.
- Atari Game Manuals archive, "Atari Game Manual: Dropzone" (the mission briefing PDF, "DROPZONE Mission Briefing"), https://archive.org/details/agm_Dropzone, read 28 December 2026 — the Atari 8-bit edition, retained as a comparison only; it does not settle C64-specific controls.
- The contributor-supplied `Dropzone Review — Zzap!64 Issue 3 — The Def Guide to Zzap!64.pdf`, read 30 December 2026. Its terrain, jetpack, survival-pod, collection and delivery descriptions supplied leads only; behaviour below requires separate evidence. Its web-user Zzapback rating is not the original magazine score and is not used here.
- The contributor's own image, played in vice-mcp v4.0.0 on 28–31 December 2026 (the **live** rows below name their sessions); screenshots in `reference/`.

The contributor approved looking the game up online for this run.

## Features

| Feature | Status | Where |
|---|---|---|
| Setting: year 2085, moon base on Io mining Ionian crystals for the Tacheon drive; aliens from Jupiter attack | open | the contributor-supplied manual and the wiki describe 2085, Io, the Tacheon drive and aliens from Jupiter; the $39CC-$3C2E string sweep found no mission-briefing text |
| Player: jetpack hero with pulse laser, can carry one extra man, cloak makes him invisible and indestructible for a time | open | |
| Start game from the title or Hall of Fame with joystick fire | live (title) / open (Hall of Fame) | fire on joystick port 2 starts play from the title (work/boot5.py); starting from the Hall of Fame has not been exercised |
| Joystick up/down: vertical thrust; gravity pulls the hero down; no thrust ends on the surface | live | 30-frame tests from work/play-round1.vsf (reference/controls-30-frames.png): up rises to the top of the screen, down sits on the surface, no input falls to the surface |
| Joystick left/right: horizontal thrust, longer hold = faster, reverse to stop; the world scrolls | live | same 30-frame tests: terrain scrolls opposite the stick |
| Fire: one pulse laser bolt per press, in the facing direction; light-blue bolt | live | 6-frame fire test, pixel diff vs no input: ~40 light-blue pixels appear in the play area (work/fx1.py) |
| Fire backwards: quickly hold the joystick left or right at the instant of firing | open | documented in the contributor-supplied manual; not exercised yet |
| SPACE: strata bomb, destroys all aliens except Androids; a released spore occasionally leaves a few trailers | live (flash) / open (effect) | 30-frame SPACE test: the whole play area flashes pink (reference/strata-bomb.png); which aliens die is not yet verified |
| Any key except SPACE and F1: cloak on (invisible, indestructible while energy lasts) | live (A activation) / open (other keys, invulnerability) | 30-frame A-key test: the hero's figure changes and the CLOAK bar drains (reference/cloak-active.png); other keys and invulnerability not yet tested |
| Cloak warning signal 3 seconds before the energy runs out | open | sound not yet recorded |
| F1 pauses; the manual says any key or joystick movement resumes | live (tested inputs) / open (other keys) | work/resume_probe.py: A, SPACE, F1 and joystick left resumed (206-6351 pixels changed between screenshots 1 s apart); joystick fire alone did not (0, like the paused control); the running control changed 247 pixels. The frame counter keeps running during pause, so screenshots are the pause signal |
| Objective: rescue the men carrying crystals, one at a time, onto the elevated landing pad at the moon base | live (one pickup and OUT/IN delivery) / open (one-at-a-time rule, other delivery paths and landing-pad presentation) | `work/graphics-pickup-stopped/result.json`, 30 December 2026: pickup succeeds with no input, FIRE and UP|FIRE through the `$1D88` branch. Only UP|FIRE has verified delivery: OUT/IN changes from [5,1] to [4,1] between `$9F0A` and `$9F0D`, with `$B8F2`=0 at both endpoints. All 16 released-input frames hold `$B8EC`=1, `$B8F2`=1 and OUT/IN=[5,0]; they do not test delivery. The general objective and pad presentation remain open |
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
| Hall of Fame: top eight, 3-letter initials entry with a colour sequence, 60 s to enter; RESET restarts without erasing it | open (entry/save/reset) / traced (table and drawing) | string sweep found `YOU HAVE QUALIFIED FOR ENTRY INTO THE DROPZONE HALL OF FAME` and `YOUR RANK IS` in the `$39CC-$3C2E` message data. `init_hall_of_fame_defaults` writes nine entries, `sort_hof_entries` sorts nine, and `sort_and_draw_hof_entries` draws eight; whether this 2010 crack saves the list to disk (the "Remember" version does, the original does not) is unknown |
| Mission ranks, from no rank under 10,000 points to Megastar at 1,000,000 | open | string sweep found the rank list at $39CC-$3C2E: NOT LISTED / PRACTICE RECOMMENDED, DEXTRAL DODGER, TREKIE, MOON CADET, PLANETSMAN, ACE, PLANET MARSHAL, PLANET LORD, STAR WARRIOR, SOLAR PRODIGY, MISSION COMPLETED / YOU ARE A MEGASTAR; the point threshold per rank is open |
| Wave-end and event messages: `COMPLETED`, `BONUS`, `NO BONUS AWARDED`, `TRAILER INVASION`, `GAME OVER` | open | stored at $39CC-$3C2E (string sweep); when each appears is open |
| Scoring (manual): men 100-500 rescued / 100-500 surviving / 0 destroyed; Android 50 descending, 50 chasing, 500 falling from a destroyed Planter; Planter 250; Nemesite 150; Anti-Matter 150; Blunder Storm 250; Spore 750; Trailer 250; Nmeye 100; loss of life 10 | differs (observed Planter/Nemesite) / live (Android 50, those two observed awards, life loss) / traced (remaining table) | `add_score_award` at `$38E9` via `$A91E` and the `$3968` table are traced. Live logs `work/score-events-run1.jsonl` through `score-events-run3.jsonl`: Android glyph `$5D` paid 50 (220→270); Planter glyph `$2C` paid 150 (0→150); Nemesite glyph `$96` paid 100+150=250 (160→260→410). The observed awards therefore agree with the title screen's Planter 150/Nemesite 250 and differ from the manual. State 3 award code 8 **adds** 10 on life loss while `$B8B4` steps 2→1→0. Exact glyph comparisons and transitions are in `facts.md`, "Score awards"; remaining codes and the men-award paths are not assigned |
| No music, sound effects only (wiki) | open (music claim) / confirmed (sixteen driver channels and life loss) / live (observed event paths) | `sound.html` and `reference/dropzone-sounds.js` carry nineteen tested recordings, regenerated by `test_sounds.js` from `listing.json` and the routines at `$4092`, `$411A` and `$9DF0`. The 31 December 2026 probe logged 72 events in 90.048 seconds; slots 1, 6, 9 and 13 were not reached, several other counts hit caps, and state 2 is only a 128-frame excerpt. Idle output depends on the site model's filter chip. No separate tune is established, so the wiki's no-music claim remains open |
| Collision detection imprecise; many elements are bitmap graphics rather than sprites (wiki) | open | the hero is drawn as a small bitmap figure in our screenshots, consistent |
| Crack differences: this image's title reads "SUPPLIED BY 2010" where the original title screen carries a different line; what else the crack changed is unknown | open | reference/title.png vs reference/title-c64-wiki-frame0.png |

## Beyond the documentation

Found in the code, not in the manual.

- After pickup, MAN is shown underneath the hero. Four selected recorded
  stills show an earlier wide view, MAN beside the hero at contact, and MAN
  underneath him in stopped-reload frames 2 and 9. The clean captures match
  sequential frames 2 and 9 exactly; raster-line-40 state and all image
  hashes are recorded in `facts.md` and
  `work/graphics-followup/sequence-evidence.json`. This is not a continuous
  approach recording, an animation-order or rate claim, an exact `$6C`
  hardware-sprite shape match, or delivery proof.
- The observed Planter and Nemesite awards agree with the title screen's
  150/250 values, opposite the manual's 250/150 (`facts.md`, "Score awards").
- `$40` keeps incrementing during an F1 pause. Joystick fire alone does not
  resume play, although joystick left and the tested keys do
  (`work/resume_probe.py`).
- The Hall of Fame sorts nine entries but draws eight; the first is shown
  with hardware sprites, so counting only character-matrix rows misses it.
- The default HoF initials read ADM. The contributor identified them as
  Archer D. MacLean's; [Wikipedia's Archer Maclean article](https://en.wikipedia.org/wiki/Archer_Maclean),
  read 29 December 2026, gives the full name Archer Donald Maclean. This
  corroborates the initials, but who entered the defaults is unknown.
- Sprite X positions use two-pixel units and an `$FF` out-of-range sentinel.
  `$B914` is shared by sprite MSBs, title timing, bar arithmetic and a
  sprite-bitmap mask at different times (`facts.md`, "Sprite and panel
  probes").
- The panel's bottom three rows use 26 codes in +3 steps. An exhaustive
  256-input probe reproduced 84 writes per input (21,504 total) with zero
  mismatches; the 25 title/play-different font bytes still have no known
  writer.
- The depacker trace wrote all 4,096 bytes of `$5000-$5FFF`; the resulting
  page matches title/HoF exactly and play except two later-written bytes.
  Several other copied stretches have exact source matches but no proven
  consumer, and remain explicitly unknown rather than being called graphics.

## Open questions

- Which events use the remaining score-table codes, including the zero-award type-`$0A` path and the manual's 100-500 men awards?
- What does moving at the same velocity as an alien bomb do — destroy the bomb (wiki) or get you destroyed (manual)?
- Does this 2010 crack save the Hall of Fame to disk, and what else did the crack change against the original?
- Do keys other than the tested A, SPACE and F1 also resume from pause, as the manual says?
- Do all keys other than SPACE and F1 toggle the cloak, and does it make the hero indestructible as the manual says?
- Which tune, if any, plays on the title screen, and what does the help whistle sound like? (The contributor may know.)
- Which ordinary-play events drive sound slots 1, 6, 9 and 13, and what is the complete state-2 transition? The 31 December 2026 probe did not reach those slots or the state-2 init; their forced recordings do not answer reachability.
- What does the separate `$8E50` caller of `copy_hof_charset` copy, and over what bounds? The measured 31-call pattern belongs to `$828B` only.
- Which state executes the 156-byte second-stage copy at `$0334` (the full range is recorded in TODO/facts), and what consumes the copied data at `$A7F0-$A890` and `$A899-$A909` whose use is still unknown?
- What does the code test on every route into the ending, and is there a cheapest-way shortcut? No route enumeration or shortcut probe has been made.
- What happens when left+right or up+down are held simultaneously? Existing probes tested one direction at a time, so both outcomes are unknown.
- What writes the 25 title/play-different panel-font bytes from `$B5C9` through `$B7C2`? Direct searches found none, but an indirect writer remains possible.
- What continuous approach and playback order or rate connect MAN's contact and carried stills? The selected stopped reloads do not establish them, and no exact `$6C` hardware-sprite shape match was found.
- Which minimap symbols and colour key identify each cast member and the landing pad, and what play decision follows? The recorded bottom strip does not settle those rules.
- Besides the specific questions above, these documented claims remain unverified and are grouped here rather than promoted to individual page sections: mission and landing rules; starting from the Hall of Fame, backwards fire, entry colour sequence, the 60-second entry and RESET behaviour; other cloak keys, invulnerability and its warning; strata victims and released trailers; men walking, the help whistle and attack arrow; Planter/Nemesite, spore/trailer, Blunder Storm, Nmeye, Anti-Matter and volcano behaviour; alien bombs and the matching-velocity contradiction; the scanner and remaining panel rules; wave-end, consignment, bonus and start-count details; carried-man replacement after life loss; and collision imprecision/bitmap construction.
