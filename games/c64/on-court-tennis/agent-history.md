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
- **The reader review**, on `claude-opus-5-6`, listed 20 weaknesses and four
  missing findings. The worst were real errors: the two swing sliders ran
  from late to early, John's name stood beside Jimmy's figures, and the text
  said that all good balls land short, which lobs do not. All 20 were
  answered: the sliders turned round (with the listing's two comments on the
  angle tables), the skill demonstration given its tie break and its rule
  about sets, headings made to match their sections, the heads animated, and
  tables made to fit a phone. Of the missing findings, corner serves that go
  wide, the computer's unused angles, and the change of ends after every game
  joined the pages. The fourth, a lob called out on the baseline, was checked
  with the port and joined How it works. Left as they were: the words inside
  the wide canvases on a phone, which scroll at a readable size.
- **The applause.** The effects' dead branch had read as code alone. A log of
  12,000 frames showed the moment it is heard: the next serve's swing always
  lands on the crowd's voice. The page plays it both ways.
