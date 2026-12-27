# The Last V8 — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `75-review`: "The content itself, drawn or played from its bytes, beside the search that found nothing uses it": after the reader asked for it, the damaged tune got a repaired version on the Music tab (pattern 10's seven bytes put back, which brings the three voices round together), and the demonstration's recorded moves are drawn on Discoveries.
- `70-minisite`: "Give every tune the game stores a button": the eight sound effects the game never asks for have buttons beside the four it uses.

## What was changed in the kit

None.

## Candidates

A timing written into a comment by counting cycles in the head was 14 % out. The speech player's comment said a bit lasts "about 80 cycles", reasoning from the timer threshold alone; running `speech_play` on the kit's 6502 with CIA 2's timer A modelled (a read of `$DD04` returns the latch minus the cycles since the force-load) measured 91.5, because the wait's turns and the restart's store add to every bit. The test that compares the page's decoder with the routine caught it. A skill would say: when a comment states how long a timer-paced loop takes, measure it on the simulator with the timer modelled, rather than from the threshold.

## Maintainer asks

None.

## What cost the most time

Reaching the city and the base needed pokes into the map under the car, because the game has no level select; a note in `kit/skills/c64/steps` on writing the target character under the car's screen cell as a way to reach a map trigger would have saved an hour.

## Operating system and tools

Linux container (claude.ai cloud session), VICE 4.0.0 built for the kit with libraries unpacked into `tools/vice-libs`, Python 3.13, Node with the preinstalled Playwright Chromium.
