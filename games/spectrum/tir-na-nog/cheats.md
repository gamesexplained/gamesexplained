# Tir Na Nog — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| The first bones (`obj_bones` $F042) keep the wraith off, as the book does: flag bit 2 set in their flags at $F045 | POKE 61509,4 | candidate |
| A new game starts in another area: the operand of `new_game`'s LD A,5 at $60E0 | POKE 24800,n (1 to 23) | candidate |
