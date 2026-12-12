# Auto Zone on the Commodore 16

## Skill text that changed what I did

- `10-orient`: "Save the hand-over too": I stopped at the stack page jump and saved the unpacked character set before the first animation could move any rows.
- `20-features`: "See every level running": I drove all sixteen starts, including the last zone where forest and volcanic sections appear together.
- `60-verify`: "When you measure with breakpoints": I counted the interrupt handler beside the music calls and the road shifts beside the points.
- `70-minisite`: "Draw from the memory the game draws from": I read the registers as the beam passed each band and checked the whole display against the emulator picture.

## What was changed in the kit

- `kit/c64/r2000.py` accepts a smaller batch for `--apply` and warns that a timeout can leave edits in the project outside the log. The default remains 200 calls.
- `kit/c16/r2000.py` shows the option in its usage text because it passes the call to the shared client.
- `kit/c64/test_r2000.py` checks the default, a smaller batch, bad sizes and a timeout after a logged change. Retrying an uncertain batch might duplicate an edit.

On a busy host the 60-second request timed out while applying a batch
of 200 calls. The server had already accepted changes. I compared live
labels and comments with the intended list and sent only outstanding
changes in groups of 24. A second comparison found every edit in place.

## Candidates

None.

## Maintainer asks

None.

## Tools

Ubuntu 24.04.3 LTS on x86_64, Python 3.12.3, g++ 13.3.0 and Node
20.19.5. The kit build of plus4emu 1.2.11 at 939e652 with the coverage
patch and without libsndfile passed all 47 emulator checks. A simultaneous
launch in another checkout changed a log during the footprint test.
An isolated check on its own port passed. I used regenerator2000 0.9.20,
Playwright Core 1.63.0 and Chrome for Testing 153.0.8010.12.

## What cost the most time

Setting the batch size on the command line would have saved the most time when the 200-call request timed out.
