# Buggy Boy — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 17 December 2026, the first run (claude-opus-5-5, kit 0.0.394)

- The contributor's image is a G64 of Elite's protected original
  (Para-Protect). VICE v4.0.0's defaults ran the drive's processor and the
  autostart reached the title in about 40 seconds of warp; no `vicerc`
  was needed. The contributor asked for PAL; VICE was already PAL.
- The hand-over was found by watching stores to `$FFFE` (the game's own
  set-up writes it at `$0913`) and then by an execute checkpoint on
  `$0800`, armed before the autostart: the loader jumps there with `SP` at
  `$FF`. `work/entry.vsf` is that stop.
- A first guess called `$0942` a "two second" wait; it counts passes of a
  loop that runs while the raster's low byte reads 0, so its time is not a
  count of frames. Corrected before the first export.
- The code map came from one session started on `work/entry.vsf` with the
  disk detached (to prove the game never loads again): the title left alone
  for a minute, each course raced for 30 seconds with random steering and
  gear changes, RETURN to abandon each, then a game run out of time. The
  first dump left out 1,032 instructions under BASIC's ROM (`$B000` and
  up); `dump --under-rom` keeps them. The game banks every ROM out.
- 80 routines that the session never ran are reached only through the
  object start and update tables (`$16E1`, `$1737`), the lane table
  (`$2153`), the sound tables (`$CA5C`, `$CA7F`) and the course graphics
  table (`$F6C7`); they were disassembled from those tables.
- `$241B` was first named as the water's update routine; it raises the
  hill (`$02B7` feeds `$8003`), and `$F576` is the water's. Renamed.
- The courses' data lives in the RAM under the I/O chips and the KERNAL
  (`$D000-$EC88`) and is swapped into `$E095` by `$ED40` at each start; the
  entry snapshot holds it as loaded (West in place). `coverage.include`
  gives `$D000-$DFFF` back to the count.

Annotations were written in batches as plain files (`work/ann/*.txt`) and
sent with `r2000.py --apply`; the files are the quickest way to rebuild a
session's comments if the project is lost.
