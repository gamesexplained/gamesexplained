# Switchblade — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Start a game in room 40, 66, 113 or 114 | No poke: the game's own cheat. Enter SLOPPY in the high-score table, then hold 1, 2, 3 or 4 as fire ends the title (`cheat_name_scan`, `$5C68`; the name at `$8214`; the start words `$0D06`, `$1209`, `$0E0F`, `$140F`) | live: in lockstep, keys 3 and none (`port/test/forced.js`, over-key and over-nokey) |
| Lives | `$664D`, two BCD digits (5 at the start, from `initial_vars`) | candidate |
| Energy | `$6642`, full at `$20` | candidate |
| Throws left for the weapon held | `$6649`, `$10` when full | candidate |
