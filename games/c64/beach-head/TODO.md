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

Moved to `features.md`, Open questions, which the About tab shows.

## Ideas

- Play tab (Platinum): each sequence is small and data-driven; the beach and the fortress
  would port first.
- A sound-effect player for the Graphics or Gameplay tab: the game has no music, but its
  effects (alarm, diving whistle, guns, explosions) are short SID programs in LOCODE.
- Show the fortress cannon's clock against the ten targets as a timeline.
- Graphics: animate the fighter's approach and pass (its frame speed runs through the
  velocity mover in 60ths of a frame) as the splash, cannon, shot and flag now are; group
  the shapes by what they draw; name the beach objects in the Maps readout.
