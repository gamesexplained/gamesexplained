## 0.0.389 · 2026-12-15 · Potty Pigeon (Commodore 64) · air with Claude

- An older copy of a game's own code, left in the file, shows where a
  later hand changed the game. Cosmi's release of Potty Pigeon carries
  2.5 KB of an earlier build of its main code at `$9600`. Byte for byte
  it matches the code in use except in three places, and one of them is
  the main loop's first call: the old copy calls the routine that plays
  the in-game tune and picks up twigs, the code in use calls Cosmi's
  pause check. That one changed call is why this release has no twigs and
  no level end. When a file holds such a copy, list where the two differ
  and follow each difference to the routine one side no longer calls.
- Bytes that nothing reads can still be in a format the game uses.
  Read them in that format, and compare them with the live data at other
  places, before calling them filler. After Potty Pigeon's death march,
  136 bytes repeat a stretch of the title tune exactly; after the title
  tune's bass, 45 bytes read as twelve notes and two rests in the tunes'
  own format, and the game's music driver plays them, though no
  instruction points a voice at them.
- A routine that reads the stack page reads what earlier games left
  there, so measure it over many games played from one power-on. Potty
  Pigeon's falling-sparrow sound takes its pitches through `LDA $0064,X`,
  which lands in the stack page, and every game leaves a few bytes more
  on the stack. Played by a bot that crashes into the road each time, the
  sound changes first in the 39th game and settles from the 41st; one
  game, or ten, never shows it.
- A correction made by hand in `symbols.json` is lost at the next export
  from a disassembler session seeded before it, and the export's counts
  stay the same. After correcting the file by hand, seed the session from
  it again (`symbols_import.py`) before the next export; the export now
  names every comment whose words it changes.
