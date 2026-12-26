## next · 2026-12-26 · Gauntlet (Commodore 64), the tabs beside Play · chunkypixel with Claude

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
