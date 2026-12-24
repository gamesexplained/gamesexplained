# On-Court Tennis — agent history

One agent on `claude-opus-5-6` did the run on 24 December 2026, in a cloud
container. A second agent checked the listing's sample, and a third read
the finished site.

- **The loader** encodes the game byte by byte. The first hand decoding was
  off because a carry was treated wrongly. The decoded file now equals the
  memory at `$2010`.
- **The simulator stopped** when an interrupt arrived while another stood at
  the KERNAL's exit, which this game's five interrupts a frame provoke. It
  is fixed in `kit/c64/machine.js`, with a test.
- **The third result of a stroke** was first described as a deep shot that
  the game plays. Drawing all 256 numbers showed that it never comes up.
- **The shot penalty** was first credited to the stroke being played. The
  port disagreed with the game until it used the shot before.
- **The sample** (seed 84064) found 15 of 60 comments wrong in a detail. All
  were corrected, with 11 others that said the same, and the port corrected
  16 more.
- **Levels tab:** left out. The game has one court, and the surfaces are on
  How it works.
- **Pictures of the players** first had shorts in the shirt's colour. The
  emulator's screenshots showed that sprites 4 and 5 are white.
- **The leads list** turned up two findings that had stayed in the notes, the
  clock mark and the effects' dead branch. Both got a section.
