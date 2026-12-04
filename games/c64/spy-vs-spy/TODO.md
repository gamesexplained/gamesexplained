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
- Play a two-floor level in the emulator and see a spy climb the slot 4
  ladder and drop through the slot 5 hole, as the code says they do.
- Time the time bomb in the emulator on NTSC; the kit's model gives 10.2-10.9
  seconds.
- The labels `rec_link_down` (`$BBC0`) and `rec_link_up` (`$BBC1`) are the
  wrong way round, and `cpu_goal_other` (`$1B3E`) and `cpu_goal_own`
  (`$1B41`) swap the spies they weigh. Rename them with the snapshot in hand
  and rebuild the listing.
- The 33 bytes between the two voices' tunes (`$24B1`-`$24D1`), laid out
  like notes and reached by neither voice: play them on the Music tab if
  they turn out to be a tune.
- A Play tab: the route search, scoring, music, sound effects and goal choice
  ports are a start.
