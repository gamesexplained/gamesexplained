# Knight Lore — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "A `Bug:` is shown happening in a state normal play reaches": the Spectrum 128 crash had been shown only by putting the hand-over snapshot on the 128 model, so I loaded the whole tape through the 128's Tape Loader on the kit's machine before giving it a section, and it crashed the same way.
- `70-minisite`: "Read every score, date and quotation off the scanned page, not off the archive's text layer": the reviews and the 1988 interview were read off archive.org's page images; the text layer of C&VG 39 never found its review at all, and the quotes the database page gave differed in wording from the scans.
- `75-review`: "An author reads past the gaps in their own pages": the reader found the wrong claim about the title tune's key in `facts.md` and the four-of-each charm placement, which became a discovery.
- `spectrum/steps`: "the count includes the block's flag byte, so a": the loading picture's cut is `--cut 136:6913`, the whole 6,912-byte picture.

## What was changed in the kit

- `kit/skills/spectrum/steps/SKILL.md`: the tape load goes on the Overview (`index.html`) after "The game", where kit 0.0.368 put it; the skill still said How it works. No lesson: a stale pointer.
- `kit/lessons/2026-12-12-knight-lore.md`: an `OUT` to an odd port with A as the row pages a Spectrum 128; a pattern across runs from one snapshot can be the snapshot's; read a "swallowed key" off the code that reads next.

## What cost the most time

Loading a whole tape on the kit's machine for a test (the 128 crash) meant writing a harness by hand, and its first version dropped the TZX's pulse-sequence blocks, so neither machine loaded; a `kit/spectrum` helper that plays a whole tape into a running machine, as `tapeload.js` already does up to a cut, would have saved the most.

## Candidates

- **Loader speeds stated from memory.** `orientation.md` said Speedlock 1 reads at twice the ROM's speed; its pulses are 565 and 1,130 T-states against the ROM's 855 and 1,710, about one and a half times. It was caught when the Overview's tape section was written beside Driller's, which says two thirds. A skill line would say: state a turbo loader's speed from the pulse lengths in the TZX, never from its name.
- **A 48K game on the 128.** Knight Lore's `OUT ($FD),A` pages the 128. No other game folder is known to do the same, so the Spectrum reference keeps its rule ("It responds to any port with bits 1 and 15 clear") as it is; the next Spectrum run whose census shows an `OUT` to an odd port with a variable A should check it and, if it pages, add the case to the reference's "The mistakes that bite".

- **A site-wide page test that `--changed` leaves out.** `kit/scripts/test_play_controls.js` reads every Play page by a glob, so `test_kit.py --changed` did not pick it for a branch whose only Play change was this game's `play.html`; CI failed it on Right Ctrl given to fire, and the key came out. `test_kit.py` could select a test whose glob matches a changed file, as it does for a test that names the file.

## Maintainer asks

- **kit: Add a whole-tape load to the Spectrum machine for tests.** To show the Spectrum 128 crash in normal play, this run loaded Knight Lore's whole tape through the 128's Tape Loader and the 48K's `LOAD ""` on `kit/spectrum/machine.js`. `tapeload.js` plays a tape only up to a cut and writes page data, so the run wrote its own harness (the menu keys, the tape's edges on bit 6 of port `$FE`, every TZX block including pulse sequences), and its first version silently dropped the pulse blocks and loaded nothing. A small exported function in `kit/spectrum/tapeload.js`, say `loadWhole(tzx, {model})` that returns the machine after the tape's last edge, would let any run test a 128 or a loader on the real tape in a few lines.

## Operating system and tools

Linux x86_64 (Ubuntu 24.04, no display), a hosted cloud session; ZEsarUX 13.0 for the load and the hand-over; the kit's `machine.js` (48K and 128) for every live test; SkoolKit 10.2; Python 3.13.18; Node 22.23.5; Playwright's Chromium for the page checks.
