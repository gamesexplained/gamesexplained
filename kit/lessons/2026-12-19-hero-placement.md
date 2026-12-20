## next · 2026-12-19 · Tir Na Nog (ZX Spectrum) · air with Claude

- A test that moves the player by hand drifts from the game. Tir Na
  Nog's live tests moved the hero through the options menu, copying
  the 26-byte area record and writing his place, and its run said
  placing him cost it more time than anything else. The game's own
  select_area also turns his heading by the change in the area's
  rotation, so in 6 of 12 areas tried the hero moved by hand faced
  another way. select_area, three writes by label (hero_x, hero_y,
  camera) and resume_game put him in the same place in all 12, through
  the routine the game's own doors, area edges and new game run. Of
  the ten Platinum games whose tests placed the player on 15 December
  2026, the other nine already went in through the game: its own
  routine, the port's copy of it, or a variable the game reads again
  each pass (`kit/skills/core/60-verify`, "Live verification").
