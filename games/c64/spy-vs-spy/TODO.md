# Spy Vs Spy — TODO

Platinum: every requirement of Silver is met (100 % coverage, `facts.md`,
every feature confirmed, traced or open, the minisite with the music player,
coverage and verify on a proven model), and the Play tab is the whole game,
held in step with the game's own code (`test_play.js`).

For Diamond, a human pass over every section of the Overview (`index.html`), Play (`play.html`), How it works (`mechanics.html`), Discoveries (`discoveries.html`), Controls (`controls.html`), Levels (`levels.html`), Graphics (`graphics.html`) and Music (`music.html`), and then:

- Listen to the demonstrations' sound, the Music tab's and the Play tab's,
  against the game: its writes to the chip are the game's, and nobody who
  knows the C64's sound has listened. The manual's laugh is drawn, and no
  effect is more than one note.
- Hand edits to `symbols.json` that a disassembler project made before 4
  December 2026 still lacks, so its next export would undo them: the labels
  at `$BBC0` and `$BBC1` swapped (`rec_link_up`, `rec_link_down`) with new
  comments, those at `$1B3E` and `$1B41` swapped (`cpu_goal_own`,
  `cpu_goal_other`), and the comments changed on 31 December 2026 at `$1B26`,
  `$1B49`, `$24B1`, `$A847` and `$A90A`.
- Leads that stay in `facts.md`: the stale copy of `trail_step` at
  `$2DAC`-`$2DFF`; the random bytes the debugging code can write into the white
  spy's monitor frame, which never changed in five games; and the bytes at
  `$1BBF`-`$1BCE`, `$1430`-`$148A` and `$FBC4`-`$FBFF` that nothing found reads.
