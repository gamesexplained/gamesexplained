# ATF: Advanced Tactical Fighter — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Aircraft for a war, n in place of 3 (the operand of `LD A,3` at `$802E`, stored in `$FF5E`) | `POKE 32815,n` | candidate, untested |
| Pilot rating's extra growth for the enemy at ROOKIE, n in place of 20 (`$CDCA`) | `POKE 52682,n` | candidate, untested |
