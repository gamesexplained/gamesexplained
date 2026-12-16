# Beach-Head — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

16 December 2026, one session on claude-opus-5-5.

- VICE 4.0.0 needed the INSTALL.md library list and xvfb installed in the container before it
  would start. The first entry snapshot was taken mid-load; the second, at the first
  instruction of $6588 with every file in memory, is `work/entry.vsf`.
- The code map came from VICE's memory map over several demo runs (`codemap.py` and
  `memmapshow 255`); its masks were unreliable, so the columns were parsed instead. The
  KERNAL page copy at $FF00 is written only once a game starts and was excluded.
- Annotation ran as nine code batches, one agent at a time, each with a brief of the
  disassembly and the facts so far (`/mnt/project-files/beach-head/brief-facts.md` in the
  project's files), then three data passes: HICODE's pictures and tables, the sprite store and
  low memory, and the BASIC program, which the main session described from `kit/c64/basic.py`.
- callers.py read this snapshot about 23 bytes off; the agents used opcodes.py --refs and
  byte searches instead.
- One batch claimed the skill tables were read one entry off; $2D68 does DEX first, so the
  claim was wrong and was dropped.
- The sprite store's records are packed, not 64-byte shapes; this was found by the data pass
  reading copy_sprite_shape, which also showed that the "wreck" shapes on the beach are the
  points numbers.
- The sample check (seed 1612) found 7 of 60 wrong in a detail. Settling them showed one
  belief written 34 times: that routines the main loops call run once a frame. The main loops
  never wait, so those comments now say once a pass.
- Stage screenshots: the passage, general quarters and battle stations were reached by
  setting PC to each entry from the map's main loop; the beach entered that way stayed on GET
  READY, so its picture is from the demo.
- Reader review (claude-opus-5-5, findings in `work/reports/reader-review.md`): it found the
  fortress gun's shot restarting the beach with more objects, which no page said; an Overview
  line on the pause that contradicted Discoveries; two lengths for the idle timeout; the demo
  starting at half the manual's minute buried in a test report; the map checkbox naming an
  unsettled meaning; unreadable skill-table rows; and smaller wording. All fixed; a
  "Shapes nobody sees" section added. Left for Gold, in TODO.md: grouping and animating the
  Graphics sheets, naming objects in the beach readout.
