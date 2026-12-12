# Skool Daze — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `20-features`: "every documented feature you cannot find in the binary": running in corridors, which the instructions punish and no lines reason covers, stayed a lead instead of a Discoveries section, since the instructions' sentence could not be re-read to quote.
- `75-review`: "check any claim a repair adds against the code or a live run": how Eric reaches each floor's shields was traced in the port's code before it reached two pages, and a sentence about the Map Room's missing board was cut when the code did not settle it.
- `70-minisite`: "is shown happening in a state normal play reaches": the jump bug went on Discoveries only after one jump in a game ran `$EAEB`, `$F562` and `$FE52` and never `$FE62`.
- `70-minisite`: "the runs, passes and cases that checked it go in": the Play tab's paragraph about the lockstep runs was cut to a sentence; the runs stay in `facts.md`.

## What was changed in the kit

- `kit/lessons/2026-12-12-skool-daze.md`: two lessons, recording a routine with its callers' registers, and testing walk and run speed by passes per step.

## Candidates

- **A widget button that fails on data the page does not carry.**
  Discoveries carries the story bytes a widget decodes, and the block
  stopped 21 bytes short of the third story: its button threw, and the
  page kept showing the first story. `test_pages.js` held every byte the
  page carried to the listing, so it passed; nothing pressed the button
  until the reader did. The browser check now presses every button on
  every page. A skill line would say: a page that carries bytes for its
  widgets gets a browser check that presses each control once, since a
  test of the bytes cannot see the bytes that are missing.
- **A speed figure for sound code in contended memory.** The page's
  pacing priced the bell and the tunes from uncontended T-states and ran
  them too fast; the factor (1.518 while the picture is drawn) had to be
  measured on the kit's machine. The reference skill states the
  contention; a Play tab's pacing step could say to measure it for any
  stretch that runs in `$4000-$7FFF` on a 48K.

## Maintainer asks

- #1063: Stop the phone Contents button covering the Play screen.

## What cost the most time

The walk and run test in `test_play.js`: a line in `play.md` saying that a held-key speed test counts passes per step, never steps in a fixed time, would have saved an hour of chasing key repeat and frozen frames.

## Tools

ZEsarUX 13.0 (Linux x86_64 release), 47 of 50 emulator checks; SkoolKit
10.2 for the control file; Node 22.23.5 and Python 3.13.18 on Ubuntu
24.04 in a hosted container. spectrumcomputing.co.uk answered automated
fetches with a bot check page on 12 December 2026, later in the run than
the first reading of the game's entry.
