# Manic Miner — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "every shape the game stores for the things that move": I ran all twenty caverns through the port and logged which guardian pictures were drawn, which showed that every cavern uses all eight and overturned my lead that pictures 0-3 went unused.
- `70-minisite`: "a claim by a maker or a magazine that the code confirms or contradicts": I set the reviews' Skaters' Waltz, the preview's ladders and lifts, the joystick remark and the promised secret message against the code, and put them high on the Overview.
- `75-review`: "Tell the reader nothing about which sections you think are weak": I briefed the reader with the leads list alone, and it found the title screen in the Sound and Jumping widgets, which my own browser check had passed.

## What was changed in the kit

None. The run's tools live in the game folder: `port/page/view.js` (a scene recorder over the port: beeper edges and a screen per frame), `port/scripts/embed.js` (embeds the port and that block in every page) and `pages-browser.js`.

## Candidates

A scene started from a state the game reaches mid-play can show a screen the game never shows. Manic Miner builds each picture off screen and copies it at the end of a pass, so a stretch of play started at a cavern's start showed the title screen for its first pass, and a death on that pass never reached the screen at all. My browser check confirmed the sound played and the readout changed, and passed; the reader review saw the wrong picture. `70-minisite` already says "Check every canvas has drawn the intended scene"; the case to add, when a second game shows it, is a double-buffered game's first frame of a scene: run one pass (or frame) before recording, and assert in the test that no frame holds the screen from before the scene.

## Maintainer asks

- #1066: site: Let the Spectrum sound model play 48K beeper frames.
- #1063: site: Stop the phone Contents button covering the Play screen. The reader review of this game found it covering the last line of body text on every tab at 1,100 px wide as well as at 390 px.

## What cost the most time

A scene recorder in the kit for ported games (run the port from a state with keys held, keep the beeper's edges and a screen a frame, follow a death or the end of a level to its end) would have saved the most, since every widget on four tabs here needed one and `view.js` had to be written for this game.

## System and tools

Linux x86_64 (Ubuntu 24.04, no display), a hosted cloud session. ZEsarUX 13.0 (47 of 50 on `check-emulator`, the three failures covered by `kit/skills/spectrum/tool-zesarux`), SkoolKit 10.2, the session's Node and Python, and the Chromium and Playwright the container provides.
