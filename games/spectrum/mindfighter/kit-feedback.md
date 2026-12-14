# Mindfighter — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "is shown happening in a state normal play reaches": the ten-letter save's crash went on Discoveries only after typed input from the icon screen reset the Spectrum on the game's own code; until then it was a lead in `TODO.md`.
- `70-minisite`: "How the game's loader, unpacker or protection works is not a discovery": I cut How it works' section on the book question's protection and told what gets past it (WHY ME, three unreadable lines) on Discoveries.
- `60-verify`: "A negative result is a claim about your search": `START_TAPE` looked unreferenced; its first byte turned out to be the save header's last, so the "unused" lead became the shared byte.

## What was changed in the kit

- `kit/skills/core/20-features`: leave the game alone for some minutes, at its prompt and in play, and write down what it does with nobody touching it. Lesson: `kit/lessons/2026-12-12-mindfighter.md`. It would also have mattered in games/spectrum/valhalla, whose characters' behaviour came from idle runs.

## Candidates

- A port's lockstep typist that cannot see a timed wait. This game's typist (`port/test/machine.js`, `waiting()`) recognises the key waits by the program counter, and the timed wait spends most of its loop at addresses it leaves out, so at a timed prompt the typed line arrives only after the time has run out once. The lockstep stayed identical, so nothing failed; it showed only when the idle tests counted "Time passed." twice. A skill would say: when the game's key wait has a timeout, check that the test's typist answers it before the time runs out. No other game's folder shows it yet.

## Maintainer asks

None.

## What cost the most time

A kit typist for typed-line games, shared by the platform's lockstep, would have saved the most time: this run wrote its own, with BREAK for the tape and the printer, as each text game's port does.

## Versions

Linux x86_64 (hosted cloud session), Python 3.13.18, Node 22.23.5,
SkoolKit 10.2, ZEsarUX 13.0, Chromium through Playwright.
