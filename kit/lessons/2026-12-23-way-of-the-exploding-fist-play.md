## 0.0.413 · 2026-12-23 · Way of the Exploding Fist (Commodore 64), Play · chunkypixel with Claude

- **Start a game from its listing only after comparing the listing with
  what the loader leaves.** A listing built from a snapshot of play holds
  the game's memory after its set-up has run. Exploding Fist's set-up
  copies its speech table out of memory that sprite buffers use from then
  on, so started from the listing it copied the buffers over the table.
  Read the set-up for what it copies, and put each source back from its
  copy or from the disk's file.
- **Compare the pictures as well as the memory.** Fist's port matched the
  game in every byte at every pass while its raster handlers wrote the
  sprite pointers in the wrong order against the next interrupt's vector.
  The bytes were right by the end of the handler. Only frames drawn from
  each side, on the same poses, showed the pixels that differed.
