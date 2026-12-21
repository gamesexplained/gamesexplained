# Friday the 13th — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 9 November 2026 (Bronze run)

- Linux x86_64 cloud container. The six runtime libraries the emulator lacked were unpacked into `tools/vice-libs` with `apt-get download` and `dpkg-deb -x`, as `kit/c64/INSTALL.md` says.
- A snapshot loaded into the emulator stays paused. The first random-play run sent joystick input to a stopped machine and nothing moved.
- Code was found by recording what ran during seven minutes of random joystick and fire presses, then `r2000.py --seed`. It reached the church, the graveyard and the outdoor scenes, and 8,719 bytes ran.

## 9 to 10 November 2026 (Silver run)

- The thread switched to a proven model for coverage, verify and the pages; the 40-sweep stays recorded on the first model.
- The intro and the game were split into two parts. The disassembler traced the jumps to `$EA31` and to `$0900` into data; both ranges were retyped or excluded.
- Data spans were cut short at the disassembler's boundaries until labels were added every 1 KB.
- The 60-comment sample (seed 1310) found 14 wrong in a detail; all were fixed. While building the pages, the run found and fixed more: the danger clock and the counters beside it are counted on every other pass; the "outdoor fence" routines cover doorways on a building's outer edge; `$08BC` is sprite priority; the score is stored least significant first.
- The reference screenshot `play-church.png` shows room 39; the round starts in room 38.
- Running `round_won` on the kit's processor found the 2,560-point bonus for a round with no survivors. Reading `draw_fear_head` found the calm head at fear 80. A live test showed Jason choosing a dead friend.
- A text dump of the disassembly (`work/code.txt`) taken early went stale as blocks were retyped; read `listing.json` instead.
- Euan supplied a cartridge conversion (.crt, Magic Desk, "STATMAT 2025"). `kit/c64/crt.py` read it; banks 0-7 are the game's 64 KB at their own addresses, so a straight byte compare against the game part's listing settled that the game code matches. Kept in `work/crt/`, gitignored.

## 10 November 2026 (Gold pass 1)

Euan went through the four pages one at a time and approved the changes for each. Overview: Jason's section moved up and the opening links to every section. Discoveries: a labelled strip for the dead victim's second death, links to the Overview, an Oddities section, and a live test of the safe-room quirk (with `$09ED` at 0 a touch did nothing; at 1 it sent the friend to shelter from another building). Maps: door and start-room labels, and the buildings named the lodge, the church and the barn after how they look, since the game names none. Graphics: a walking strip with a pause button, the sprite sheet split by look, Jason's body at `$D3` and the figure in the cross's pair `$FF` noted, and links to the Overview.

## 10 November 2026 (layout)

Euan asked for his own layout, the one The Goonies and Darkman use. The Overview became four story sections (the game, the people behind it, the reception, what the reviewers did not see) with numbered sources on a new `about-layout.html`; the mechanics moved to Gameplay, the controls to Controls, the tunes and the scream to Music, and the room beside the emulator's screenshot to Maps. A search of Wikipedia, GameBase64, Every Game Going, MobyGames, World of Spectrum and the Centre for Computing History found no programmer, artist or musician credited for any version; MobyGames credits only the Spectrum cover artist.

## 15 November 2026 (Aaron's asks)

Aaron asked for the walk in the Graphics tab to face the right way, Jason in black, the weapons left white, the two body pictures named for what they are, a jumpscare on the page, and a view of the whole camp as Jason hunts. The listing had `walk_frame_offset` the wrong way round, and the page drew from it; both are corrected. The camp view runs whole rounds of the game's own loop on the kit's 6502, and it was there that Jason first showed up standing still in room 11 for the rest of a round; poking the same memory into the game in VICE held him there too. The music fix that came out of the same asks is the site's sound player's, in its own pull request.

## Reader review, 21 December 2026

A reader that wrote none of the pages (kit step 75-review, Opus 5.5) found 11 points and 5 missing findings. Fixed: the dead-victim and shelter-anywhere Discoveries now state the finding instead of the test; the counsellors' weapon swap is described by its damage (it is no weakness); the jumpscare looks only at the highest-numbered body; shelter time in seconds and points added; tune 4's $FF explained in rooms; ten weapons, not eleven; Jason gains 3 strength when he gives up; Wikipedia's "random character each round" set against the code; "bonus line still says 0" cut (no source); Overview links Discoveries. The phone layout of the camp maps and a cartridge note are in TODO.md.
