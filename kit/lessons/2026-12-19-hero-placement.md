## next · 2026-12-19 · Tir Na Nog (ZX Spectrum), Jet Set Willy (Commodore 64) and Mr Puniverse (Commodore 16) · air with Claude

- A test that moves the player by hand drifts from the game. Tir Na
  Nog's live tests moved the hero through the options menu, copying the
  26-byte area record and writing his place, and its run said that
  placing him cost it more time than anything else. The game's own
  select_area also turns his heading by the change in the area's
  rotation, so in 6 of 12 areas tried the hero moved by hand faced
  another way. select_area, three writes by label (hero_x, hero_y,
  camera) and resume_game put him in the same place in all 12, and with
  the heading made the same, the scene above the area's name (character
  rows 0 to 21) and every colour byte matched the hand-moved one over 60
  passes. The same way in held on the other machines. On Jet Set Willy
  (C64), the room and Willy's eight variables written by label, and the
  room build entered where the death sequence enters it, gave the same
  Willy and colour memory as the game's own room change in 6 of 6
  rooms. On Mr Puniverse (C16), the room and place written for both
  players and start_turn entered reached all 5 rooms tried, without the
  life that the lockstep test's D key spends to get there. Of the ten
  Platinum games whose tests placed the player on 15 December 2026, nine
  already went in through the game: its own routine, the port's copy of
  it, or a variable the game reads again each pass. Write the game's
  variables and run its own way in (`kit/skills/core/60-verify`, "Live
  verification"; `kit/scripts/live.js`).
