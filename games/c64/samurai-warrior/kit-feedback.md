# Samurai Warrior — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `75-review`: "check any claim a repair adds against the code or a live run": giving Usagi a ryo at 1 karma, to test the stream section's rule on a second case, ended the game, so the section's explanation was rewritten to the test at the next step.
- `70-minisite`: "a claim by a maker or a magazine that the code confirms or contradicts": the Overview sets Zzap!64's four sentences about karma beside the code, which found the spider and the gambler as exceptions.
- `70-minisite`: "A fan's or a researcher's work on the game": the Overview gives Hardcore Gaming 101's article and the Time Extension feature a section of their own.

## What was changed in the kit

- `kit/c64/machine.js` answers a key scan made the other way round (port B driven, port A read) as the machine does, and `kit/c64/lockstep.js` compares port B too, held by `kit/c64/test_machine_keys_reverse.js`. The game checks every key both ways, so no key worked on the kit's C64 until then; the failure showed itself.
- `kit/lessons/2026-12-16-samurai-warrior.md`: the run's three lessons (calling a routine at a pass, checking an explanation on a second case, a starting value the setup code replaces).

## Candidates

- A table of starting values read as the truth. The page gave Usagi 6 health from the table of each kind's health; the code that starts a game sets 9. The reader review caught it from the screenshots. A skill could say: when a page gives a starting value from a table, read it live at that moment. No other game folder shows the same mistake yet, so the lesson file holds it.
- A call injected into a running game by pushing a return address. It changed A at the main loop's pass check and made the loop run many passes a frame, which produced a false finding (`agent-history.md`). Other games' tests call routines with `cpu.call`, but none is known to have met this; #1162 asks for a helper that removes the chance.

## Maintainer asks

- #1162: kit/c64: Add a machine.js helper that calls a game routine at a pass
- #1163: kit: List the comments symbols_export.py rewords before it writes

## What cost the most time

A helper in `kit/c64/machine.js` that calls a game routine at a pass with the registers kept (#1162) would have saved the hours spent on a false finding about the child's thanks.

## Operating system and tools

Linux x86_64 (Ubuntu 24.04, cloud container), with the emulator and disassembler releases `game.json` names, and Node 22. `python3 kit/scripts/test_kit.py --changed` ran 133 tests and took more than ten minutes, because this branch changes `kit/c64/machine.js`, which every C64 game's tests load. One of them, `games/spectrum/the-lords-of-midnight/test_play.js`, failed in this container for want of SkoolKit's 48K ROM, which the container lacks and CI installs.
