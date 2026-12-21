## 0.0.408 · 2026-12-20 · Fist II: The Legend Continues and Ancipital (Commodore 64), Sabre Wulf (ZX Spectrum) · air with Claude

- **A browser check timed by the wall clock passes where it is written
  and fails on a slower machine.** In December 2026, 21 CI runs
  went red on six browser checks added that month, on pull requests
  that did not touch them. The 22 checks older than 12 December failed
  on none of about 450 runs. Each of the six watched a game running live
  on its page and looked at fixed moments of real time: two looks 0.25
  or 0.3 seconds apart, which can catch the same picture; a poll every
  0.2 seconds for a step that lasts under half a second; an 8-second
  wait for a life the game takes 10 seconds to lose; a canvas read
  before its first frame was drawn. Five of the six passed on their own
  pull request. Fist II's ending check failed on 10 of 47 runs on the
  slower half of GitHub's runners and on none of 47 on the faster half.
  On the page's own clock (`pageClock` in `kit/scripts/play_browser.js`),
  stepped 50 ms at a time, room 63 of that ending lasted 114 frames on
  every run, with the processor at full speed and slowed 8 times. A
  check of a widget that plays out over time now runs on that clock
  (`70-minisite`, "Check it in a browser"), and CI runs a new or changed
  check 10 times with the processor slowed 4 times.
- **The CRT screen held a widget to 6 frames a second in a browser with
  no graphics card.** Chromium there reads the screen's WebGL picture
  back on the processor every frame. North & South's ending check took
  73 seconds with the screen on and 37 with it off; on the page's
  clock, with the screen off, it took 23. The Play
  tab checks of Stunt Car Racer, Castle Master, Driller and Carrier
  Command already switched the screen off; every page a browser check
  opens now starts with it off.
- **A sentence in a skill did not stop the mistake.** `70-minisite` has
  said since 15 November 2026 that two samples can land on the same
  phase, and two checks written after it compared two samples. The
  clock and the slowed reruns catch it without anyone remembering.
