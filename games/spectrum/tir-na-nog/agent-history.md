# Tir Na Nog — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 15 December 2026, one run (claude-opus-5-5)

- The tape is the ROM's own format, so `tapefiles` split it into the
  BASIC line and three code blocks at once. The hand-over at $5E24 was
  caught with a breakpoint in ZEsarUX and saved as `work/entry.sna`.
- The code turned out to be five groups, each opening with a jump table.
  Reading went group by group; the creatures were found through the
  handler table at $7663, which matches an object's shape to a routine.
- The port came before the listing's last 70 %: each group was written in
  JavaScript (`port/src`) and run in lockstep against the game's own code
  from saved states, and every difference was a misreading to fix in the
  port, the notes or both. The far edge of an area was first read as
  $1F6, when the game subtracts 5 and then $1F6 from what is left, so the
  edge is $1FB; the page found it by running 1,500 passes from a seed the
  lockstep states had not covered.
- Some first comments were wrong and were corrected when the data was
  mapped: the start area is the Altar of the Seal, not the central plain;
  $6DE6 is draw_object_col's fallback row, not a switch for the
  substitutions (that is $6F1B); the loose objects' drawer was first named
  for creatures.
- Two lockstep states made from the page before the edge fix ran off the
  end of a path list: they were states the game itself never reaches, and
  were deleted.
- The world's data and the 201 shapes were mapped by scripts that walk
  the area table, the object cells and the shape table, so that no span
  was guessed; the shape names come from the lists that use them and from
  contact sheets of the bitmaps.
