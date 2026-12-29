# Shinobi — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `kit/skills/core/15-parts`: "The game's own loader puts the part in memory. Never assemble an image from the disk's files": the engine and each mission file got a part of its own, each snapshot taken in play of that mission, so the mission listings hold real mission bytes.
- `kit/skills/core/75-review`: "Fix each weakness that holds, check any claim a repair adds against the code or a live run": the pause claim and the PRACTICE OR DEMO claim were re-read in the code before the pages changed.

## What was changed in the kit

None.

## Candidates

A mission part's listing holds only the mission file's bytes, so a page
widget that loads one listing and reads engine tables from it gets zeros
and draws empty boxes without an error. It was caught by looking at the
Graphics tab's screenshot; the widget now lays the mission listing over the
engine's. A skill line in `70-minisite` would say that a part's listing is
not the whole machine.

## Maintainer asks

None.

## What cost the most time

A sprite viewer helper that loads several part listings and lays them over
one another would have saved the hand-written overlay in the Graphics tab.

Run on Linux x86_64 (Claude cloud container), VICE (vice-mcp build),
regenerator2000 0.9.20, Python 3.13, Node with the kit's Playwright.
