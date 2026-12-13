## 0.0.376 · 13 December 2026 · Paradroid (Commodore 64) · air with Claude

- **Once the pages write labels instead of addresses, a label is read
  in sentences.** Of the 54 routines Paradroid's pages name, 4 had
  labels that read wrong there: `ram` read as memory, `alert` as a word
  and said less than the routine (it also burns out the host's energy
  limit), `opponent` was the stick for whichever side has the turn, and
  `destroyed` did the destroying. Each was right in the listing, beside
  its code. Reading every label a page uses against its code, as a
  reader would meet it, is a pass of its own.
- **An address at a label is not always that label.** Of 72 addresses
  of tables and variables, 27 read better as names. The rest are about
  memory: a range, where something sits, a byte to patch. Two are traps
  a script would fall into: a chip register's listing label is the RAM
  under it (`$D41B`, `$D018`), and `droid_001` at `$EB00` names only
  the first of 24 records the text means.
- **Names in the text go stale when a label is renamed.** The build's
  new check found 11 such chips on 7 other games' pages, among them
  `sound_update` for `sfx_update` and `colour_unpack` for
  `unpack_backdrop_colours`.
- **A hex number in a code span is read as an address, whatever it is.**
  Encounter's sound table wrote SID frequencies as `$1414` and `$0800`;
  the site linked the first into the middle of an unrelated routine and
  the second onto a gap. A search of every game's pages beside words
  such as frequency, pitch, period, timer, Hz and cycles found 37 more
  on 20 games: frequencies, timer periods, a speed, map positions. Aaron
  caught it by following the link.
