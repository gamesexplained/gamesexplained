# The Lords of Midnight — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "Porting a routine means reading every instruction of it, and the lockstep shows where that reading was wrong": the port's start-of-war army positions disagreed with the armies' table comment, so the comment was corrected, the listing rebuilt and the `play` row counts it.
- `70-minisite`: "Keep those outcomes in a browser check beside the page": `site-browser.js` drives every tab's widgets and checks what each draws, and it held each of the reader's fixes as it went in.
- `75-review`: "Tell the reader nothing about which sections you think are weak": the reader, briefed cold, found the failed-load lock, the battle cost of the Moon Ring bug and a whole missing topic (the choose page), none of which I had listed.
- `70-minisite`: "Start with the leads, because a run's best findings can sit in its notes": the leads list (`work/minisite-plan.md`) put the hunters, the save's 64 rows and the printing on pages before the review.
- `steps`: "A game that came on tape loads live": How it works opens on the tape load, which plays the real tape to the end of the loading picture, with the Play link after it.

## What was changed in the kit

Nothing. This run was asked to touch only this game's files, so what it
learned is under Candidates.

## Candidates

- **Scripted keys against a game that reads the keyboard all the time.**
  The game polls `get_key` in every wait, and a key pressed while it sits
  in the view's wait (`turn_key`) is taken there and returns to the main
  loop. A script that pressed keys as fast as the game polled lost keys
  without any error, so three directed plays wandered off course before
  the cause showed. Holding each key four frames with 150 idle frames on
  each side was reliable. The Spectrum steps skill would say, under
  inputs: when a game polls the keyboard in every wait, time each scripted
  key by frames and idle between keys, then read the game's state to
  check each key was taken.
- **A widget that idealises the screen can hide the finding.** The view
  stepper drew each step in the finished colours, which made the drawing
  readable and hid the white-on-white trick the section is about; the
  reader caught it. `70-minisite` would say: when a widget smooths over
  what the machine showed, give a switch for the machine's own picture.
- **Figures on a page that come from an old draft.** The Play tab's text
  about the port ("49 days of war") came from a lockstep run that
  `facts.md` did not record, and the reader could not trace it. Every
  figure on a page needs its line in `facts.md` before the review.

## Maintainer asks

None.

## What cost the most time

Directed play on the game's own code, for the Discoveries: a line in
`kit/skills/spectrum/steps` on timing scripted keys against a game that
polls the keyboard in every wait would have saved three failed tries of
the Moon Ring play.

## Operating system and tools

Linux x86_64, a hosted cloud session with no display; Python 3.13.18,
Node 22.23.5, ZEsarUX 13.0, SkoolKit 10.2, Playwright's Chromium for the
browser check. Nothing new for the install notes.
