# Rescue on Fractalus! — TODO

Tier recorded: **bronze**. Coverage is 100 %, the facts are verified and
every step ran on a proven model (claude-opus-5-5), but two of Silver's
requirements were left out by choice:

- **A player for the tunes.** The game has three (the title's, the score
  screen's, the flight back into the mother ship), each three sounds on
  the sound player at `$918C`. How it works describes them in words.
- **A Graphics tab.** The shapes of the moving things (the running
  figures, the saucers, the torpedo, the horizon's frames, the Jaggi's
  face) and the loading pictures. The pages show the game through a few
  emulator screenshots only.

This run kept the game's music and art off the pages beyond those
screenshots. Whether to add them is the maintainers' call; with both in,
and the reader review's remaining points below, the game meets Silver.

## The listing

- The 60-comment sample found 16 wrong (26.7 %, 95 % interval 17.1 % to
  39.0 %), all fixed with every comment that held the same belief. A
  full audit is recommended (`kit/CHECKING.md`).

## Open questions

- The demo droid reads `$A0A0`, a row of the bank at `$8000`'s bitmap
  above its view: the row it was meant to read is not settled.
- Who S HALES, DRAGON and K ROSE in the old score table were.
- The guns' aim history: how long its "15 steps" last in seconds.
- The first mission's level bonus: what `count_levels_climbed` counts
  from in a new game.
- A pilot's patience at a closed airlock, in seconds; the energy's full
  scale; the saucers' rate in seconds.
- The message text from `$3C46` holds 26 messages and the address table
  names 24: whether the other two are shown.

## Reader review points left

- How it works #guns gives the aim in the game's units, with no time
  scale (the open question above).
- Pictures of the pilot, the ace and the Jaggi beside #wrecks and
  #airlock (the Graphics tab above).
