# Last Ninja 2 — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `40-sweep`: "When a documented disassembly or source of another version exists": the game is the program System 3 re-released in 1990 as Last Ninja Remix, already audited in this repository, so its names and comments were mapped onto all fifteen parts before any code was read, and the method is declared in `game.json` "accuracy".
- `60-verify`: "For each wrong comment, whether the sample is bad or not, say what it believed, search the listing for every comment that says the same, and correct them together": the 22 wrong comments came from five carried beliefs, and fixing each everywhere regenerated 1,405 comments and renamed 3,386 labels across the fifteen parts.
- `50-coverage`: "A carried comment reads as right and can still describe the first copy only": the reset routine's list of stores and the music drivers' pattern commands were read again against each level's own bytes, and differed in four levels.
- `60-verify`: "Comments a program wrote, a decoder describing every record of a format from templates": the sample's template stratum found the scene pointers described without their relocation, four of five wrong.

## What was changed in the kit

None.

## Candidates

None. The one silent failure, labels whose hexadecimal suffix names the other version's address, is the one Batman's run met in `games/c64/batman` and fixed in `kit/scripts/carry.py`; this run carried with its own scripts, not `carry.py`, so the ask below covers it.

## Maintainer asks

- **Make check_listing.py warn on a label whose hex suffix names another address.** Carrying names from one version or part to another keeps labels such as `b_9157` or `ScanAndNormalizeInputLocal92b2` at addresses they no longer name. Here 3,200 such labels came from carrying The Last Ninja Remix's names onto Last Ninja 2, and only the 60-verify sample found them; Batman's run met the same with 120. A warning in `kit/scripts/check_listing.py` for any label ending in four hex digits that differ from its own address would catch every one before the sample.

## What cost the most time

Fitting another game's page scripts to this one's addresses (the Remix's Maps and Graphics tabs moved by a different offset in each level); a note in `kit/skills/core/70-minisite` on reusing a sibling game's widgets, looking every address up by label rather than shifting it, would have saved the most.
