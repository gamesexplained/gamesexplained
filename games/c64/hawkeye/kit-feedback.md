# Hawkeye — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "The tab opens with the viewer: every shape the game stores for the things that move": porting the player's shape copy for the Graphics tab showed that three routines named as character recolouring build the mirrored, right-facing player shapes; they were renamed in every part, and test_graphics.js now holds the port against the game's own routine.
- `60-verify`: "Silver needs the measure, not the mark: at least one sample, checked and recorded.": the sample found 41 of 100 wrong, most from one filler template; the template was rewritten across every part, and the run records the figure and recommends a full audit instead of stopping.

## What was changed in the kit

None.

## Candidates

- A map renderer that draws a level's character 0 as an ordinary character can look right and be wrong: in this game character 0 marks a cell that shows the far background, a separate 40-column map fixed to the screen. The first render matched the game's own screens for only 22 to 85 % of their pixels, and it was caught only because test_map.js compares the render with screenshots. A line in `70-minisite` would say: compare a map render with a screenshot of the game before publishing, and look for a cell value that the game draws from somewhere else.

## Maintainer asks

None.

## What cost the most time

A note in `kit/skills/c64/tool-vice-mcp` that loading a snapshot leaves the disk drive empty would have saved the loads that returned garbage until side 2 was attached again.

## Tools and versions

- Linux x86_64 cloud container; VICE release v4.0.0 (`v4.0.0-linux-x86_64-gui.zip`, vice-mcp); regenerator2000; Node with the preinstalled Playwright for page checks.
