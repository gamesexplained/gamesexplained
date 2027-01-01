# Paperboy — kit feedback

## Skill text that changed what I did

- `70-minisite`: "The game's code runs only there": guided the split between the browser’s riding rules and the reference machine in the tests.

- `75-review`: "Use every control from its": the reader found that a button of the crash demonstration had an answer for one obstacle in seven, and that the training course jumped back to its start before the finish. Following the second one up showed that its clock had started 12 seconds late.
- `60-verify`: "every other comment that says the same thing": one wrong note name in the sample led to 40 more comments with the same mistake.
- `20-features`: "Leave the game alone for some minutes": it gave the 2 minutes 40 seconds that the bike goes on by itself.
- `70-minisite`: "Read every score, date and quotation off the scanned page": the reviewers' complaints, read in full, matched three things in the code, and one of them explained a demonstration that seemed broken.

## What was changed in the kit

- `kit/c64/INSTALL.md`: a row for the VICE MCP v4.1.1 release on Linux x86_64, 57 of 57 checks.
- `kit/lessons/2026-12-31-paperboy.md`: what this game taught.

## Candidates

A demonstration that starts where the picture looks right. The training course on the Levels page began at a place chosen by eye, and printed the game's clock from there, 12 seconds out. The skill (`70-minisite`, "Testing a ported mechanic") would say: when a page shows a clock or a count that the game starts by itself, take the starting place from the line of code that starts it.

A search over the built `listing.json` with `grep`: the file is one line, so one match prints nearly a megabyte into the session. `kit/c64/steps` would say to read it with a script.

## Maintainer asks

None.

## What cost the most time

Reaching a rare state by play: a kit script that searches joystick inputs on `kit/c64/machine.js`, saving and restoring states, for the first frame that meets a given condition, would have saved writing one for each of the two replays.

## Tools

Linux x86_64 in a cloud container, VICE MCP v4.1.1 and regenerator2000 0.9.20. Both worked throughout.
