# Spy Vs Spy — TODO

Platinum: every requirement of Silver is met (100 % coverage, `facts.md`,
every feature confirmed, traced or open, the minisite with the music player,
coverage and verify on a proven model), and the Play tab is the whole game,
held in step with the game's own code (`test_play.js`).

For Diamond, a human pass over every section of the Overview (`index.html`), Play (`play.html`), How it works (`mechanics.html`), Discoveries (`discoveries.html`), Controls (`controls.html`), Levels (`levels.html`) and Music (`music.html`), and then:

- Listen to the effects on the Music tab against the game and say which one
  the manual calls the laugh. Effect 11 is the only one the game plays as a
  run (three times in the water bucket's ending); it is also the trapulator's
  refusal.
- The Graphics tab's time bomb card draws action type 5 (`$099B`), but the
  time bomb goes off as type 0, the bomb (`$68CC` stores `$C0`). The Play
  tab's port settles it: a spy's action type comes from a furniture trap
  (4 or 5, less 4), a door trap (6 or 8, less 4), the guard (1) or the clock
  and the time bomb (0), so nothing reaches types 3 and 5. Show the time
  bomb as the bomb.
- Hand edits to `symbols.json` that a disassembler project made before 4
  December 2026 still lacks, so its next export would undo them: the labels
  at `$BBC0` and `$BBC1` swapped (`rec_link_up`, `rec_link_down`) with new
  comments, and those at `$1B3E` and `$1B41` swapped (`cpu_goal_own`,
  `cpu_goal_other`).
- The 33 bytes between the two voices' tunes (`$24B1`-`$24D1`), laid out
  like notes and reached by neither voice: play them on the Music tab if
  they turn out to be a tune.
- From the reader review of 23 December 2026 (`agent-history.md`), pieces
  worth writing: the computer's stalemate as a Discoveries section (three
  items packed, the white spy holding the fourth); its useless look at the
  map moved there from Levels; the traps as a table with their pictures; the
  computer's IQ settings as a table on Levels; what a shared room does to
  what the spies hold (`features.md`); a button that starts the score widget
  near 9,990; and the wide tables on a phone.
- The Play tab's sound, by someone who knows the C64's: its writes to the
  chip are the game's, and nobody has listened.
