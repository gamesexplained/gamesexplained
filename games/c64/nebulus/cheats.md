# Nebulus — cheats

| Effect | How | Status |
|---|---|---|
| Endless lives, and keys 1 to 8 start that tower | hold left arrow, J and up arrow during play (sets `$1709` to `$FF`); space ends it | live |
| The clock stands still | with the cheat on, pause with P and carry on with fire (`$66` stays `$FF`) | live |
| Start on another tower | `POKE` its number, 0 to 7, into `$8016` on the title screen | live |
| More lives | the number, up to 8, into `$52` (player one) or `$53` (player two) | confirmed, from `score_add` |
| No monsters | `$60` into `$B166` (an `RTS` at `monsters_spawn`) | candidate |
