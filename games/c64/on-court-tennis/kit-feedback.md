# On-Court Tennis — kit feedback

## Skill text that changed what I did

- `70-minisite`: "Start with the leads, because a run's best findings can sit in its": writing the list turned up the clock mark and the effects' dead branch, which had stayed in `facts.md`, and both got a section on Discoveries.

## What was changed in the kit

- `kit/c64/machine.js`: an interrupt taken while another stands at the KERNAL's exit no longer stops the simulator. A game with several raster interrupts a frame meets this within minutes. `kit/c64/test_machine_kernal_exit_nest.js` holds it.

## Candidates

**Draw a player from the sprites' own colours.** The Graphics page first
showed both players in shorts of the shirt's colour, because the drawing
used one colour for all four sprites of a body. It looked right, and only a
comparison with an emulator's screenshot showed that two of the four are
white. `70-minisite` could add: set each composed figure beside a
screenshot of the same frame before publishing it.

## Maintainer asks

None.

## What cost the most time

The fault in `kit/c64/machine.js` cost the most, because it stopped long simulated matches at random moments; its fix is on this branch.

## Host and tools

Ubuntu 24.04.5 on x86_64, in a cloud container with no display. The v4.0.0
Linux GUI release of vice-mcp passed 57 of 57 emulator checks, with its
missing libraries in `tools/vice-libs`. regenerator2000 was 0.9.20.
