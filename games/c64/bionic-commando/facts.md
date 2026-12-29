# Bionic Commando — verified technical facts

What is true of the game as a whole: how its parts follow one another, and what they share.
Each part's own facts are in `parts/<id>/facts.md`.

- Three parts: the engine with stages 1 and 2 (files `P`, `0`, `1`),
  stage 3 (files `2`, `3`) and stages 4 and 5 (files `4`, `5`). Each pair
  of stage files is loaded by `load_stage_files` when its first stage
  begins (`stage_end_walk_done`), over the same addresses.
- Every stage file has the same frame: two bytes that end the engine's
  last music pattern, the tune table at `$7802`, the stage's tunes, the
  block buffer, attributes, charsets, maps, 256 blocks at `$B000` and
  sprite frames `$B0`-`$FE` at `$EC00`.
- Coverage is the sum over the three parts, each byte counted once:
  103,861 bytes, all described.

## The listing's error rate

Sample 2112 drew 70 of the listing's 1,372 comments across the three
parts (60 at random, and 5 from each of the two largest families of
comments written from one template), and a checker on claude-opus-5-5
that wrote none of them read each against the code. 26 were wrong (37 %,
95 % interval 27 % to 49 %); every finding held when read again. Most
were wrong in a detail: a list of callers or readers that missed one, a
note count that ignored a fixed note length, a bar one line longer than
stated, a stage file's frames given to an enemy type that stage does not
use. Four were wrong outright: `$A8` was called the volume and filter
mode but is a scratch byte for the filter cutoff's high register, `$57C8`
was called a step count but is a flag for whether the arm's path has been
recorded, state `$0E` of type 2 was called its dying fall but is the
knock-back after a hit by the arm, and stage 3's frames `$B0`-`$BF` were
given to type 2. All 26 were corrected, with the comments that said the
same thing: the other voices' bytes, the sprite-height tables, and 42
music patterns whose note counts were made again by walking each voice
as the driver reads it, under its fixed note length, or whose voice
loops by calling its own start where the comment said it ended. A full
audit is recommended: a first sample's rate holds across the comments it
did not draw.
