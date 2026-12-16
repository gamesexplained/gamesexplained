## 0.0.390 · 2026-12-15 · Jack the Nipper II: In Coconut Capers (Commodore 64) · air with Claude

- Input given between two frame advances always lands at the same point
  of the frame, because a frame advance stops on the same raster line
  every time (line 311 in VICE). An outcome that depends on where an
  interrupt falls then comes out the same in every test, and a picture
  taken that way can show a bug as the game's normal look. Jack the
  Nipper II's start clears a pointer and sets it again a few instructions
  later; when the frame interrupt falls in that gap, the hero is drawn in
  the wrong sprite mode for the whole game. The run's reference frame and
  screenshot were both taken with fire pressed after a frame advance, at
  line 311, which is in the bad range, and the Graphics tab copied the
  wrong mode from them until a reader asked why. Pressed at every third
  line of one frame on the kit's machine, 15 of 104 starts went wrong;
  in VICE, with the press moved by stepping instructions, five lines from
  287 to 7 went wrong and 13 lines from 14 to 277 did not. Move the input
  across a frame before taking a live result as typical
  (`kit/skills/core/60-verify`, "It was going to happen anyway").
