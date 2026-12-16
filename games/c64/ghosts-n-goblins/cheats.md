# Ghosts N Goblins — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Rising zombies become another kind of object (C64-Wiki, from 64'er) | `POKE 7086,n` (`$1BAE`, the object type in `obj_zombie_rising`'s `LDA #4`) | candidate: traced in the code, not tested live |
