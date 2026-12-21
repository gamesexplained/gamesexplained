# Rambo: First Blood Part II — TODO

Tier: Silver once the sample below is recorded (the model is proven). For
Gold: a human's section-by-section pass over the copy.

## Recommended next

- **An audit of every listing comment.** One sample was checked (facts.md,
  "The listing's error rate"); the Source tab calls the listing checked only
  after a full audit and a second sample within the mark.
- **Why the emulated drive misses the first file the loader opens.** The boot
  needs one retry in VICE 3.13.2 and 3.14.0 (orientation.md). A trace of the
  drive's DOS through the directory search at that moment would settle it,
  and a G64 from another dump of the disk would show whether the image or
  the emulator is at fault.
- **Check the rotor quirk by ear**: fly with the music on and off (S).

## Questions only a person can settle

- Where Banks, tied to a cross, is drawn: no separate object was found.

## Ideas for the page

- One frame rebuilt from memory (`kit/c64/frame.py capture`) with the
  multiplexer's sprite reuse marked.
- The map with the four items, the hut and the landing sites marked, and
  the seven entry zones of the soldiers.
- A Play tab: the scroll and the spawn budget are small enough to port.

## Loading picture and tune

- Three new sections await the steward's pass: the cassette's loading picture on the
  Graphics tab (section 07), its loading tune with the Morse read out on How it works
  (section 04; the three sections after it are renumbered, their text unchanged), and why
  the Morse turns every I into an E on Discoveries (section 06).
- Why the Morse's tone drops twice (voice 1 goes from `$224B` to `$1B38` and then `$19B1`,
  which the High Voltage SID Collection's notes mark before GALWAY's A and inside STEVE's S)
  is not traced.

From the reader review of 21 December 2026 (left for a later pass):

- How it works #enemies: name the item that lifts the spawn limit ("an item that is not a weapon", `$0AFF`) and link its picture; label every item on Graphics #prisoners-and-items by what it gives. Check against `item_kind` `$0BC3` (the reader thought item 2, shape `$D7`).
- Discoveries: the fuel rates (18 against 200 ticks a unit): the flight with the gunship behind is the easier one on fuel. Check how often the fuel timer ticks first.
- Discoveries #leftovers: play tune 28 and the unreached sequences (`$B6FB`-`$BFFE`) if they parse, draw the stray characters, link the unused sprite shapes, add a summary line, and say what the stick lock would do in play.
- Overview #makers and #reception: link Wikipedia, MobyGames and GB64; quote the GB64 review briefly.
- Discoveries #north: give the unit (character row from the south end) and a worked value; the map could mark those rows.
- How it works #map: mark the hut, the four items (`item_column`/`item_row` `$0BB7`-`$0BC2`), the landing row `$300`, entry zones and holes.
- Missing from pages: a shot's colour lagging its picture (7 in 13,586 shot frames); collisions in software only; the loader's cartridge check at `$8004`; the starting weapons; the return to `game_start` after the mission ends.
- Site template: the curated-by banner prints "unorig, unorig"; the Contents pill covers text on a phone.
