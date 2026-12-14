# Sabre Wulf — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "A `Bug:` is shown happening in a state normal play reaches": I ran six games from the menu with a seeded random player before giving the bush fire and the chaser their Bug sections, and rewrote both so they state what ordinary play does.
- `75-review`: "A lead the reader found missing from the list joins it, with its outcome": six leads the reader named (the orchids' protection, the extra life, the colour cells, the row wrap, the temples, the natives' jumps) went into the leads list, and four reached the pages.
- `70-minisite`: "leave research process in the notes": the Discoveries paragraphs that described how many seeded games showed each finding moved to `facts.md`, "Live tests".

## What was changed in the kit

Nothing. Five other Spectrum games were being worked on at the same time, so this branch touches
only this game's folder; the one change worth making is a maintainer ask below.

## Candidates

- **Copy written from memory of the analysis rather than from `facts.md`.** Six statements in the
  first drafts read as right and were wrong (the death noise's length, how many rooms two amulet
  sets share, a chaser's jump, how the immortals move, the missing pieces' colour, which creatures
  jump at once). Each was a number or a rule restated while writing a section, not copied from
  `facts.md`. Some I caught while checking the widgets against the port, and the reader
  review caught the rest. The skill would say: when a section states a number or a rule, find it in
  `facts.md` first, and if it is not there, measure it with the port or the machine and add it
  there before the page says it. I cannot name a second game folder where this went wrong.

## Maintainer asks

- #1061: let a lockstep hook tell when the look-ahead copy of the machine runs it, so a probe's counts are not doubled.

## What cost the most time

A `lookahead` flag on the lockstep's copy of the machine would have saved the time spent working out
why the probes' counts did not add up.

## System

Linux 6.18 x86_64, Ubuntu 24.04, a hosted cloud session with no display. ZEsarUX 13.0 needed
`libsdl1.2debian` from apt there, the only install outside `tools/`. Python 3.13.18, Node 22.23.5,
SkoolKit 10.2, Chromium through the session's Playwright for the browser checks.
