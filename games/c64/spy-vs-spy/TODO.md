# Spy Vs Spy — TODO

Silver: every requirement is met (100 % coverage, `facts.md`, every feature
confirmed, traced or open, the minisite with the music player, coverage and
verify on a proven model).

For Gold, a human pass over every section of the Overview (`index.html`), How it works (`mechanics.html`), Discoveries (`discoveries.html`), Controls (`controls.html`), Levels (`levels.html`) and Music (`music.html`), and then:

- Listen to the effects on the Music tab against the game and say which one
  the manual calls the laugh. Effect 11 is the only one the game plays as a
  run (three times in the water bucket's ending); it is also the trapulator's
  refusal.
- The Graphics tab's time bomb card draws action type 5 (`$099B`), but the
  time bomb goes off as type 0, the bomb (`$68CC` stores `$C0`). Find whether
  anything reaches type 5, and if nothing does, show the time bomb as the bomb.
- Hand edits to `symbols.json` that a disassembler project made before 4
  December 2026 still lacks, so its next export would undo them: the labels
  at `$BBC0` and `$BBC1` swapped (`rec_link_up`, `rec_link_down`) with new
  comments, and those at `$1B3E` and `$1B41` swapped (`cpu_goal_own`,
  `cpu_goal_other`).
- The 33 bytes between the two voices' tunes (`$24B1`-`$24D1`), laid out
  like notes and reached by neither voice: play them on the Music tab if
  they turn out to be a tune.
- A Play tab: the route search, scoring, music, sound effects and goal choice
  ports are a start.
