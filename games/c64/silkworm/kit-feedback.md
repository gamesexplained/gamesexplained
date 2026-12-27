# Silkworm — kit feedback

## Skill text that changed what I did

- `70-minisite`: "A bug only a forced setup has shown": the stray bullets had only crashed a game with its lives topped up, so I wrote a player that uses the joystick alone until it met the crash itself, and the page replays that game.
- `70-minisite`: "Show the thing the widget is about": the scenes run the game's own objects, where I had planned diagrams of the goose and the attack list.
- `75-review`: "calls a block of shapes, rooms or tunes": the third boss was a line in the notes until I spawned its records and saw it fly.

## What was changed in the kit

Nothing.

## Candidates

A replay of recorded inputs through `kit/c64/machine.js` differs when it is
fed a frame at a time from when it is fed twelve frames at a time, because
`runFrames` runs an instruction past its target and the overshoots add up.
A replay that must land on one interrupt has to use the same chunks as the
recording. It showed itself here as a crash that would not come back.

A sound table's waveform byte with bit 0 clear is a silent effect. The
register census listed the write and nothing pointed at it. Rendering each
effect through the site's model and looking at its peak takes a minute and
finds it.

## Maintainer asks

- **Let `sid.js` report an effect that makes no sound.** Silkworm's gunfire effect writes `$80`, noise with the gate closed, and the run described it as a normal effect until its button stayed silent. A small script beside `site/lib/sid.js` that renders each tune or effect of a page's driver and prints its peak would show it. It would go in `kit/scripts`, named in `kit/skills/c64/steps` under "The sound".

## What cost the most time

An input-only player for the simulator in the kit, with save, look-ahead and restore, would have saved the most: every action game needs one to show that a bug is within a player's reach.

## Operating system and tools

Ubuntu 24.04 in a cloud container without a display: vice-mcp v4.0.0 passed
its emulator check, and needed some runtime libraries unpacked from the
distribution's packages into `tools/`.
