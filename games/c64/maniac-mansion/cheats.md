# Maniac Mansion — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Unlock a door or a drawer | clear bit `$40` of its state byte, at `$7301` plus the object's number (the numbers are in `kit/scumm/world.py <game> objects ROOM`) | candidate: the bit is the one the scripts' setStateUnlocked clears |
| The inventory list filled by hand | `work/inv45.py` writes the places at `$7031` on | live: the way the 45th object was tried |

The story's own state is in the scripts' variables from `$FF67`; `facts.md`
names the ones it uses.
