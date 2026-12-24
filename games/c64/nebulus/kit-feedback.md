# Nebulus — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`).

## Skill text that changed what I did

- `70-minisite`: "Sweep the whole input space, not a few plausible values.": the jump ran on 4,000 random maps instead of the few a page shows, and 235 of them differed; the comment on `jump_step` was wrong about a blocked step down.
- `50-coverage`: "A game can live under its I/O.": the underwater character set at `$D000-$D7FF` was counted as I/O until this sent me to look; it is now in the listing and the count.

## What was changed in the kit

- `kit/skills/core/60-verify`, "Measuring without fooling yourself": take a
  **live** mark from the log of the run that showed it, never from memory. The
  same slip is in `games/spectrum/valhalla`, where a route was marked live that
  was not the one walked. Here twelve rows of `features.md` said *live* for
  things that `facts.md` holds only as read from the code.
- `kit/lessons/2026-12-24-nebulus.md`.

## Candidates

None.

## Maintainer asks

- **Let the export drop named false symbols.** `sea_draw` changes the operands of 20 of its instructions, and the disassembler made a symbol of each one again whenever the session was read. `symbols_export.py` then refused, or wrote them into `symbols.json`. This run kept a script that named and unnamed all 21 addresses before every export. A list in `game.json`, such as `"not_symbols": ["$80C8", ...]`, that `kit/scripts/symbols_export.py` leaves out would replace it.
- **Follow sector links in the media ledger when no directory names a file.** `media.py scan` listed the tracks of this disk as 23 runs of sectors, "near" several addresses at once. Following each sector's own link from the sectors that nothing points to gave three whole files with their load addresses, and one compare settled each. The reader in `kit/c64/disk.py` has `chain` and `read` already; `kit/scripts/media.py` could offer the files it finds that way, EORed with a constant or plain.

## What cost the most time

A media ledger that follows sector links outside the directory would have saved the most: matching runs of sectors to memory by hand took longer than reading the loader.

## Operating system and tools

Ubuntu 24.04.5 LTS on x86_64, in a cloud session. VICE vice-mcp v4.0.0
(`v4.0.0-linux-x86_64-gui.zip`, 57 of 57 checks) with its runtime libraries
unpacked in `tools/vice-libs`; regenerator2000 0.9.20 built with cargo into
`tools/cargo`. Node, Python and Chromium as the container gave them.
