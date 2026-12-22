# Shinobi — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 2026-12-21 to 2026-12-22, Silver run (claude-opus-5-5)

- The disk boots through BOOT (an error-21 check on track 1 sector 0), A7
  (loading picture and tune) and SHINOBI, the engine at `$0801`. Each
  mission is a file of its own, so the game was split into six parts: the
  engine, with the title and bonus stage, and `mission-1` to `mission-5`,
  each snapshot taken in play of that mission.
- The engine was annotated first; mission 1 was then carried to the other
  missions, whose files share layout but not code. Renaming engine labels
  later left the mission listings' operands stale: `listing.py --relabel`
  on each mission fixed what `check_listing.py` reported.
- The cheat (seven keys) was found in check_cheat and used to reach every
  boss. The first try at the ending failed because mission 5's boss stage
  sets boss_power to 5 as it starts; waiting for that, then poking `$31`
  to 1, reached the ending, whose story and credits were then read live.
- Several comments first called show_caption calls "sounds" (a register
  the captions share); the sample and a re-read of the caption table
  corrected them and the claims about which captions are unused.
- The sample (seed 2212) found 17 of 60 comments wrong, among them the
  respawn of killed enemies (update_objects puts their spawn mark back),
  which the Gameplay text had stated the other way.
- Graphics: a mission's listing holds only the mission file's bytes, so
  the viewer lays it over the engine's listing; missions 4 and 5 copy
  their enemies' shapes into frames `$91` on at the start of each round,
  and the viewer does the same. place_big_ninja's pointers run `$F6` to
  `$FD` (an SBC whose operand the loop writes), not `$FC` to `$FF` as a
  first comment said.

## Reader review (claude-opus-5-5, 2026-12-22)

One reader that wrote none of the pages read the built site
(`work/reports/reader-review.md`): 22 findings and five leads. Settled:

- Fixed: the pause (holding C while paused steps the colours; it is not a
  flash, and read_input's comment said the same wrong thing), PRACTICE OR
  DEMO (shown as a bonus stage's wipe ends), the TINY WILLIAMS credit
  (stated as the ending spells it, on every page), the loading picture's
  alt text, an unsourced claim about the Virgin label, eight kinds of
  enemy (not a dozen), the ninja row's timing and its exceptions, the
  176 block shapes, the big jump's steps, the bugs' visible effect (the
  fighter's left as not checked in play), the boss shapes' explanation,
  testing notes moved off Discoveries, the Oxford commas, the unlinked
  mentions, and save_spawns's comment.
- Added from the leads: the two-player wait for a new mission (from
  next_turn, not seen live), SPECIAL BONUS in facts.md, mission 2's moving
  water and mission 5's lights in the Maps captions.
- Left: naming every object frame on Graphics (the frame tables do not
  say which type uses which frame; Gameplay names the kinds), and a
  picture of each enemy in Gameplay's table.
