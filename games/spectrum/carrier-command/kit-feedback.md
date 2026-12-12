# Carrier Command — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `kit/skills/core/70-minisite/fast-cpu.md`: "Hold the followed speed to the speed the game plans for": it led to the frame limiter's count of 7 as the speed, not the 128's 9 frames a pass.
- `kit/skills/core/70-minisite/fast-cpu.md`: "Find what still jumps once a step by listing it, not by playing": the once-a-step check in `test_fast.js` lists the only bytes that may change on a step's later loops, and the sea's pattern, the steering and the messages got plug-in points that run them once a step.
- `kit/skills/core/70-minisite`: "A bug only a forced setup has shown (a poked variable, a routine called directly) is a lead": the Omega's stuck leave step and the target search stayed in `facts.md`, off the page.
- `kit/skills/core/70-minisite`: "How the game's loader, unpacker or protection works is not a discovery and gets no section on any page": the Overview's section on the manual's word was cut, and the language menu told as the secret.
- `kit/skills/core/70-minisite/overview.md`: "Link the page of the scan itself, not the front of the issue": every magazine source on the Overview links the scanned page it quotes.

## What was changed in the kit

- `site/lib/ay.js`: plays the AY's envelope (shapes 0 to 15, a restart on every write to register 13, which `pack()` now keeps), from the GI data manual; `kit/spectrum/test_ay.js` tests it, and `kit/skills/spectrum/steps` says it is not measured against a real chip. Without it the title tune's 752 envelope writes played as silence or a flat tone.
- `kit/skills/core/70-minisite/fast-cpu.md`: four rules from this game, told in `kit/lessons/2026-12-12-carrier-command.md`: tick just before an interrupt that shows the view; a wait for the interrupt's copy does not hold the loop; a frame limiter that counts interrupts gives the planned speed, and a clock that counts them runs slow on a machine that loses them; one routine that moves the whole world runs once a step, its moves given out in shares. Where it would have mattered too: games/spectrum/driller (its clock counts interrupts).

## Candidates

None.

## Maintainer asks

- **Measure the AY envelope in site/lib/ay.js against ZEsarUX or a real chip.** The envelope follows the GI data manual's description; nobody has compared its timing or its shapes 8 to 15 with an emulator's AY or a 128's output. A Spectrum game whose music uses the envelope (Carrier Command's title tune) may play slightly off. Record the same writes through ZEsarUX's AY and compare.

## What cost the most time

A Spectrum 128 test helper that runs a game from its tape's hand-over to play, with the manual's word typed and the first pass reached, as `port/test/lib.js` does here, would have saved the most time; each 128 run writes its own.
