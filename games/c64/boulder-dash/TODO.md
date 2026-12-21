# Boulder Dash — TODO

Tier: silver. The run was on `claude-sonnet-5-5`, which the kit has not proven, so a maintainer measured the listing on `claude-opus-5-5` (`kit/CHECKING.md`): a sample, an audit of all 358 comments and every claim in `facts.md`, and a second sample (`game.json`, `accuracy`).

Gold: the contributor (unorig) went through every page on 19 November 2026 (copy human-edited). Next: a Play tab for Platinum.

Open:

- Twelve short runs, 26 bytes in all, are missing from the listing (gap records at `$5140`, `$5240`, `$5340`, `$54CE`, `$6328`, `$6430`, `$6530`, `$6630`, `$6928`, `$6C28`, `$6D68`, `$6DE8`). A build of the listing from the contributor's snapshot would fill them; on the First Star disks they are all 0 except the five at `$54CE`, which are `$FF`.
- Header bytes 0, 22 and 23 have no reader.
- Verify live, on a running game: RESTORE and two-player play. The creatures' handlers, the magic wall's stopped pass and the amoeba's rules were run on the kit's 6502 over the listing's bytes (`facts.md`, "Checks behind the pages"), not seen on a C64. The sprite band's job under the status line is traced from the code.

Ideas:

- A Play tab: the cave rules are a small set of handlers, and the Maps tab already builds every cave.
- Compare with the Atari original's cave data, which the sources say the C64 game converts, and with the First Star disks, which are a different build of the same game.
