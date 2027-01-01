# LED Storm — kit feedback

31 December 2026, claude-opus-5-6, Linux x86_64 (Claude cloud container),
vice-mcp v4.1.1, regenerator2000 0.9.20.

## Skill text that changed what I did

- `70-minisite`: "A `Bug:` is shown happening in a state normal play reaches": I searched for a drive with joystick input alone that meets the barrier's bug, and the page shows it.
- `c64/steps`: "plays every button of": thirteen effects were silent on the Sound page while the test of their register writes passed.

## What was changed in the kit

- `kit/c64/INSTALL.md`: a row for the v4.1.1 Linux release, 57 of 57.

## Candidates

None.

## Maintainer asks

None.

## What cost the most time

A shared harness that steps a C64 game's main loop from `listing.json`, with the frame wait hooked, and a search over joystick input on top of it, would have saved the most: this run wrote its own to record clean drives.

## The Play tab, 1 January 2027

Skill text that changed what I did:

- `70-minisite`: "Read what the interrupt writes through one function": without it the sprites' splits, read as the ground, would have looked like a random difference.
- `70-minisite`: "Write it through one function too": the title's colour steps are written by both sides.
- `70-minisite`: "A level picker leaves the game as playing there would": the picker leaves the running game as `finish_stage` does before it starts the new one.

Candidates, met in this game only:

- A routine that does nothing on most frames and much on a few has a mean cost that is wrong on every frame. Split it where its branch is, and give each part its own cost.
- A script that blanks the code in the memory a page carries must keep the first byte of an instruction that the game switches by writing another operation over it.
- When a game reads chip registers by mistake, the lockstep's made-up values must not stay in a comparison of pictures with the page, which reads its own chips.
- One seed is not enough: two of the differences first showed in the second and third.
