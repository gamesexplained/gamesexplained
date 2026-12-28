# Dropzone — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## Batch 60: the contributor's manual and ADM note (28 December 2026)

The contributor fetched Lemon64's manual transcription manually after the
site had refused automated access, pasted it into the session, and noted
that ADM are Archer D. MacLean's initials and were probably put in the
prefilled high-score table by the programmer rather than the cracker. The
Lemon64 text became the primary manual source; the Atari booklet already
read remains a comparison only. The startup loop at `$0831` does write the
ADM name tables, but the image cannot prove who chose those initials, so
the docs keep the contributor's attribution as probable rather than fact.

A paired pause probe (`work/resume_probe.py`) loaded `play-round1.vsf` for
each case, paused with F1, applied one input, and compared screenshots one
second apart. A, SPACE, F1 and joystick left resumed; joystick fire alone
stayed frozen like the no-input paused control. The running control changed
247 pixels and the paused control zero. `$40` advanced during the paused
control, so an early idea of using that counter as the pause signal was
discarded. This settled the tested C64 inputs, not every key.

Three score probes (`work/score_probe.py`) stopped at `$38E9` and `$3963`
from the same snapshot and logged the award code, caller, stack, tile,
column state, life counter and BCD score on both sides of each call. Run 1
established the award sequences; runs 2 and 3 added object state. Of
particular use were run 2 event 9 (Android glyph `$5D`, 220→270), run 3
event 1 (Planter glyph `$2C`, 0→150), run 3 events 3-4 (Nemesite glyph
`$96`, 160→260→410), and the repeated code-8 calls that added 10 while
`$B8B4` stepped 2→1→0. `work/match_title_glyphs.py` compares two-bit tile
pixels with the title icons under every colour permutation and a horizontal
flip: `$5D` matches Android exactly, `$2C` is 4/64 from Planter, and `$96`
is 4/64 from Nemesite. This supports the title screen's Planter 150 and
Nemesite 250 against the manual's 250/150 for those observed events. Other
animation frames and the zero-award type-`$0A` path were not identified and
remain open; no whole-scoring-table claim was made.

Batch 60 rewrote the ADM, state-3, score-table and type-6 comments, added
the missing score-routine comment and named the routine `add_score_award`.
The feature table, facts, TODO, source links and accuracy ledger were
updated with the same evidence and limits.
No new sample was drawn, so the last measured error rate remains the
26-of-60 sample from seed 20261228; these corrections are not presented as
a new measurement.

One tool false negative is worth keeping: `kit/cpu/opcodes.py --refs`
parses its address as hexadecimal, unlike the decimal addresses accepted by
the r2000 CLI. Passing decimal 14696 made it search for `$14696` and report
no references to the score table; rerunning with `--refs '$3968'` found the
actual readers.
