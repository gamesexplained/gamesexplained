# Head Over Heels — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

- 16 December 2026, Opus 5.5. Booted the G64 in VICE, took the hand-over
  snapshot at `$5B07` and a play snapshot. The Spectrum disassembly (Simon
  Frankau) and the CPC disassembly (Fred Limouzin) were mapped onto the
  image as leads; most routines match, so names came quickly, but every
  comment was written from the 6502 bytes.
- Coverage reached 100 % after code ranges and then data ranges were
  annotated in batches (briefs and notes kept in the shared project
  folder). The room format took longest: the two flag bits after an object
  code were first read in the wrong order, which decoded rooms that ran
  past their size bytes; reading the Spectrum's ProcEntry fixed it, and all
  301 rooms now end inside their size.
- Sample seed 1612 found 12 wrong of 65, mostly details (a figure read as
  a different quantity, an object function slot off by one); the fixes
  went in by script, with six more nearby.
- The music player was checked against the game's own interrupt path for
  all 35 requests. The frequency table's first ten entries were first
  described as "very low notes"; computing their frequencies showed they
  are out of order instead, and the comment and pages were corrected.
- The victory room `$8D30` was first called the throne room on the Maps
  page; the CPC disassembly's teleport table names it the room on Freedom,
  and the pages now say so.
- 16 December 2026, reader review (Opus, a separate agent that wrote no
  page; findings in `work/reports/reader-review.md`): 19 weaknesses and 3
  missing leads. Fixed: the jump-blip wording on Discoveries and Music; the
  sound buttons now named by what sets them off; the fanfare's tune named
  (Penitentiary, `$CC`) and the guess removed; the wipe and leftovers told
  as fact; the guardian named and placed (room `$4730`, beside the
  Blacktooth crown room); the crowns-screen caption; a worked score
  example; doughnut freezing attributed to the manual; a turn's length
  given; the NO JOYSTICK consequence stated; the prison/castle wording and
  the victory room's world on Maps; "click a row" corrected; the Overview
  subtitle. Left for Gold (in TODO.md): sprites in the pickup tables,
  highlighting the room pairs that share a tick on the map, a step-by-step
  room decode, animation on Graphics, larger labels at phone width, and
  the four special records that differ from the Spectrum (needs the
  comparison written up).
