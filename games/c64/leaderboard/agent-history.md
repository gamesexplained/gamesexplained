# Leaderboard — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## Silver run, 16 December 2026 (claude-opus-5-5)

- The disk has one file, `*`, and 265 sectors that no file holds. Reading
  `*` showed it loads a single chain from track 17 sector 1 into
  `$0800-$FFFE`, and the snapshot at `$081D` equals the chain byte for
  byte, so the game was treated as one part.
- `callers.py` gave addresses `$17` too high for this snapshot; a small
  reference script (`refs.py`, operands in the snapshot's code) replaced
  it.
- The pictures looked like bitmap data at first. They are text: run-length
  streams of tile codes printed into the bitmap in one of three fonts.
  Decoding the stream pointer tables (`text_stream_hi/lo` and the colour
  and screen tables) found every picture, and one nothing prints (the
  mound, text stream 3).
- A claim that file K was a loading picture was withdrawn: this crack
  shows no loading screen, and nothing on the disk is called K.
- The code map first held ROM addresses (`$EA87-$EA89`, `$F13E`) from
  the KERNAL's own code, which `check_listing.py` flagged; they were
  removed.
- The 80-comment sample (seed 1612) found 15 wrong; the pattern was
  details read from one half of a pair (X and Y, two calls, two sprite
  blocks) and repeats described as once. All were fixed with the comments
  that repeated them.
- Writing the pages found three wrong beliefs in the listing: the hole
  table's second byte is the flag's set-back from the last shape, not
  a tee height (hole lengths then matched the panel's 350 yards for
  hole 1); land is colour 3 and water 1 under the ball's shadow, the
  reverse of what `check_ball_ground` said; and 181 calls go to
  `rts_stub`, not thirty-odd. Twelve comments named routines by old
  names; all were renamed.
- Reader review (75-review), claude-opus-5-5, report in
  `work/reports/reader-review.md`: 20 findings. Fixed: the launch speed
  is linear (times 42/256), not squared, in the listing and the clubs
  table; the cut key check writes over `project_point` when bit 4 is
  set, not clear; ball_physics' timer numbers; show_leaderboard's
  "wait"; features.md's `snap_spin` address; facts.md's splash blocks;
  wrong citations (bunkers only; Woods Cross from COMPUTE!; "brothers"
  dropped); unclear sentences on Discoveries; the mound and unused
  outline now drawn on Discoveries; the swing gets a picker that singles
  out each sprite, so the parts do not rely on colour; the ball blocks
  shown as a magnified corner; numbers on the club bars; the course grid
  scrolls on a phone; ball lost on a bank or off screen added to
  Gameplay. Answered: the About table that overflows at 390 px is the
  site template's research table, not this game's; the "is not known"
  wording was rewritten where it described the search.
