# Bomb Jack — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Next round is round n + 1 (n 0-17), drawn on background b (0-4) | `$150F` round_index = n - 1, `$150E` round_bcd = n in BCD, `$3391` background_index = b - 1, then end the round | live: how the Maps screenshots were taken |
| Fire-bomb bonus at the round's end | `$3C5F` lit_taken = 20-23 before the last bomb | live with 21 (Discoveries) |
| Spare lives | `$14F7` lives_left = 0-6 | candidate |
