# LED Storm — cheats

Pokes that change the game within its own parameters. The addresses are the
version of 13 December 1988 on the GO! disk.

| Effect | Poke | Status |
|---|---|---|
| Fuel never runs down | `$1DE2` = `$FF` before each step that would reach it, or `$1DD3` = `$60` | candidate |
| Lasting protection | `$5E` = 100 whenever it falls (`protection_steps`) | candidate: the value a B capsule writes |
| Start a chosen stage | `$2F` = 0 to 8 (`stage_number`) at the end of a stage | live, all nine, used for the starts of the stages |
| Win the last race | `$321F` = 0 as the line is crossed (`rival_state`) | live, with 4 and with the waiting state |
