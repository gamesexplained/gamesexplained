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
