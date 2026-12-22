# Flagman — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `gnw-reference`: "Run each helper once with the bit set and once clear on `kit/gnw/sm5a.js` before naming it": test_held, read_keys, compare_count and score_up were each run both ways in `work/tools/call.js` before they were named, and all four return with a skip on the condition their names give.
- `steps`: "Drive that run with a player that can score": random presses never got past a round of two flags; the players that read the sequence from get_flag reached 100 in both games and every branch but one.
- `steps`: "clear `halt` as well as setting `pc`, `rsub`, `stack` and `skip`": `work/tools/call.js` runs one routine alone that way, and the tones' pitches and the delays' lengths came from it.

## What was changed in the kit

None.

## Candidates

None.

## Maintainer asks

None.

## What cost the most time

A player that presses only when the program is back in its input loop, written first instead of after two runs that missed at random.
