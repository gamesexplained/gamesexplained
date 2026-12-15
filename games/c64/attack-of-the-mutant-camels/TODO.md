# Attack of the Mutant Camels — TODO

Current tier: **Platinum**: the Play tab is the whole game, held in
lockstep with the game's code by `test_play.js`. Coverage 100.0 % of the
program ($1000-$38BF, with the ranges `game.json` excludes and says why).

## For Gold, and with the Play tab Diamond (a human's work)

- Read every tab and cut what is dull, rewrite what reads as an agent's.
  Set `steward` when the pass starts and `copy` to `human-edited` once it
  is done.
- Decide whether How it works should lead with the camel's two halves or
  with the march; the Discoveries tab already leads with the range.

## The listing

- The sample (seed 1215) found 4 of 60 comments wrong, over the mark of
  2 in 60. An audit of every comment by fresh checkers on a proven model,
  then a second sample, is recommended (`kit/skills/core/60-verify`).

## Open questions worth a session

- Which name came first: the cassette says Attack of the Mutant Camels and
  the title page ADVANCE OF THE MEGACAMELS. Llamasoft's other releases of
  the game (the Atari 8-bit version, later reissues) might say which.
- Whether the nasty bolt's own shapes were cut off by a mistake or on
  purpose: old_bolt_mover's first instruction is a JMP to
  nasty_bolt_sound. An earlier build would settle it.
- What a player sees of collide_with_camel's exceptions, with collisions on:
  no death while the bullet or a bolt is also in the collision sample, or
  while a camel is being destroyed ($3A). Needs a run with collisions on
  before a page says anything.
- Whether the clock standing still on the title page (the boot program's
  vector skips the KERNAL's clock) makes the first game's firing spells the
  same every time.
- The inlay of item 16261 promises "alien UFOs" and the game has none.
- The Atari 8-bit version is in mwenge's repository: compare its range
  handling, to see whether the right-hand immunity is the C64's alone.

## Ideas for the pages

- A Levels tab was left out: every sector is the same landscape, and the
  31 sectors differ only in the five speeds How it works tabulates.
