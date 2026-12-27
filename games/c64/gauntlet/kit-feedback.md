# Gauntlet — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "Sweep the whole input space, not a few plausible values": the poison test runs health_tick from all 65,536 health values, and writing it showed that poison below 100 health wraps to `$FF50`, the page's best bug.
- `60-verify`: "search the listing for every comment that says the same, and correct them together": treasure_end's wrong "starts the tune" led to tune_init's wrong "sets tune_on", which the sample had not drawn.
- `70-minisite`: "The driver run on the kit's processor counts as a port": the page runs both music players and the level builder from the game's bytes rather than ports written by hand.
- `c64/tool-vice-mcp`: "Hold an input until the thing that should react has reacted": the route script presses SPACE again until it sees the loader running, after a single press was lost.

## Skill text since removed that changed what I did

- `60-verify`, as it read when this run was made (lines 76-77 at commit 1511af5f, the Silver merge #335 on 12 October 2026; added by #152 and removed by #334 on 13 October 2026), said a bad first sample called for an audit of the whole listing before the page was published. With 8 of 60 wrong I audited every cited caller and every "nothing reads" claim, which found a table called unused that poison reads.

## What was changed in the kit

- `kit/c64/r2000.py`: `--apply` refuses a line such as `$C100 byte`, which named a label "byte" instead of typing the address, and says to write `$C100-$C100 byte`; tested in `kit/c64/test_r2000.py`. The run met it as "Label 'byte' already exists" on the second such line, after the first had quietly named a label.
- `kit/c64/vice.py`: `frames(rpc, n)` sends a count above 1,000 as several requests, since `vice_frame_advance` refuses more than 1,000 in one; tested in `kit/c64/test_vice_client.py`. A live test asking for 2,560 frames failed partway through.
- `kit/lessons/2026-10-12-gauntlet.md`: run decimal arithmetic at its borrow.

## Candidates

None.

## Maintainer asks

None.

## What cost the most time

A note in `60-verify` that the independent checker should write each verdict to its report as it goes would have saved a whole checker run, lost with nothing written when the contributor's session limit stopped it.

## Notes for the next run

- The first checker agent stopped at the contributor's session limit before writing anything; the second, told to append each verdict to `checker.md` as it settled it, finished. This shows itself, so it is noted here, not in a skill.
- Inline string arguments after `JSR $B008` were re-decoded as code each time a trace was seeded from a call site; keeping the 21 argument words in their own annotation file and re-applying it after every seeding was the fix (`50-coverage`, "Inline parameters").
- Host: Linux x86_64, Ubuntu 24.04.5, a cloud container; VICE release v3.13.2 (`v3.13.2-linux-x86_64-gui.zip`), regenerator2000 0.9.20, node 22.

## The Overview rebuild (21 December 2026)

- `scan_find.py` found every page used, including a Commodore User preview whose words only the text layer held well enough to search. Leaf-to-page offsets varied: leaf+1 in most scans, leaf-7 in Computer & Video Games 66, and no printed number at all on two advertisements and one review. The skill's "usually" was right; reading the number off the image was needed every time.
- No kit change.

## The Play tab (24 December 2026)

What helped, by name: `70-minisite/play.md`, "A whole game, checked against
its own code": the lockstep was the first thing built and found every error
but the pictures'. `15-parts`, `--adopt`: the title program became a part in
one command. `games/c64/uridium/port`: its page machine, packer and tests were
the pattern for all of this port's.

What fell short:

- `kit/scripts/parts.py add --adopt` says to take `video` and `coverage` out of
  `game.json`, and leaves the pages' `C64.load('listing.json')`, the tests'
  `g.listing()` and every bare address chip, which now open the first part's
  source, to be found by hand. They were found by searching for `listing.json`.
- A routine's comment that says what it is meant to do reads as right at every
  check made by reading. The three slips above were behind such comments, in a
  listing sampled and twice audited in part. The lesson says how to look.

Changed in the kit: a lesson only.

Maintainer asks: none.

## The other tabs (26 December 2026)

What helped, by name: `70-minisite`, "Design the demonstrations": "lift the
element out of the game, or a view the game never gives" led to the rooms seen
from above. "A table of bare text is a flag" gave the things on the floor, the
shapes and the sound effects their pictures. `port_pages.py` kept five pages'
copies of fifteen files right through some thirty changes.

What fell short: `70-minisite/play.md` ends at the Play tab. A port that runs
the whole game can also run a level that the page makes up, and that is a
quicker way to a demonstration than cutting out one routine and porting its
surroundings. `kit/lessons/2026-12-26-gauntlet-pages.md` says how it was done.

No kit change but the lesson, and nothing for a maintainer to decide.
