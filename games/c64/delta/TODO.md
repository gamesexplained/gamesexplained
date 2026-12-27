# Delta — TODO

Tier: **Platinum**. A Silver (coverage 100 %, `facts.md` verified, every
feature confirmed, live or explicitly open, minisite built, copy
`agent-draft`, coverage and verify on a proven model) whose Play tab is
the whole game, held to the game's own code by `test_play.js`.

## For Diamond

A human curates the pages section by section (`kit/START.md`, the
`curate` step) and records it in `copy` and `steward`.

## Open

- "Delta Patrol", the US release, is not identified in this image.
- The crash after a game over in the shop (`facts.md`, Corner cases) was
  reached on the kit's C64 with the joystick alone. It has not been tried in VICE or on a C64.
- A stage picker for the Play tab.

## Ideas for the page

- The attack-wave player on `levels.html` carries every stage but 29, which
  differs from VICE (below). The recording
  run (`work/waves/record.js`, `pack.js`) covers all 32 stages and
  `work/waves/compare2.js` compares them with VICE; a stage that is made to
  match goes in by copying its file into `reference/waves/` and adding it
  to `STAGES` in `reference/delta-waves.js`.
  Later stages start from the VICE snapshots `delta_stageNN` that
  `vice_stage.py` saves at each stage's first frame (in the gitignored
  `tools/vice-home/`); without them, one pass from `wave1_start` remakes
  them, or VICE can be started from the machine's own state at the stage.
  Stages 14, 19, 20 and 25 first differed because VICE's own play had
  reached them with different game state (the random pointer `$8F` among
  about 900 bytes; every VICE snapshot from stage 15 on descends from
  VICE's own play of stage 14). Started from the machine's memory at a
  group's first frame (`work/waves/state_at.js`, `inject.py`, at
  `irq_band_first` `$1888` with the machine's stack pointer), they match.
  Stage 29 does not: from the machine's state at list 90, VICE drifts
  within the group (two samples ahead by its end, the last enemy in slot 6
  instead of 7), and the enemy entering at list 91 comes alive a frame
  apart. Probably the cycles the video chip takes, which the machine does
  not model; not settled.
- The title's sprite lettering placed as the title screen shows it; the
  Graphics tab draws the stored blocks one under the next.
- The trainer patch in `cheats.md`, tried live.
- Leads kept off the pages: a second flag read for the wrong enemy is told in
  words on Discoveries, with no demonstration; the code that nothing reaches
  (`$175E`, `$3D13`, `$9D77`) shows a player nothing.
- The reader review (`kit/skills/core/75-review`) by an agent that wrote none of
  the pages.
