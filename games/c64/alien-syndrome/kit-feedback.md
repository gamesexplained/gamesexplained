# Alien Syndrome — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `kit/skills/core/60-verify`: "Correct every comment the sample found wrong, and every other comment that says the same thing": each of the 17 corrections was carried to the same comment in the other parts, 144 in all, and the round-specific ones (the packed file's name and end) were worked out part by part from the snapshot.
- `kit/skills/core/75-review`: "Fix each weakness that holds, check any claim a repair adds against the code or a live run": the reader's claims about the clock, the map reset and the score digits were each read in the code before the pages changed, and all three held.
- `kit/skills/core/70-minisite`: "a Graphics tab drawing every shape its moving things are drawn with": the sprite banks were drawn for every part, which turned up the boss names spelled in sprite letters.

## What was changed in the kit

None.

## Candidates

Comments carried from one part to the next with `kit/scripts/carry.py`
kept facts that are true only of the first part: rounds 2 to 7 all said
their packed file was "file I" ending at `$C07C`, round 1's. Nothing
failed; a checker found it in the sample. A line in `50-coverage` would
say that a carried comment naming a file, an end address or a count is
read again in its new part.

A wrong digit name in a score routine ("tens" for the digit the status bar
shows as hundreds) put every points figure in the notes out by ten until
the reader compared the stored top score with the screen. A line in
`60-verify` would say to check one score figure against what the screen
prints.

## Maintainer asks

None.

## What cost the most time

A map renderer shared by the kit for tile-based C64 maps (tile table,
map, charset and colour per tile) would have saved writing one per game.

Run on Linux x86_64 (Claude cloud container), VICE (vice-mcp build),
regenerator2000 0.9.20, Python 3.13, Node 22 with the kit's Playwright.
