# Ancipital — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 15 December 2026

- Orient, media, features and the sweep went as the skills lay them out.
  The second file's missing last byte (room 68) showed itself as a crash
  in the first hour of play; the copy on *Yak's Progress* settled which
  byte it is.
- The listing sample found 23 of 85 comments wrong, most of them in the
  room records' table names, and all were fixed. The port then found 3
  more (the bomb's counters).
- The port was written routine by routine and held in lockstep with the
  game's code on the kit's 6502. The page's runtime keeps the game's pace
  to within 2 %, not to the cycle, which matters in one place: the attract
  demo's first room (below).
- Two readings were wrong for a while. The bytes at `$8000-$8008` looked
  like a difference between the old copy of room 45's record and the one
  in use; they are the CBM80 cartridge signature, and the old copy matches
  as far as it goes. And the attract demo was first written up as always
  going to room 68, from one run from `entry.vsf`. The port went to room
  60 first, which led to a sweep of start phases in VICE: room 68 comes
  first from about a third of them. `60-verify` already says a run from
  one snapshot is one sample; for a no-input outcome the spread comes from
  the start's phase within the frame, which a wait of whole frames does
  not change.
- Measuring turn rates live, a death inside the window pulled the rate
  down, as the death sweep stops the player's turns. Counting up to the
  first `lose_life` fixed it.
- The drum effects' lengths were first measured on all SID writes; the
  drums keep writing gate-off bytes with the drums off, so the lengths
  came out long. Voice 1's writes alone gave the right ones.
