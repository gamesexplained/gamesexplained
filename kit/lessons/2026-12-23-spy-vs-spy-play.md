## 0.0.414 · 2026-12-23 · Spy vs Spy (Commodore 64), Play · chunkypixel with Claude

- **Let a forced session reach every state the game allows, not only the
  tidy one.** Spy vs Spy's port stayed identical for some 400,000 frames
  with escapes forced only while the spies were in rooms of their own.
  Allowed in a shared room too, the escape draws the winner 108 lines from
  where he last stood, and an index that is eight bits in the game and was
  not in the port ran past its shape.
- **Look at a picture before measuring a pace.** The machine started with
  its video chip's registers at 0, and the game only sets bits in the modes
  a loader leaves, so the display never came on. Memory matched at every
  checkpoint, and the pace was fitted on a processor that lost no cycles to
  the display. One screenshot showed it.
- **A scratch byte is shown, not assumed.** A byte left out of the
  comparison was watched on the game's own run: none may be read after a
  checkpoint before it is written. The one reader found was the random
  seed's sum of zero page, which the port is given.
