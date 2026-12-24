# Road Runner — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`).

## Skill text that changed what I did

- `70-minisite`: "test the port against the game itself before it goes on the page": the test of the levels differed from the game in one cell, which was a mine the game forgets to lay, now a section on Discoveries.
- `60-verify`: "Draw about 60 comments at random from the whole": the checker found seven wrong details in comments that I had read more than once.

## What was changed in the kit

- `kit/skills/c64/steps/SKILL.md`, "The sound": says to look for a driver that reads the SID back and to answer the read from the bus in the page and in the test. The rule was in `c64-reference` already, under the chip's registers, where this run did not look while it wrote its player.

## Candidates

- **A port and its test must not share a made-up answer from the hardware.**
  The music test compared every write of 39,759 frames and passed, while every
  note lacked its waveform. Both sides ran the driver with the
  same line that answered 0 to every read. `sid_check.js` caught it. A skill
  could say: list each hardware read the ported code makes, and say where the
  test's answer to it comes from.
- **Follow a loose sector's link with the loader's transformation.** The
  directory gave eight files of 252 bytes and dozens of sectors in no file.
  They were one thing: the loader undoes an EOR with `$FF` on the links too.
  `12-media` could say: when many sectors belong to no file and several files
  are one sector long, try the file's own encoding on the link bytes.

## Maintainer asks

- **Let the media reader follow links that are EORed with a constant.** `media.py scan` listed eight files of this disk as 252 bytes long and 31 runs of loose sectors, because the disk's fast loader keeps every byte of those files, links included, EORed with `$FF`. Answering the loose sectors one by one took longer than reading the loader. `kit/c64/disk.py` could take the constant as an option, or try `$FF` when a file ends after one sector and its first bytes, EORed, point at a sector in no file.

## What cost the most time

A media reader that follows EORed sector links would have saved the most.

Host: Linux x86_64 cloud container (Ubuntu 24.04.5); VICE x64sc with vice-mcp v4.0.0, with its libraries unpacked into `tools/vice-libs`; regenerator2000 0.9.20; Node 22 with Playwright's Chromium.
