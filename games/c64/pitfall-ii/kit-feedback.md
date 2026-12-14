# Pitfall II — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `10-orient`: "A packed program may pass through several hand-overs": the first stop at the `ACTIVISION` file's entry ($86B2) was a second loader stage, so I traced on to its return into the cartridge's start ($8009) and took the hand-over there.
- `60-verify`: "A wrong comment is usually one belief written down more than once": the sample's wrong `on_floor` comment led to six other comments that shared the reading of the floor flag, corrected together.
- `70-minisite`: "Draw from the memory the game draws from": the listing holds the cartridge as handed over, without the rows and sprites the game builds at start, so the pages run the game's own start-up code for them instead of drawing from the listing's bytes.
- `10-orient`: "power-cycle (a hard reset) before any boot whose memory you will read": a read of RAM straight after a hard reset showed VICE's fill pattern, which proved that the stray bytes at $2000-$3FFF came from the loader and could be excluded.

## What was changed in the kit

- `kit/lessons/2026-12-03-pitfall-ii.md`: two lessons, on map tables indexed with different offsets and on zone tables whose meaning a flag switches.

## Candidates

- **Tables of one map indexed with different offsets.** The picture of each map cell was indexed three rows ahead of the cell's floor and contents, and the first comments gave all three the same row numbers; the sample's checker caught it. The skill would say, in `50-coverage` step 2: when two tables describe the same grid, compare their readers' index arithmetic before writing that they share an index. No other game folder could be named for it.

## Maintainer asks

None.

## What cost the most time

Harry's 30 state handlers: a script in `kit/c64/` that logs a few zero-page bytes frame by frame under a scripted joystick (this run wrote one, `work/trace.py`) would have named the states in minutes instead of by reading every handler.

## Operating system and tools

A Claude cloud container on Ubuntu 24.04.5 x86_64, no display. vice-mcp v4.0.0 (`v4.0.0-linux-x86_64-gui.zip`), 57 of 57 in `check-emulator`, as `kit/c64/INSTALL.md` already records; the runtime libraries the container lacked were unpacked into `tools/vice-libs` as the notes say, after an `apt-get update`. regenerator2000 0.9.20 compiled from crates.io in about four minutes with `CARGO_HTTP_PROXY` and `CARGO_HTTP_CAINFO` set. The checker for the sample was meant to run on claude-fable-5-2, the strongest model the session offered; its first call failed for lack of usage credit, and it ran on claude-opus-5-5 instead.
