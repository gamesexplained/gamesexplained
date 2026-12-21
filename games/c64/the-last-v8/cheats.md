# The Last V8 — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Go straight to the city | write 9 (the gate) into the countryside map cell under the car: the screen cell `$04DB` is row 5 column 19 of the window, so the map cell is `map_ptr` + 5 x 128 + 19 | tested (VICE, 2026-12-21) |
| Reach the sci-base | in the city (`level_flag` `$0381` = 1), write `$46` into the city map cell under the car the same way | tested (VICE, 2026-12-21): YOU MADE IT!, then game over after 1,563 frames |
