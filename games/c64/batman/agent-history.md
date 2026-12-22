# Batman — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 2026-12-21, Silver run (claude-opus-5-5)

- Booted the contributor's G64 in VICE; the menu (F) offers part 1 or 2;
  BAT1 and BAT2 each fill `$0620-$FFFE` and start at `$0620`. Took an
  entry snapshot of each at `$0620`, so each part is one load and one
  listing.
- Annotated part 1 (bird) routine by routine to 100 %, then carried its
  comments and labels into part 2 (fete) with `kit/scripts/carry.py`,
  where the engine is the same code at shifted addresses, and rewrote
  every routine that differs: part 2's rooms, objects, enemies, fruit
  machine, wires and gas. Several carried part 1 labels landed wrongly
  (Batcave lights, computer flags) and were cleared or renamed by hand.
- The carry also left 120 part 2 labels named with part 1's addresses
  (`a_3021` at `$31D5`): carry.py kept a name that spells its own address
  unchanged. The sample check found them; all were renamed, and carry.py
  now rewrites such a name to the copy's address.
- An early parse of the floor data took nine bytes per room record; it is
  eight, then the caption, then `$FF $FF`. Part 2's floor 3 room index is
  48 bytes, not 56.
- Sample 2122: 70 comments, one checker on claude-opus-5-5, 19 wrong in a
  detail. All 19 held when read against the code, and all were corrected
  with the same claims in the other part.
- Rendered PICCY as a multicolour bitmap from F's set-up at `$11AD`.
  Watching the load with checkpoints at `$11F0` and `$12FF` caught
  nothing; the drawing comes from the bytes and F's register writes.
- The Maps tab runs the game's own `new_game` and `draw_room_panel` on the
  kit's 6502; part 1's Batcave matched the emulator's screen cell for cell
  (684 cells), held by `test_rooms.js`.
- A survey of every tune section on the kit's 6502 found the tunes the
  game asks for (`$12`, `$13`, `$0A`, `$0F`) and two it never does (3 and
  `$10`).
- Found while writing the pages: the TRUMPET and HARMONICA always fail, so
  their points are never given (99 and 93 per cent at most).
- Reader review on claude-opus-5-5 (a fresh agent that wrote none of the
  pages): 12 weaknesses and 5 leads. Its "white boxes" on the Maps tab
  were part 2's real floor 2 glare: `dark_chars` holds `$CD` in white for
  that floor, which the SHADES clear; three listing comments that said
  "all 0" were corrected. Fixed the rest except four larger additions,
  listed in TODO.md (sprites in object rows, open-a-room on Maps,
  animated unused enemies, the hopper's state 7 in play).
