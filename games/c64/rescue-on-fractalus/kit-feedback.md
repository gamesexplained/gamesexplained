# Rescue on Fractalus! — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "Sweep the whole input space, not a few plausible values": the levels table's Jaggi colour was run on the game's own instructions for every random byte at every level from 1 to 99, which found the listing's comment backwards (white when the random byte is above the threshold, not below) and the first level with white Jaggi as 11, not 12.
- `70-minisite`: "A widget that runs a mechanic is a claim too": the landscape digger was ported and held to `build_landscape` and `flatten_quarter` on 3,666 seeds and levels before the page used it, and the page's numbers come from the same port in `test_landscape.js`.
- `75-review`: "An author reads past the gaps in their own pages": the reader found `draw_fractal_edge`, the routine that makes the mountains jagged, described in the listing and on no page.
- `70-minisite`: "Read every score, date and quotation off the scanned page": the three reviews' scores were read off the scans; Commodore User's ratings are bars, which the archive's text layer drops.

## What was changed in the kit

- `kit/lessons/2026-12-17-rescue-on-fractalus.md`: the run's lessons (a map that one routine indexes as a single byte and another as rows and columns; a finding that stays in a listing comment and never reaches the notes; a comment comparing a random byte with a threshold, checked on all 256 values; a setting cleared by the next routine before it is read; a count of pictures taken from addresses rather than pixels).

## Candidates

- A finding that lives only in a listing comment. `70-minisite`'s "Plan the explanation" builds the leads from `features.md`, `facts.md`, `cheats.md`, `orientation.md` and `media.json`. This run's description of the fractal ridges was in the comment of `draw_fractal_edge` and in none of those, so it missed the pages until the reader review. A skill could say: before the leads list, read the longest routine comments in `symbols.json` for findings the notes do not hold. No other game folder shows the same miss yet.
- Two routines that read one table with different arithmetic. The landscape digger here steps through a 16 by 16 map with a one-byte index, so a step off a row's end lands on the next row; the drawing wraps each row on itself. A claim made from the digger's view ("every valley is joined") was false for the map as drawn in 37 % of maps. A skill could say: when one routine builds a map and another reads it, check a claim about the map in the reader's indexing. No other game folder is known to have the same shape.

- A key pressed through `vice.py`'s matrix call may never reach a game that reads its own keys. On 19 December 2026 F7 held this way left the game's key byte at 0, while F1 and F5 gave `$81` and `$85`. The cause was not found, so the claim it was meant to test (a new droid name for each demo) rests on the code. If another game meets it, the matrix tool's F7 is the first suspect.

## Maintainer asks

None.

## What cost the most time

The 60-comment sample found 16 wrong, and fixing every comment that held the same wrong belief took longer than the annotation pass it corrected. The single change that would have saved the most is the first candidate above: a step that reads the listing's own long comments when the leads are listed, so the run's best finding about the graphics reaches the page without waiting for the reader.

## Operating system and tools

Linux x86_64 (Ubuntu 24.04, cloud container), VICE 4.0.0 (the kit's GUI build, driven headless), regenerator2000 0.9.20, the kit's Chromium for the browser checks. Nothing new for the install notes.
