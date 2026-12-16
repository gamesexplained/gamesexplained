# Bomb Jack — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

None.

## What was changed in the kit

None.

## Candidates

A music page's driver that leans on a constant outside its own function
passes a node test that runs the page's block, because the block holds
the constant, and fails only in the browser, where sid.js runs the
driver from the function's own text. site/lib/sid.js states the rule in
its header ("refers to nothing outside itself but atob"), but the test
written from another game's test_music.js did not exercise it. Here the
effect driver's EFFECT_LIMIT sat outside it; the reader review found the
player failing. test_music.js now rebuilds each driver from its text
(`new Function('return (' + fn + ')')()`). If another game shows the
same, port_check.js's run() could hand back drivers rebuilt that way.

## Maintainer asks

None.

## What cost the most time

The sample's units: comments that called passes of the music player,
which runs twice a frame, "frames", and one wrong reading of a table's
index; a note in 60-verify to check every timer's unit against the code
that counts it would have saved the most.

## Tools

Linux cloud container; vice-mcp v4.0.0 (57 of 57 emulator checks),
regenerator2000 0.9.20, node and Playwright's Chromium for the pages.
