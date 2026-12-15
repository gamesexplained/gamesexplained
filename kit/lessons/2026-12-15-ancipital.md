## 0.0.383 · 2026-12-15 · Ancipital (Commodore 64) · air with Claude

- An outcome the game reaches with no input can still change from one
  load to the next. When the main program and the interrupt both take
  numbers from one random table, the share each gets depends on where the
  raster is when the program starts, and a disk load ends at no fixed
  point of the frame. Ancipital's attract demo went to room 68 first in
  one run from the hand-over snapshot. Run again from 20 starts, each
  after a delay loop of up to one frame, it went first to room 68 from 6
  of them and to four other rooms from the rest. A wait of whole frames
  keeps the phase and gives the same answer every time, so the delay has
  to be part of a frame.
- A difference between two copies of a data record that starts exactly
  at `$8000` can be a CBM80 signature the program keeps there, not a
  change to the record. Ancipital's old copy of room 45 seemed to differ
  from the copy in use; the differing bytes were the signature, and the
  copy matched as far as it went.
