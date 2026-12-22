# Bionic Commando — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 21 December 2026 (Opus 5.5)

- The contributor's folder held two images under one name: `(pal)(!)`,
  the European disk from Go! (Software Creations), and `(!)`, the
  American conversion released by Capcom USA, a different program. The
  run took the European one, the one the C64 press reviewed in 1988.
- The game is a freezer-style memory image (`P`) behind an encrypted
  boot file; the stage files are plain KERNAL loads, so the parts were
  found by reading `load_stage_files` and setting `$58`/`$81` before the
  game's own change of stage at `$17C7`.
- Wrong turns, corrected in place: `$26B5`/`$26D2` first read as sprite
  setters (they set the title's colour-bar pointers); `$2107` first read
  as losing a life (it is `time_up`); tables of patched JSR targets
  first disassembled as code; a block of KERNAL-call targets in the
  loader typed as code inside sprite data. The features table's early
  note "time `$1661`" was wrong: `$1661` is the flag that runs
  `lose_life`, and the clock is `$22`.
- The ledger needed every zero-page variable named and every automatic
  symbol inside a data block commented or replaced with a label of the
  block's own, since an automatic symbol reaches only 64 bytes.

## 22 December 2026 (Opus 5.5)

- The pages were written story-first (Overview, Gameplay, Controls, Maps,
  Graphics, Music, Discoveries), and checking their claims against the
  code found three things the listing had missed: the parachute pick-up
  `$1A` is the fast arm (its flag `$57B4` is the operand of an `LDA` that
  switches on a second `arm_step_if_out`); extra lives stop after 80,000
  because the threshold at `$617E` rises in binary past what a BCD byte
  can hold; and the engine's tune 6 points at stage 1's music rather than
  holding a copy.
- The reader review (claude-opus-5-5, one agent that wrote none of the
  pages) made 22 findings, all settled in
  `work/reports/reader-review-settled.md`. The one that changed the
  explanation: `player_fall_start` has a second entry hidden in a `BIT`
  operand, so a wall knocks the commando back seven steps and costs no
  life, while enemies and deadly ground cost one. The comments on
  `stage1_frame` and `enemy_swarmer` said the player stands on the nest;
  the code tests the claw. Stage 3's file holds a left-over copy of the
  left 45 blocks of its map's rows 21 to 39.
