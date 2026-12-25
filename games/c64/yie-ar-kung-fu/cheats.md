# Yie Ar Kung-Fu — cheats

Pokes that change the game within its own parameters. The addresses are
the European disk's. C64-Wiki gives `POKE 47270,173` for the first one: that
is the same instruction in the tape release, three bytes further on.

| Effect | Poke | Status |
|---|---|---|
| Oolong's energy never falls | `$B8A3` = `$AD` (`POKE 47267,173`) | live: energy stays at 15 where the same fight without it is lost |
| Fight a chosen opponent | write 0 to 9 to `$A07E` and jump to `$A095` | live, all ten |
| Blows that meet cancel, as for the opponents | `$A64D`–`$A650` = `$AE $41 $A0 $EA` | live against Buchu |
| The four dead attacks land | `$1B3D`, `$1B3E`, `$1B3F` and `$1B43` = `$01` | live: each then lands and scores |
