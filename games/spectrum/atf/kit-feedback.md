# ATF: Advanced Tactical Fighter — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `75-review`: "Fix each weakness that holds, check any claim a repair adds against the code or a live run": every repair that added a claim got a check in `test_pages.js` (the page's war turn against `$CCF6` byte for byte, the 200-war and 2,000-war counts, the code's working), and counting 2,000 wars showed the Map tab's "the first base is always the player's" false in 4 of them.
- `70-minisite`: "A `Bug:` is shown happening in a state normal play reaches": the clipping at `$8105` stayed a lead after 193 saved moments of play showed only the runway light cut.
- `50-coverage`: "go through that list and say what each stretch is": the loading screen and the leftovers in the image ($DFCA, $EF00, $FF9A) were described rather than left out, which is how the unused picture at $DB3C turned up.
- `60-verify`: "Draw about 60 comments at random from the whole listing, with a fixed seed": the sample found 10 of 60 wrong in a detail, among them the ATF's wing order, which I had read off a picture the wrong way round.

## What was changed in the kit

None. Four other Spectrum runs were on the go at the same time, so this
branch keeps to the game's folder; the asks below go to a maintainer.

## Where the kit cost time or nearly cost a fact

- ZEsarUX 13.0 could not load the TZX's turbo blocks; SkoolKit's
  `tap2sna.py` loaded them (`orientation.md`). This shows itself.
- The lockstep in `play.md` compares memory where each pass of the main
  loop starts. The title, the menus, the reports and the arming screen
  all come before the first pass, so a port's mistakes there pass
  silently until the screen is compared too (`port/test/lockstep.js`,
  `screens`). See Candidates.
- A label given to two routines in the control file went through
  `symbols_export.py` without a word (#1069).
- The site's loading player shows two border colours; this loader's
  eight needed a copy of the player in `port/page/pages.js` (#1070).
- A check run as `python3 kit/scripts/check_docs.py | tail -1` inside an
  `&&` chain lost its exit code, and commit 1688c98 went in failing. CI
  runs the check on the pull request, so this shows itself there.

## Candidates

The lockstep's memory comparison at the main loop's head never sees the
screens that come before the loop's first pass (title, menus, reports,
arming). Comparing the screen memory at every checkpoint where the game
and the port stand at the same place closes the gap. `play.md`
would say: when the lockstep compares at the main loop, also compare the
screen at each checkpoint before the loop is first reached. Only this
game can be named for it so far.

## Maintainer asks

- #1069: Make symbols_export.py --ctl fail on one label name at two addresses
- #1070: Let the Spectrum loading player draw a loader border of more than two colours

## What cost the most time

The reader review's repairs: a reader pass over the draft pages before the widgets were built would have found the missing sections when they were cheap to add.

## Operating system and tools

Linux x86_64 in a hosted cloud session; Python 3.13.18; Node 22.23.5;
ZEsarUX 13.0 (check-emulator 47 of 50); SkoolKit 10.2.
