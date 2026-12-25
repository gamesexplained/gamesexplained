# Yie Ar Kung-Fu — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

- Run of 24 December 2026, one agent, model `claude-opus-5-6`, in a hosted
  Linux session. The European disk was the image analysed.
- The first seed for the disassembler took 26 entries of the sound
  driver's command table where there are 25, and typed junk as code. The
  session was started again with a clean seed.
- The four attacks that never land were found by reading: one instruction
  uses the wrong index. They were checked with the game's own test run on
  the kit's processor over every opponent, pose and distance, then with
  random play, then in the emulator, then the other way round by setting
  the four bytes and seeing each attack land.
- The simulator with the video chip's stolen cycles switched on gave fewer
  passes than frames in a bout and suggested that the fight slows down.
  The emulator counts one pass a frame. The emulator was believed.
- The 4 KB under the chips at `$D000` was first taken for an older build
  of the fight. The comparison had been made with a cracked tape version,
  which does not hold it. The original tape, from the Internet Archive,
  settled it: the block is the tape's own code, byte for byte, and the
  "12-byte routine that was removed" is a copy trap. Its undocumented
  opcode had been read as data.
- The original tape crashed from its title in the emulator. That was the
  other trap: it looks for a disk drive, and the emulator had one. With
  the drive switched off in the settings it plays.
- C64-Wiki's POKEs did not fit the disk's code. They are for the tape,
  whose code lies three bytes further on there.
- Porting the hit test for the pages turned up more than the listing had.
  The first version of the port disagreed with the game over clashes: the
  game reads the guard with the wrong fighter's number, which the comment
  had missed. Counting blows by attack then showed that the rising kick and
  the leaping punch had never landed in any test, a zero that had been in
  the first table of results and was not read. A search for a way to land
  them on Buchu in flight showed that he always flies at one height.
- The first version of the pages said that a push of the stick is ignored
  for five frames. It came from reading `read_stick` alone. The reader
  review (`claude-opus-5-6`, a fresh agent) pressed the buttons of that
  widget, saw that even the shortest tap gave a kick, and found the second
  call. The emulator agreed: a tap of one frame is enough. The section
  became a discovery, with the wait put back beside it.
- The reader's other points and what was done: 100,000 is counted for a
  PERFECT (both sections now say so); the PERFECT section gave no cause (it
  has the rule and a worked square); Star threw without a blow in her
  widget (there is a button now); four sections lost their point on a phone
  (redrawn for narrow screens); the unused roof colours were only described
  (drawn now, beside the real roof); an open question about Feedle was on a
  page (it is in `features.md`); smaller captions. The pieces of earlier
  copies of the packed pictures were compared and are the same as the
  finished ones (`facts.md`), so no page has them. Nothing was left.
- The waterfall was first said to move at every fifth interrupt. Counting
  its calls gave one move in four frames.
