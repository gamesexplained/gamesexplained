# Vermin — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "is shown happening in a state normal play reaches": the wrap past 999 and the stretched step had been shown with cells written by hand; a player that only presses Left and Right was written, and both were filmed in its games.
- `70-minisite`: "Sweep the whole input space, not a few plausible values.": the stretched step, found at 150 points, was run at ten scores, and it turned up again at 700 to 899.
- `70-minisite`: "Show the thing the widget is about.": the speeds are films of the garden at each score, where the plan had only a chart.

## What was changed in the kit

None.

## Candidates

- **A test player that writes the game's memory proves the wrong thing.** The first player here put the man under each mole by writing his place, and its runs past 999 read as proof that a game gets there. Only a player limited to button presses shows that: with presses of 40 ms it lost at 917 to 973, with 20 ms it got past 999. The verify skill would say: for a claim about what play reaches, drive the buttons and write no cell. No other game's notes show the mistake yet.

## Maintainer asks

None.

## What cost the most time

Correcting one mistaken name (the man's places) through the listing, which a test that draws each place and compares it with the name would have caught at once.

macOS 27.0 on Apple silicon, Python 3.9.6, Node 24.18.0; the kit's SM5A, MAME 0.289 for the ROM set's checksums; the Mac's Chrome, driven over its debugging port, since Playwright is not installed here.
