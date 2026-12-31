## 0.0.435 · 31 December 2026 · Pitstop II (C64) · Aaron Bell and Claude

**A demonstration built on chance can contradict its own heading.** The
page said that the final standings put the last race's winner above the
driver with the most points, and its demonstration drew the drivers'
times at random. In nine runs of ten the driver with the most points won
the last race as well. The browser check passed, because it asked only
that the final standings appeared. The reader review found it by running
the page's rules 5,000 times. The check now asks for the outcome the
heading names (`70-minisite`, "Check it in a browser").

**When two facts clash, read the bytes again before explaining the
clash.** The disk holds the clock of a finished race. The minutes, `$12`,
were read as 12, which is faster than the game's cars can go, and the
notes explained that with an earlier build that ran at another speed.
The program keeps the minutes in binary and turns them into digits when
it prints them, so `$12` is 18, and the time is an ordinary one. The
routine that prints a number says which way it is stored.
