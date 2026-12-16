# Ghosts 'n Goblins — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`).

## Skill text that changed what I did

- `70-minisite`: "with a button for every tune the game stores, unused ones too": the Music tab plays all eleven distinct sound effects, seven of which the game never asks for, not only the five it uses.
- `60-verify`: "is a negative result too": before calling the continue screen dead I searched the whole listing for every call, jump and pointer to `show_game_over` and `scroll_knight_to_column`, including the object and spawner tables.
- `75-review`: "Fix each weakness that holds, check any": every claim a repair added (endless spawners, collision boxes, falling to death) was checked against the routine's code before it went on a page.

## What was changed in the kit

None. Nothing this run met would have gone wrong silently in a way a skill edit would catch.

## Candidates

None.

## Maintainer asks

None.

## What cost the most time

Reading the sound driver's 23 commands and its four per-voice effects by hand; a script that lists a driver's command table with each command's operand count would have saved the most time.

Host: Linux x86_64 cloud container; VICE x64sc with vice-mcp v4.0.0; regenerator2000 0.9.20; Python 3; Node with Playwright's Chromium for the browser checks.
