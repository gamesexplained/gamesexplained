# Robin of the Wood — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Endless lives (from C64-Wiki) | `POKE 23587,197`, typed after loading and before `RUN` | **candidate**, not tested and not located. 23587 is `$5C23`; nothing in the snapshot was shown to be a lives counter, and the poke may belong to another release. |

Every row here is the game's own state. The loading sequence of this copy
also offers three patches of its own, which change the game from outside
its variables; they are named on the About tab with the rest of the copy's
provenance, and none was armed.
