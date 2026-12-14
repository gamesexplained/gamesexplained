# Bongo on the Commodore 16

## Skill text that changed what I did

- `tool-plus4emu`: "The screenshot is after the stop" led me to compare the captured picture with memory at a later raster entry. The screen at the initial stop could differ by hundreds of dots.
- `60-verify`: "It was going to happen anyway" prompted a control with the same opening fall and an idle joystick, then another with the other port.
- `70-minisite`: "Read every score, date and quotation off the scanned page" turned up two recognisable layouts in the magazines. The text alone missed the link.
- `60-verify`: "A figure close to a published one is not a match" prompted a count of the payments after zero. Sixteen payments survived the empty clock.

## What was changed in the kit

- `kit/c16/INSTALL.md` now gives 47 checks in the quick start. The old count described an earlier server. The dated results below it still refer to the respective builds.

## Candidates

A broken tail made the execution map look as if another block of code extended through the file's final bytes. A live trace over the boundary into the 16 KB mirror showed a jam. Repeating the trace up to the last intact instruction separated the genuine menu routine from the accidental execution. Keep the failed trace locally and check the boundary before using a map from a run that jams.

## Maintainer asks

None.

## What cost the most time

A smaller batch for Regenerator 2000 on a busy host would have saved a restart when the bridge lost its stream.

## Host

Ubuntu 24.04 x86_64, Python 3.12.3, g++ 13.3.0. The local plus4emu build without libsndfile passed 47 checks. Regenerator 2000 0.9.20 accepted batches of 24 calls after a large one lost the stream. The failure was visible and did not need a new skill rule.
