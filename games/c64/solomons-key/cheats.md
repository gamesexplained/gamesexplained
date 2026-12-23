# Solomon's Key — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| More lives | `POKE 2213,234` (`$08A5`) | candidate — from C64-Wiki (2026-12-21), marked "not tested" there; not tested here; the variable it changes is not yet identified |
| More lives | `POKE 2214,234` (`$08A6`) | candidate — same source, not tested |

Also documented on C64-Wiki: restart with `SYS 2063` (`$080F`) — that
address is the game's init entry, which the crack's depacker jumps to at
the hand-over (`orientation.md`), so the restart claim is consistent with
what the snapshots show; not exercised live.

The Nostalgia re-release (a different release from this image) adds a
cheat menu with unlimited lives, invulnerability, level skip and an
enable-able level editor; none of that applies to this U.S. Gold crack
unless the code shows otherwise.
