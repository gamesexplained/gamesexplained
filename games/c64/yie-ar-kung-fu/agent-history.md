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
