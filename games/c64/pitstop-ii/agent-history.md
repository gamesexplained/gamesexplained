# Pitstop II — agent history

31 December 2026, one agent. The disk boots in VICE as it is. The page at
`$9403` looked like a fault of the image until the European disk showed
the same page in the clear; the stray sector at track 16 turned out to be
the high halves of its bytes.

Wrong turns:

- The tables from `$61E4` read as race data and matched nothing. Sliding
  them over the rest of the file showed that they are the same tables
  `$0A67` higher: the end of an older, longer build.
- The race variables on the disk were taken for defaults. They are the
  state of a finished race: nine laps at Sebring, both clocks stopped.
- Poking a car's segment does not move its place in the bend list. To
  reach the pits, wait for a real pit bend and poke the sideways position.
- The final standings were expected to rank by points, as the manual says.
  The whole Grand Circuit was run by poking the finish of each race, and
  the last board showed 5 points above 10.
- The saved clocks were read as 12:15 and 12:33 and put down to a build
  with another speed. The minutes are binary, so they are 18:15 and
  18:33, a plausible time.

The Overview's search: an attempt to look for old copies of the Epyx
Shrine's interview in the Wayback Machine was refused by the session's
own permissions, and was left there.

Reader review: one fresh agent on claude-opus-5-6, 31 December 2026. It
reported twelve weaknesses and five findings missing from the leads.
Changed: the Grand Circuit demonstration, the manual's lengths, the rule
for the traffic's speed with two drivers, the pump, the start signal, the
two European differences, the engine's graph, the letters on a phone, and
the wording it named. Added: a section on ramming, one pit visit a lap, a
worn tyre put back, the turbo's controls, the missing laps column. Left
out: whose button is driver 1's and what happens to an idle car, which
are small and in `features.md`.

Aaron's notes, 1 January 2027, then Gold: the crew, the screen and the
wheel gun demonstrations mended, the engine and the bends told again, the
computer's driver moved to a tab of its own. Watching the driver on the
game's code with a car held behind it turned up its blind spot, and
checking the engine's figures turned up the 221 mph a burst of turbo
leaves behind, where the page had said 210.

Later that day Aaron asked whether the computer's car wears its tyres out. It
does, and the game's own code run with a follower showed it bursting one,
so the Opponent tab now opens with how complete that car is.

He had taken every car on the road for a full simulation, so the tab now
says first which one is, and has a section on how the traffic steers.
