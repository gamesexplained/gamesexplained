# R-Type — TODO

Tier: Gold (Silver, then curated page by page with Euan on 10 November 2026). What is missing for the next tiers:

- **Audit.** The sample (seed 1110) found 9 of 80 wrong, 11.2 %, over the
  mark; all were fixed with every comment that said the same, but a full
  audit of the listings on a proven model is recommended.
- **Platinum.** No Play tab yet.
- **Reference screenshot.** `reference/level-1-later.png` shows a blue
  lattice that is not in stage 1's map. Where it was taken is unknown, so
  it is not used on any page.
- **Character colours.** The shots image on the Graphics tab is drawn in
  greys; the colour each shot takes from colour memory was not traced.

## Loading picture and tune

- A new section awaits the steward's pass: the disk's loading picture on the Graphics tab
  (the last section).

From the reader review of 21 December 2026 (left for a later pass):

- Graphics #sprites: assemble each boss from its pieces (boss record `$7AC0`), animate the ship's tilt, the Force's four levels and some enemies, with names; show the three bands of five sprites reused down one screen.
- Gameplay #weapons and #bosses: put each pickup's sprite, each weapon's characters and each boss's picture in its table row; add the red wave's damage (5).
- Discoveries #leftovers: draw the leftover stage 7 blocks and animated characters from stage 8's bytes.
- Music #effects: label the six effects with no caller "Unused" and add that to facts.md; explain "and from update_objects".
- Discoveries #ending-tunes and Music #ending-tunes: headings disagree ("two that never play" against "one of its three"); pick one.
- Gameplay #ship: "five speeds" against "up to five steps" (six counting the start); check `collect`.
- Levels #stage-3: stage 3 alone turns on extended colour mode for the panel line (`irq_panel` `$0DE6`).
- Gameplay #force: the C64-Wiki gives three levels and three or five shots; the code has four levels firing one, two or four (features.md, differs).
- features.md gives the second credit at `$3CFD`, facts.md and the page `$3CFE`.
- Site: on a phone the floating Contents pill covers part of the Overview's ending canvas.
