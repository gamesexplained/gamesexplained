# Road Runner — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | How | Status |
|---|---|---|
| Go back to the level where the last game ended, with an extra life | On level 1, run left to the first arch and up through it | live, stick only, with `shortcut_level` set beforehand |
| Any level through the arch | `$809A` (`shortcut_level`) = 1 to 15, the level less 1 | live |
| Lives | `$1F` = the number, up to 98 | live |
| Never faint | `$2A` (`dishes_left`) = 5, again and again | live |
| Start a level | `$8099` = the level less 1, then the program counter to `$C8CF` | live, all 16 |
