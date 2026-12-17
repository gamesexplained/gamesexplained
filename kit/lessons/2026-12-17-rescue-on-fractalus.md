## next · 2026-12-17 · Rescue on Fractalus! (Commodore 64) · air with Claude

- When one routine builds a map and another reads it, check a claim
  about the map in the reader's arithmetic. Rescue on Fractalus digs its
  16 by 16 landscape with a one-byte index, so a step right from the
  last column lands on the first column of the next row; the drawing and
  the ground under the ship wrap each row on itself. "Every valley is
  joined", true in the digger's counting, was false on the drawn map in
  37 % of 9,363 seeds.
- A finding written only in a listing comment can miss the pages. The
  run's leads came from the notes, and the routine that draws the
  mountains as fractals was described in its comment and nowhere else.
  The reader review found it. Read the long routine comments for
  findings before listing the leads.
- A comment that compares a random byte with a threshold is checked by
  running the instructions on the simulator for all 256 values. The
  listing said a Jaggi was disguised when the random byte was below the
  level's threshold; the code disguises it when the byte is above, so
  the rate ran the other way across the levels.
