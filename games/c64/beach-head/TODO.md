# Beach-Head — TODO

Tier: silver (agent-draft copy). For Gold, a person curates every page section by section.

## Recommended before Gold

- An audit of all 1,114 listing comments. The sample (seed 1612) found 7 of 60 wrong in a
  detail (11.7 %, interval 5.8-22.2 %); all were corrected with their repeats, but the rate
  means more remain. Kinds found: routine start addresses one instruction late, loop byte
  counts, "once a frame" for main-loop routines, which routine sets a sprite shape, pixel widths.
- Live checks of what is only traced: the demo starting after 30 seconds of CIA 2's clock;
  CIA 2's clock staying stopped after a pause; the fighters' lopsided turn speed ($26E5);
  the random elevation offset; the fortress cannon's timing; firing with an empty ammunition
  bar on the beach and at the fortress; shapes marked UNUSED on the Graphics tab.

## Open questions from the annotation

- What the beach's black slanting shapes (characters $49-$56) and red-and-white posts
  ($63-$65) stand for, and whether the tanks react to them.
- The first column scrolled in on the beach may repeat column $D8 ($31AB reads the column
  before $3186 counts it), and the strip phase $963C is never set; a seam may show.
- Whether two close fighters at once can share sprite 4 ($72D7, $2A11).
- Whether an enemy shot fired over its own shooter can destroy the tank ($856F, $8619).
- The debris reset keyed to sprite 3's shape ($8A9F).
- What $9742, $9749/$974A and lost_tank_tally $9741 are for.
- Which code reaches the CLEAR and DIRECT HIT messages, if any computed offset does.
- What draw_map_diagonal_marks's characters $52/$53 mean on the map.

## Ideas

- Play tab (Platinum): each sequence is small and data-driven; the beach and the fortress
  would port first.
- A sound-effect player for the Graphics or Gameplay tab: the game has no music, but its
  effects (alarm, diving whistle, guns, explosions) are short SID programs in LOCODE.
- Show the fortress cannon's clock against the ten targets as a timeline.
- Graphics: group the shapes by what they draw and animate the sequences (fighter pass,
  cannon swing, flag); name the beach objects in the Maps readout. Raised by the reader
  review, left for Gold.
