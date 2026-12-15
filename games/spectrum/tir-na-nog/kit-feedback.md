# Tir Na Nog — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "each verified live, with the evidence beside it": every Discoveries section got a run on the game's own code before it was written: the hidden door walked through with its key and no crystal, the scorpion tried from all four sides, the antlers dropped before the face, the quartz dropped at Cnoc Suil, key 4 pressed alone.
- `75-review`: "check any claim a repair adds against the code or a live run": the reader doubted the serpent section; running the solution's own route, rather than rereading the code, showed the solution right and turned the section round, and the guardian it pointed to was run live before a section was written.

## What was changed in the kit

- `kit/lessons/2026-12-15-tir-na-nog.md`.

## Candidates

A walkthrough's claim judged by the wrong test. The solution says the
daisy keeps the serpent from harming you. A test that walked towards the
serpent with the daisy, from the front, died, and the page said the
solution was wrong. The solution's own route goes in by a hidden door
that the daisy opens, past the serpent, where it cannot strike. The
reader review caught it. A skill would say, in `60-verify` or the
Discoveries part of `70-minisite`: when a claim from a manual or a
walkthrough seems refuted, run it the way the source describes, from
where it starts, before writing that it is wrong. No other game folder
could be named where it mattered.

A test that sees nothing because it moved one way only. The room
guardian rises at one point and strikes only at the point one unit
nearer the door, so a test that walked into the room saw no guardian at
all; it strikes on the way out. A skill would say: when a creature or a
trap shows nothing in a test, walk back the way you came as well. No
other game folder could be named.

## Maintainer asks

- **Add a kit script that puts a game's port into its non-Play pages.** A Platinum game's widgets on How it works, Discoveries, Graphics and Map should draw with the same port the Play tab runs. Tir Na Nog does it with a script of its own (`port/scripts/build-pages.js`, which writes each `port/src` file between `<!-- port:begin -->` and `<!-- port:end -->` markers) and a test that holds the copies equal (`test_pages.js`, with `g.sameBlock`). A kit script beside `kit/scripts/port_check.js` would save each Platinum run writing both, and `test_kit.py` could check that no page carries an old copy.
- **Give the Spectrum kit a helper for live tests that places the hero.** Each live test here (a hidden door, the serpent, a guardian, a face, Cnoc Suil) began with a new script that called up the options, wrote the area, the place and the camera, put objects in the hero's hands and resumed (`games/spectrum/tir-na-nog/port/test/lib.js`, `teleport`, `teleportDoor`, `give`). A platform-level pattern in `kit/skills/spectrum/` for "put the player here with these things, then press keys and watch these addresses" would make the Discoveries tests cheaper for every game.

## What cost the most time

A kit pattern for live tests that put the player at a place with given objects and then press keys and watch addresses would have saved the most time, since every Discoveries claim needed one written from scratch.

## Operating system and tools

Linux x86_64 (Claude Code cloud container), Python 3.13, node 22,
ZEsarUX 13.0 release build, SkoolKit 10.2. Nothing outside `tools/` and
`/tmp`. The kit machine (`kit/spectrum/machine.js`) names keys in upper
case: `'x'` pressed CAPS SHIFT and made the hero thrust, not walk.
