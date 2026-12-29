# Yie Ar Kung-Fu — kit feedback

## Skill text that changed what I did

- `75-review`: "Use every control from its initial state": the reader pressed each button for the joystick's wait, found that no hold was ever refused, and so found that the wait does not exist. The page, the facts and the listing's comment all said it did.
- `c64/steps`: "plays every button of": it reported the cassette's loading tune as silent. The loader sets the chip's volume, and the page had not.
- `70-minisite`: "Read every score, date and quotation off the scanned page": the two reviews' marks and words come from the scans, and Commodore User's page gave the story of the dropped first version, which no wiki had.

## What was changed in the kit

- `kit/cpu/m6502.py`: `$B3`, `LAX (zero page),Y`, is decoded. The routine that mirrors the fighters is made of it, and the listing lost its place there.
- `kit/scripts/test_listing_undocumented.py`: a case for it.
- The listings of `games/c64/batman`, `games/c64/robocop` and `games/c64/short-circuit`, rebuilt: each uses `$B3`, and showed it as stray bytes. In `games/c64/into-the-eagles-nest` and `games/c64/jumpman-junior` the first bytes of zero page were typed as code, and are typed as data now, because the new instruction would have shown in them. A change to the decoder needs `check_listing.py` over every game, which `test_kit.py --changed` does not run.
- `kit/lessons/2026-12-24-yie-ar-kung-fu.md`: what this game taught.

## Candidates

A demonstration that cannot fail. The first joystick widget offered six lengths of tap and printed "he kicks" or "nothing happens", and "nothing happens" never came up. The test beside the page covered the other widgets and not this one. The skill (`70-minisite`, where it asks for a test beside the page) would say: where a widget can report two outcomes, the test reaches both.

A figure the notes already explain. The replays of this game printed a PERFECT adding 22,000 points where the notes said 20,000, and the line was read only for the lives beside it. The skill (`60-verify`) would say: check every number a replay prints against the notes, not only the one it was run for.

A row of zeros in the run's own results. Two attacks had 0 hits in the first table of random play, beside the four being studied, and nobody read the zeros until the hit test was ported. The skill (`60-verify`) would say: account for every zero in a table of results, also in the rows that were there for comparison.

## Maintainer asks

None.

## What cost the most time

`kit/lib`'s machine draws the picture from the wrong bank until it is made with `cia: true`, for a game that picks its bank through `$DD00`: a warning from `screen()` when the game writes `$DD00` and the option is off would have saved half an hour.

## Tools

Linux x86_64 in a cloud container, VICE MCP v4.0.0 and regenerator2000 0.9.20. Both worked throughout.
