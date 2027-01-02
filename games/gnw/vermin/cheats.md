# Vermin — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| No miss is ever counted (the unit's own test pad) | K4 held during a game; on the unit, the test pad on the board, which MAME names "Infinite Lives" | live: Game A left alone for a minute with the pad held kept 3 misses left |
| Start at any score, with its speed | score_hundreds, score_tens, score_units, during a game | live: set to 997, the game went past 999 |
| The man at any place | man_place 0, 1 or 2 | live: the test players use it |
