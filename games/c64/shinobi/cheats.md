# Shinobi — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Refill player one's lives and win the round at once | hold W, S, C, I, K, P and `:` together during play (check_cheat `$1CCF`, cheat_keys) | tested live: works on every stage, boss stages included |
| Boss falls at the next hit | `POKE 49,1` (boss_power, zero page `$31`) once the boss stage has started | tested live on mission 5, used to reach the ending |
| Five spare lives | `POKE 2072,31` (player one's lives, `$0818`, five set bits) | candidate: read from the code, not tested |
