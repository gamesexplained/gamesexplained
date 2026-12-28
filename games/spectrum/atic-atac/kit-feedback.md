# Atic Atac — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `kit/skills/core/75-review`: "Find where the pages fail that reader, and say exactly where. Change nothing.": running a cold-briefed reader review caught a silent static-sprite ID mismatch in `how-it-works.html#weapons` and `levels.html#explorer` (`(id & 0x1F) + 1` instead of direct 1-based `id`, and listing `$91FE` wall ornaments as exits) before commit.
- `kit/skills/core/70-minisite`: "A table of what was said beside what the code does keeps only its most striking rows, about six at most": kept `index.html#history-code` to four high-contrast rows (inlay keys, A.C.G. Key order, `CONGRATULATIONT`/99% cap, and Currah MicroSpeech) instead of an exhaustive feature dump.

## What was changed in the kit

None.

## Candidates

None.

## Maintainer asks

- **Document `symbols_export.py --ctl` flag clearly in Spectrum steps.** Running `symbols_export.py <game dir> <ctl>` without `--ctl` falls back to looking for a live disassembler module; highlighting `--ctl <file>` in the Spectrum skill would prevent wasted invocations.

## What cost the most time

Building ZEsarUX 13.0 from source inside the headless cloud VM and verifying every static door/ornament handler ID against `room_list_ptrs`; a prebuilt Spectrum tool bundle and a quick `door_dispatch_table` decoder helper would have saved the most time.

## Environment

- **OS:** Linux x86_64 (Cloud VM)
- **Emulator:** ZEsarUX 13.0 (`check-emulator`: 46 of 50 under `--vo null --ao null`)
- **Disassembler:** SkoolKit 10.2 (`sna2ctl.py`, `sna2skool.py`)
- **Playwright:** Not installed in the Cloud VM environment; reader review audited all built HTML/JS logic and data tables directly against `_site/spectrum/atic-atac/listing.json`.
