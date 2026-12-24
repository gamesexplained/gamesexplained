# Silkworm — cheats

Pokes that change the game within its own parameters, for a machine
monitor or a cartridge while the game runs. The game itself has no cheat.

| Effect | Poke | Status |
|---|---|---|
| Three lives again for the helicopter | `heli_lives` `$4F16` = 3 | tested live |
| Three lives again for the jeep | `jeep_lives` `$4F17` = 3 | tested live |
| Extra life every 50,000 points | `extra_lives_off` `$676A` = `$EA` | tested live |
| Nobody can be hurt | `lose_life` `$502E` = `$60` | tested live, as the scenes on the pages do |
| Permanent double fire and speed | `pickups` `$4497` = 15 (helicopter), `$4498` = 15 (jeep) | tested live |
| Audible gunfire | `effect_wave` + 10, `$4B61` = `$81` | tested on the model of the sound chip |
