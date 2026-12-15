# Attack of the Mutant Camels — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `60-verify`: "A negative result is a claim about your search, not about the binary": the manual's "range is critical" had no distance test behind it in `move_bullet`; rather than write that the rule is not in the code, I counted hits by `camel_x` in VICE and found the missing `SEC` that makes a camel on the right of the screen unhittable.
- `70-minisite`: "A `Bug:` is shown happening in a state normal play reaches": the range and LLAMA findings were headed `Bug:` only once an input-only replay showed each.
- `70-minisite`: "It gathers what others wrote, and links back to every piece": the Overview links C64-Mark's disassembly, mwenge's repository, the Konix source and Digital Trends, and credits C64-Mark with the mid-jump call and the reading of the unused bolt shapes.
- `60-verify`: "Silver needs the measure, not the mark": the sample's 4 in 60 is published as it is, and the audit is recommended in `TODO.md` rather than run unasked.

## What was changed in the kit

None. The lesson is in `kit/lessons/2026-12-15-attack-of-the-mutant-camels.md`.

## Candidates

- **A replay's readout described a state the variable no longer held.**
  The scenes' readout named "camel 16 at camel_x 59" in the hyperwarp,
  where the camel-in-view byte ($23) holds $10 as a counter. Nothing
  failed; the reader review caught it. A skill would say: a page's readout
  shows a variable's meaning only in the states where the code gives it
  that meaning, and the scene test checks the readout in every scene.
- **A readout counted samples where the reader counts events.** The range
  replay counted each call of the hit test with the bullet on the camel
  (about four a bullet), so "126 times, 35 hits" read as a poor hit rate.
  Counting bullets (from `launch_bullet`) made the two sides comparable.

- **A test that reads a machine ROM fails in CI.** The check of the port's
  copy of the KERNAL against the ROM was first `test_kernal.js`; CI installs
  no emulator, so under `KIT_REQUIRE_TOOLS` it failed for want of the ROM.
  It is now `port/check_kernal.js`, run by hand, as the Alter Ego port's
  `t-kernal.js` is. A sentence in `kit/skills/core/70-minisite/play.md`
  saying that a check against a ROM stays outside the test pattern would
  have saved a CI round.

## Maintainer asks

None.

## What cost the most time

The replays' fast-forward: with no watch list, `C64.videoMemory`'s `at`
compares all 64 KB of memory on every line, so running a scene ahead to its
first frame cost 13.9 ms a frame in Chromium against 3.4 without it. The
page's runtime now skips `at` until three frames before the frame it draws
(`track` in `reference/amc-play.js`). A sentence in
`kit/skills/core/70-minisite/play.md`, "Memory as the beam meets it", saying
that a run to a frame the page will not draw can skip `at`, would have saved
an hour.

## Notes for the next run

- The kit's C64 needed the game's interrupt to end in the port's copy of the
  KERNAL ($EA31, and $EA34 on the first title page): hooks there run
  `AmcCore.kernal` on the CPU they are given. Hooks act on the cpu passed to
  them, not the machine's own; `forCycles` advances a line at a time; a sync
  resets the interrupt byte; input lands at the first sync of a batch.
- The tape shows no loading picture; there is no Levels tab, as every sector
  is the same landscape.
- Host: Linux 6.18 x86_64 in a cloud container, Xvfb display, VICE 3.10 with
  vice-mcp v4.0.0, regenerator2000 0.9.20, node 22.23.5.
