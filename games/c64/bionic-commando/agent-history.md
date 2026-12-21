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
