# Ball — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `60-verify`: "For each wrong comment, whether the sample is bad or not, say what it believed, search the listing for every comment that says the same, and correct them together": the sample's eight findings led to two more comments with the same beliefs, inner_before's "nothing reads them" and crash_sound's "the same time each way".
- `steps`: "Drive that run with a player that can score": random play reached neither the hundreds nor most of the crashes; the look-ahead player reached 5,000 points and, with the pose held wrong at chosen places, every crash on each side.
- `70-minisite`: "A Play tab whose screen is not a canvas (an SVG, a text screen) marks it `data-nav-clear` itself": Ball's screen is an SVG, so the Play page marks it `data-nav-clear`.
- `75-review`: "Read `facts.md` and `features.md` for every such finding, and check each against the leads list and the pages": the brief gave the reader the run's twelve leads to check against the pages.

## What was changed in the kit

- `kit/skills/gnw/gnw-reference/SKILL.md`: `IDIV` keeps the divider's bits 0-5 and clears 6-14, as MAME's code does, where it had copied MAME's comment, "low 9 bits". Lesson: `kit/lessons/2026-12-16-ball.md`.
- `kit/gnw/lockstep.js`: an `always` input for a unit whose last row of buttons is wired to ground (Ball's Time, Game A and Game B), read whatever R selects, as `kit/gnw/sm5a.js` already models; without it the lockstep could not press Ball's keys. And an optional `check(port, machine)` at each checkpoint, which Ball's test uses to compare the lit segments as well as the cells. Both default to what the lockstep did before.
- `kit/skills/gnw/steps/SKILL.md`: the `lockstep` row names the two options.
- `kit/lessons/2026-12-16-ball.md`: the two lessons, the `IDIV` comment and a count compared a digit at a time.

## Candidates

None.

## Maintainer asks

None.

## What cost the most time

Writing the port's control flow instruction by instruction; the lockstep found nothing wrong in it, so a generator from the control file for the straight runs would have saved the most time.
