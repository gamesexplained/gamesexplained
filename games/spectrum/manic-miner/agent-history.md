# Manic Miner — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 12 December 2026 · claude-opus-5-5, a hosted cloud session, aiming for Platinum

**Setup.** ZEsarUX 13.0 and SkoolKit 10.2 in `tools/`. `check-emulator` gave
47 of 50; the three failures (count-while-running, load-keeps-frame-phase,
warp) each have a workaround in `kit/skills/spectrum/tool-zesarux`, and none
mattered for a game that runs with interrupts off. The tape is TOSEC's
Bug-Byte original; the `[a]`, `[a3]` and alternate-cover copies differ only in
`mm1` (a MANIC title in colour cells), and the Software Projects re-release
differs from this `MM2` in 7,053 bytes and was left alone.

**Orient and coverage.** `$8400` is `DI` and nothing turns interrupts back on,
so every pass of the main loop takes as long as its work; the pass times in
`facts.md` were measured live. The screen buffers at `$5C00`-`$7FFF` are
built every pass and are excluded from coverage with their reasons in
`game.json`. The leftover assembler source at `$934C`-`$9CFF` was decoded
early, and its labels (`SHEET`, `NOMEN`, `EUGHGT`, `CHEAT`, `MANDEAD`,
`ENDGAM`, `FEET`) became the listing's names. Coverage reached 100 %.

**Verify.** A cold session of the same model sampled 88 of the 615 comments
in three strata; 6 were wrong in a detail, and each was fixed with the
comments that repeated it.

**The Play tab.** The port is `port/src/mm.js`, one function per routine,
on the game's own memory, run in lockstep with the game through
`kit/spectrum/lockstep.js`. Writing it found two faults in the listing: the
routine at `$8B82` shared the name `willy_cell` with the variable at `$806C`
(now `set_willy_cell`), and the comment on `$8073` said every sound sends the
border colour, where four do not. The page's pace was within 0.38 % of the
game's over 600 passes.

**The other tabs.** Every widget runs the same port, through a second
shared block, `port/page/view.js` (`MMView.scene` records a stretch of play
as beeper edges and screens), embedded in each page by
`port/scripts/embed.js`. The Overview was written from magazine scans on
Spectrum Computing (Popular Computing Weekly, Computer and Video Games,
Personal Computer News, Home Computing Weekly, Sinclair User 21 and 33). The
TCRF page could not be fetched from this session, and is a lead in `TODO.md`.

Wrong turns while building them:
- The guardian demonstration first stood Willy in Central Cavern, where the
  conveyor carried him off. The Processing Plant, row 13, column 29, keeps
  him still.
- The Kong Beast run killed Willy at pass 27 (the lower guardian reached his
  start), and Eugene's Lair killed him at pass 44: both now park him where
  no guardian goes.
- Skylab Landing Bay with its leftover guardians put back kills Willy on
  the first pass, so the widget had no frame and threw. It now runs a pass
  first and shows the picture the deadly pass built.
- A Graphics line said the vertical guardians of caverns 10 and 16 used
  pictures 0-3; those caverns have none. Running every cavern with the port
  showed that every cavern draws all eight of its guardian pictures, which
  also overturned the lead that pictures 0-3 went unused.
- The music copy said the title tune plays "two notes at once". In 36 of
  the 95 notes the two counts are one apart (a wavering unison), so the
  copy now says two pitches.
- The jump readout said the floor test came on "passes 13 and 16"; it is
  when the jump count reaches 13 and 16, which is the 14th pass in the
  stepper.

**Reader review** (`75-review`, claude-opus-5-5, cold, report in
`work/reports/reader-review.md`). It found about thirty weaknesses. Fixed:
- Sound and Jumping showed the title screen where the cavern belonged:
  the screen keeps the title until the first pass copies the cavern there.
  `MMView.scene` takes `warm` passes first, and `test_play.js` fails a frame
  that still holds the title.
- Caverns gave the wrong reason for The Final Barrier's sky: `draw_cavern`
  tests the cavern number at `$8AAC`, it does not fall back on a colour
  mismatch.
- The Kong run now tries the right switch first, then the left, then the
  right, and the page says the opened wall lets a guardian through
  (`$6F` to `$72`).
- Solar Power Generator: the page said the beam empties the air "about five
  times as fast". The port says 9 ticks a pass standing in it (two cells)
  and 13 falling through it (three); Willy now stands in the beam.
- Discoveries decodes the title tune's `DB` lines (790-920) at `$8000`,
  marks lines 4230-4330 (the cheat's `CP 20`) and 4910-4920 (the death's
  `OR 16` lost to `XOR A`), and rings what the leftovers bring back.
- The music canvas was black before Play (a guard on the last note drawn
  skipped the first draw); the Sound bar now shows the number behind each
  note; the guardian close-up draws Willy's and the guardian's pixels in
  their own colours, with overlap in red.
- Copy: tune-off consequence (2 min 34 s against 2 min 21 s of air), the
  tune staying off, T-states defined, conveyors, the portal's exact cell,
  `Bytes: MM2` black on black, the cheat skipping the ending,
  `POKE 35136,0`, and the hard sentences it quoted.

Answered without a change:
- The ball view has no axis labels: it is the site's shared `NoteBounce`
  view, the same on every game.
- The jump stepper keeps the whole screen rather than a close-up: the
  ledge it lands on is part of the point.
- No thumbnail per row of the caverns table: each name now shows that
  cavern in the viewer above it.
- The floating Contents button covering a line of text is the site's
  template, not this page; it is a maintainer ask in `kit-feedback.md`.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
