# Powerball — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "Start each case where the game starts it, and feed it what the page feeds it": the sound test, started from a fresh machine, showed that the beep `resume_play` asks for at a level's start never sounds, because the ball's first bounce takes the voice first; the page's button for it became the level's-end beep.
- `75-review`: "Fix each weakness that holds, check any claim a repair adds": the reader found the tunnel widget's GAME OVER buttons dropping the ball; redrawn, they showed the level ends with the ball outside the tunnel, which corrected a sentence on the Overview that said the ball goes through.
- `75-review`: "A lead the reader found missing from the list joins it, with its outcome": the end-of-map check's aim, 908 bytes past the map, joined the leads and reached Discoveries.
- `60-verify`: "Correct every comment the sample found wrong, and every other comment that says the same thing": the `$80` that GAME OVER's table was said to skip was also in `facts.md` and `draw_game_over`'s comment, and all three were corrected.

## What was changed in the kit

- `kit/lessons/2026-12-14-powerball.md`.

## Candidates

A page credited a source with a cheat it does not give: the Play tab's
level picker said it made "Plus/4 World's poke for level 9", and Plus/4
World gives only an unlimited-balls poke. Nothing failed; the reader
review caught it by comparing the page with `features.md`'s list of what
each source gives. A skill could say: when a page credits a source,
check the credit against that source's entry in `features.md`.

## Maintainer asks

None.

## What cost the most time

A helper in `kit/c16` that cuts one effect's writes out of the
Machine's sound log, from its start write to the write that ends or
replaces it, would have saved the most time: `test_power.js` finds each
effect's bounds by hand, and the beep after a lost ball took three tries.

## Host

Ubuntu 24.04 x86_64, Python 3.13.18, Node 22.23.5. plus4emu 1.2.11 (git
939e652) with `kit/c16/codemap.patch`, built without libsndfile, in the
kit's server; regenerator2000 0.9.20. Nothing new for the install notes.
