# Chef — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `60-verify`: "A wrong comment is usually one belief written down more than once": after the sample found one stale "never ran", I checked every "never ran" in the notes against the last coverage run and corrected three more.
- `steps`: "A branch that runs only when an input changes between two readings with no checkpoint between them cannot be reached": the play test lists read_r4's empty second reading ($0466) as unreachable and names the states the sessions do reach instead.
- `gnw-reference`: "read the driver before taking a skip as": Chef's driver names no left and right on alpha and beta at all, and its BA port is the Infinite Lives pad, active low; the boot script and the port's pins follow the driver, not the earlier games.
- `steps`: "Yield on every loop the program can stay in while a button is held": the port yields in the wait for a game's button to be let go, in Time held and in power on's two waits, as well as in the game's and the setting's loops.

## What was changed in the kit

- `kit/gnw/gnw_server.mjs`: a pin no button is wired to reads 1, as MAME reads a port the driver leaves out. Chef waits at power on while beta reads low and wires nothing to beta, so with the server reading 0 the unit never left its first screen.
- `kit/skills/gnw/gnw-reference/SKILL.md`: under "The buttons", a pin the driver leaves out reads 1 in MAME, and a game may wait on one at power on; the kit's server does the same.
- `kit/skills/gnw/steps/SKILL.md`: the `simulator` row says to clear `halt` as well as setting `pc`, `rsub`, `stack` and `skip` to run one routine alone, since a copy of a sleeping chip runs nothing until it wakes. It would have mattered for `games/gnw/fire`, whose `test_speed.js` clears it, as do Octopus's, Parachute's and Popeye's tests. Lesson: `kit/lessons/2026-12-03-chef.md`.
- `kit/lessons/2026-12-03-chef.md`: the two lessons above.

## Candidates

- **A "never ran" outlives the coverage run it was read from.** The notes were written after a first coverage run with random play; a later run with the look-ahead player reached the places four of them said never ran, and the sample's checker found one of them by reading `cover.json`. The comments read as right because they had been right. A skill could say, in `50-coverage`: "A 'never ran' names a coverage run: check each one against the last run before the sample is drawn." Fire's notes had such comments too ("which never ran in a coverage run of every mode"), but none was found wrong there, so this game is the only one the failure can be named for.

## Maintainer asks

None.

## What cost the most time

The server reading an unwired alpha or beta as 1, which this branch makes it do, would have saved the first fifteen minutes; after that the port and its lockstep took the longest, as they should.

## Notes for the next run

- **TG, DTA, IDIV and ATR act before their cycle is counted.** A port that charges an instruction's cycle and then applies its effect parts from the chip whenever the divider wraps during that cycle. The lockstep found it at once (the 1 Hz flag set in the port and not in the chip, 143 s in), and Parachute's `agent-history.md` records the same; the port's `TG(a)` helper applies the effect first.
- **MAME's SVG for Chef keeps its titles on paths, and two layers and eleven groups carry `translate` transforms.** The segment extractor copied from Fire (`work/tools/segs.py`, not committed) found 11 of 72 segments until it took titles from paths as well as groups and applied the translations.
- **A sleeping copy.** See the lesson; the symptom was every routine timed at the same 10,132 cycles.
- macOS 27.0.1 on Apple silicon, Python 3.9.6, Node 24.18.0, Google Chrome (the Mac's own) for the pictures; check-emulator 9 of 9 on 3 December 2026.
