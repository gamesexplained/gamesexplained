# The Great Escape — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Morale never falls: not with the days, the searchlights, solitary or items found | `POKE 41184,201` (`$A0E0`, `morale_down`, made a `RET`) | live: idle play from TIME TO WAKE UP on the kit's Spectrum, morale 112 at the second and third dawns (passes 8,447 and 17,421), where unpoked it is 87 and 62 |
