## 0.0.418 · 2026-12-26 · Gauntlet (Commodore 64), the tabs beside Play · chunkypixel with Claude

- **Run a finished port on a level of the page's own.** Where the port builds
  its level from a file, give it a small one laid out for the rule in question
  (`games/c64/gauntlet/port/page/stage.js`), and every demonstration has the
  game's own movement, collisions, sound and score with no rule ported twice.
  One room for each rule also shows what play hides: a hero alone with a
  generator he cannot hurt went on scoring for ever, which neither the listing's
  comments nor a lockstep over whole games had brought to anyone's notice. When
  a room does something the page did not expect, read the code before mending
  the room.
- **Draw a picture from its file without what lies over it.** A page said the
  title's sprites coloured letters in the picture below. Drawn alone, the
  picture had no letters: the sprites were the logo.
- **A table with a counter beside it is a rule for somebody to use.** The
  listing named eight values that shots at one monster step through, and a byte
  that keeps the last. Follow that byte to the routine that reads it: it was
  what the monster is worth, and a player can choose it.
- **A room that shares a Play tab's runtime pays for work it does not use.**
  `C64.videoMemory` compares all the memory every few lines so that a frame can be
  drawn as the beam did. A room drawn from the game's own maps never asks for
  that, and it was nine tenths of a frame's work: four rooms at once held a slow
  processor to 4 pictures a second. An empty `keep.reads` turns it off
  (`games/c64/gauntlet/port/page/stage.js`). Profile a page that runs several.
