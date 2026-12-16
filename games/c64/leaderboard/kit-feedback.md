# Leaderboard — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `60-verify`: "search the listing for every comment that says the same, and correct them together": three comments outside the sample repeated a wrong belief (club positions, the splash's blocks, the slope push), and facts.md did too; all were corrected with the sample's 15.
- `50-coverage`: "Resolve every pointer table before excluding a region": the RAM under the KERNAL looked like one block of graphics; its stream pointer tables split it into sixteen picture streams and three fonts, and one stream (the mound) that nothing prints.
- `12-media`: "Every file, every stray sector, every cartridge bank": the 265 sectors that no file holds were traced to one chain read by the loader, and the rest answered as unused, instead of being left out of the ledger.

## What was changed in the kit

None.

## Candidates

None.

## Maintainer asks

None.

## What cost the most time

Working out that the pictures are text printed into the bitmap through
three fonts; a line in the C64 skill on recognising run-length tile
streams under the KERNAL (`$FF` marker, count, code) would have saved
most of an hour.

Host: Linux x86_64 cloud container; VICE 4.0.0 (vice-mcp), regenerator2000
0.9.20.
