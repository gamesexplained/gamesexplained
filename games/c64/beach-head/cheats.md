# Beach-Head — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Ammunition refills to 10 rounds at every skill | POKE 48896,10:POKE 48897,10:POKE 48898,10:POKE 48899,10 at the menu (skill_ammo_cap $BF00-$BF03, copied into the code by apply_skill_settings at each game's start) | candidate, not tested |
| 20 hits before a ship is lost in general quarters at every skill | POKE 48904,20:POKE 48905,20:POKE 48906,20:POKE 48907,20 (skill_damage_limit $BF08-$BF0B) | candidate, not tested |
| The fortress cannon waits its longest at every skill | POKE 48920,255:POKE 48921,255:POKE 48922,255:POKE 48923,255 (skill_fortress_gun_delay $BF18-$BF1B) | candidate, not tested |
