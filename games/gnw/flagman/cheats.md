# Flagman — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| No miss is ever counted (the unit's own Infinite Lives test pad) | beta held low during a game; on the unit, the test pad on the board, which MAME names "Infinite Lives" | live: Game A left alone for 30 s with the pad held showed four misses and kept 3 misses left |
| Up to nine misses | misses_left ($05) 9, once the game has started; it shows on the screen | live: Game A left alone went from 9 to 0 |
| Start Game A at any length | count_tens ($2A), count_units ($2B), score_tens ($06) and score_units ($07) set to the same number as a round starts (add_flag, $0304) | live: set to 58, then 98, the game went past 60 and to 100 |
| Reach Game B's 100 quickly | count_tens ($2A), count_units ($2B), score_tens ($06), score_units ($07) 9 and 7 during a number | live: score_100 at the third press |
