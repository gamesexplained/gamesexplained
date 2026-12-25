# Batman — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `kit/skills/core/60-verify`: "In a game of several parts search every part's listing: a routine carried from one part to another carries its wrong comments with it.": each of the 19 wrong comments the sample found was searched for and corrected in both adventures' listings, not only the one the sample drew it from.
- `kit/skills/core/75-review`: "a narrow desktop window is not a": the reader used a phone profile, which showed the object tables cut off at the right edge; they now stack on a phone.

## What was changed in the kit

- `kit/scripts/carry.py` now rewrites a carried label whose name spells its own address (`b_3021`) to spell the copy's address, and `kit/scripts/test_carry.py` holds it. Without it, 120 of part 2's labels in games/c64/batman named part 1's addresses, which reads as a wrong cross-reference; the sample check caught them.

## Candidates

A reader took a correct picture for a rendering bug. The Maps tab drew part 2's floor 2 unlit rooms as solid white, and the reader reported "blank white boxes". The game draws them that way on purpose (its dark-room character for that floor is a solid block in white, a glare the SHADES clear), and three listing comments said the table was all zeros, which is why the pages had not explained it. Reading the table's bytes settled it. A skill would say: when a reader calls a picture drawn by the game's own code wrong, read the data it was drawn from before changing the renderer, and if the data holds, the page needs a sentence, not a fix.

## Maintainer asks

None.

## What cost the most time

A note in `kit/skills/core/15-parts` that `carry.py` keeps names that spell an address unchanged would have saved re-checking 120 labels, and the script now fixes it.

## Operating system and tools

Linux container (claude.ai cloud session), VICE 4.0.0 built for the kit with libraries unpacked into `tools/vice-libs`, regenerator2000 for part 2 (part 1's edits went into `symbols.json` by script once its session stopped), Python 3.13, Node with the preinstalled Playwright Chromium.
