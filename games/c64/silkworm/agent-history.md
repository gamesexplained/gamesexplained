# Silkworm — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. `facts.md` and `features.md` state current truth only.

- **The disk.** Four files behind a protection check. Both packed files are
  frozen memory of a stopped machine; the game is ready at `$0920`, where
  `work/entry.vsf` was taken. Every other sector holds the formatter's
  filler.
- **Playing it.** A scripted player in VICE could not be replayed, because
  its inputs came by the wall clock. The kit's model of the machine ran the
  game some 80 times faster than real time, and twelve whole games on it
  gave the map of code that ran.
- **The crash.** The first crash came in a game with the lives topped up,
  so it was only a lead. A player that looks a second ahead and uses the
  joystick alone (`work/honest.js`) then met it within ten games. An early
  report from that script was false: it sampled a pointer in the middle of
  its update. Checking the program's own bytes settled it. The recorded
  moves give the same crash from the committed listing, but only with the
  registers the loader leaves (stack pointer, video chip) and the video
  chip's fetches switched on, since the random numbers follow the raster.
- **Shapes read twice.** `$DF` and `$E0` were first labelled "100 PTS.".
  Drawn side by side for the Graphics tab they read "10000 Pts.".
- **A silent effect.** The table entry `$80` for gunfire had been described
  as "waveform and gate" without anyone looking at the gate. Building the
  sound buttons showed it.
- **The sample.** 14 of 60 comments wrong in a detail (`facts.md`). Most
  were boundary mistakes: which item is first, how many entries, left or
  right.
- **Zzap!'s soundtrack.** The magazine praises music by Ben Daglish on the
  C64. The register census, the disk's files and the free sectors hold
  none. The scan was read to be sure that the text layer had it right.
- **The reader review.** One reader on an Opus model, which wrote none of
  the pages, made 14 findings. The best: the pages said that late waves send
  attacks two or three times as often, taken from `choice_delay`; counting
  them showed about as many in wave 11 as in wave 1. The section now says
  so. The head of the third boss that kept vanishing turned out to be the
  game's own sprite limit. New scenes show the permanent upgrades and the
  turret's flag, a section gives the 200 points for every hit, "homing
  shot" became "aimed shot" on the pages (the labels in the listing keep
  the old word), and the phone tables were rebuilt. Left as they are: the
  boss scenes keep the wave's sky, and their captions or texts say that it
  is black in the game, except for the last boss and the third one.

## 30 December 2026: the Sound tab

The sound section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.
