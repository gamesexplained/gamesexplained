# Potty Pigeon — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live.

| Effect | Poke | Status |
|---|---|---|
| Starts the game on level 1 to 9, the only way past level 0 in this release | press 1 to 9 on the title screen instead of space (`level_keys`, `$64CB`, read by `choose_level`) | *live*: key 5 started a game on level 5 |
| Puts back the twigs, the nest, the level's end and the in-game tune: the main loop calls the three bytes Cosmi left in front of `pause_check`, `JSR $CF29` | `$C001` = `$72` (49153 = 114; in VICE's monitor, `> C001 72`) | *live*: the pigeon took a twig within 4 passes, where as sold it never takes one (`facts.md`, Build) |
