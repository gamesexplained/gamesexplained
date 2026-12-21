# Boulder Dash — TODO

Tier: silver. The run was on `claude-sonnet-5-5`, which the kit has not proven, so a maintainer measured the listing on `claude-opus-5-5` (`kit/CHECKING.md`): a sample, an audit of all 358 comments and every claim in `facts.md`, and a second sample (`game.json`, `accuracy`).

Gold: the contributor (unorig) went through every page on 19 November 2026 (copy human-edited). Next: a Play tab for Platinum.

Open:

- Twelve short runs, 26 bytes in all, are missing from the listing (gap records at `$5140`, `$5240`, `$5340`, `$54CE`, `$6328`, `$6430`, `$6530`, `$6630`, `$6928`, `$6C28`, `$6D68`, `$6DE8`). A build of the listing from the contributor's snapshot would fill them; on the First Star disks they are all 0 except the five at `$54CE`, which are `$FF`.
- Header bytes 0, 22 and 23 have no reader.
- The black band of sprites under the status line in play: what it hides was not checked.
- Verify live the items marked "traced": the creatures' handlers, the magic wall bugs, the amoeba, RESTORE, two-player play.

Ideas:

- A Play tab: the cave rules are a small set of handlers, and the Maps tab already builds every cave.
- Compare with the Atari original's cave data, which the sources say the C64 game converts, and with the First Star disks, which are a different build of the same game.
- The sound effects the Music tab leaves out: the amoeba's hum, the walk and dig notes, the magic wall's notes and the time-bonus blips.

From the reader review of 21 December 2026 (left for a later pass):

- Discoveries `#wall-dead`: show on a small piece of cave which rows a skipped pass leaves behind, and how long a pass lasts.
- Discoveries `#tune-bytes`: draw the 32 characters here from their bytes; mark those two rows on Graphics `#charsets`.
- Discoveries `#handled`: a worked case with a picture of the scan (a boulder `$10` becomes `$11`, and the remap at `$5EE8` turns it back one row up and one column left).
- Graphics `#creatures` and `#rockford`: animate the figures side by side, each labelled with its part in play, instead of one at a time behind a selector.
- Gameplay `#creatures`: show a firefly and a butterfly stepping round a piece of cave with the wall-following choice at each step.
- Gameplay `#levels`: give the delay amounts a unit (passes of the loop at `$806A`) and the speed ratio between level 1 and level 5.
- Discoveries `#logo`: the drawn logo reads "OFTWARE INC." because of the bytes the listing lacks (see Open).
- The black band of sprites under the status line belongs on Graphics or Discoveries once it is checked.
