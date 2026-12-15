# Jack the Nipper II: In Coconut Capers — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Lives never go down | `POKE 51114,234: POKE 51115,234: POKE 51116,234` (C64-Wiki's): the `DEC lives` at `$C7AA`-`$C7AC` in `lose_life` (`$C79C`) becomes three NOPs | Read from the code: `$C7AA` is `DEC $0499`, the one place a life is taken |
| Creatures cannot kill Jack after his first death that is not a burn | `POKE 49231,76: POKE 49232,87: POKE 49233,192` (C64-Wiki's) | Tested on the game's own code with 6,000 frames of play: `flash_timer` stays at 150. It works by accident (Discoveries, `#poke`): the jump lands inside the `DEC flash_timer` at `$C04D` |
