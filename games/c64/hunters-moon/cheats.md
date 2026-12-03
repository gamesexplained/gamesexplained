# Hunter's Moon — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Start at level 10 | hold up on joystick port 1 (or the 3 key) as fire starts the game | live |
| Start at level 5 | hold right on joystick port 1 (or the 2 key) as fire starts the game | live (joystick) |
| Start at level 16 | hold the 4 key as fire starts the game | candidate: read from the code at `$19BA`, not tried |
| Restart the game | `SYS 6412` (the cold start at `$190C`) | confirmed in the code |
| One life only | `POKE 103,128` (`$67`) after the cold start clears it | candidate: the test at `$1FB9` reads it, not tried |
