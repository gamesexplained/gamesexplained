# Dun Darach — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## The run

One session of claude-opus-5-5, in a hosted cloud container with no
display, on 15 December 2026, to Platinum. The tape is plain: three
files at the ROM's speed, so the hand-over snapshot came from a
breakpoint at $6908 and nothing needed a loader of its own.

The listing reached 100 % of the 38,648 bytes the game loads on a first
reading of every routine and table. The port came next, one JavaScript
function for each routine, each checked alone against the game's own
code and then run in lockstep with it on the kit's 48K machine
(`kit/spectrum/lockstep.js`): in the streets, from the doors of every
kind of room, through a locked house, and through a save and a restore
on a tape. The lockstep once ran for ever where the port counted
T-states while the game waited at a key read it would never leave; the
kit's lockstep now stops there and says so (`kit-feedback.md`). The port
named 32 more routines and tables and corrected two comments.

## The sample

A second session of the same model, briefed cold, checked 60 comments
(seed 61215) and found a wrong detail in 11, over the mark of 2. Three
of the eleven were a flag or a carry read the wrong way round. Each was
corrected with the same belief wherever else the listing held it. An
audit of the whole listing is recommended in `TODO.md`.

## Wrong turns the pages found

- **North and east.** The Map tab draws the city with the port's own
  `draw_screen`, along every street and for every heading
  (`test_map.js`). Held against the street names (the west wall at the
  smallest y, claw lane at the largest x) and the maps printed in 1985,
  the two street tables, their four scenery lists, the location records'
  street lists and the player's two coordinates all had north-south and
  east-west swapped. Everything agreed with everything else, because
  every comment came from the same first guess.
- **Day and night.** `day_flag` ($B0D6) was annotated as set at night,
  and the facts, How it works and the port's comments followed. Drawing
  the torches for the Graphics tab raised the doubt: `lamp_actor` draws
  sprite $15, which is blank, while the flag is set. `greet_player` then
  settled it: "good day" while the flag is set, "good evening" while it
  is clear. So the bank's interest comes at nightfall and the torches
  burn by night. A first live test moved the explorer between the two
  pictures and proved nothing; the strings did, and a poke of bit 13 of
  FRAMES then showed the torch holder with no flame by day.
- **item_record** was said to return a price; it returns the byte of
  `item_sprites` the thing is drawn with. The Graphics tab's things
  sheet showed it, when the statue came out as the rat sitting down.
- **Beep lengths** in `facts.md` were 10 % long (9.3 ms and so on); the
  lengths are DE divided by the frequency (8.3, 6.1, 6.0, 8.9, 4.9 ms).
- **cheats.md** said the money poke shows 999999 on the panel. Tested
  live, the poke holds, but the panel is drawn again only when the hand
  or the money changes, so the line now says the 999999 is traced.

Twelve comments were corrected this way after the sample. The
`accuracy` row "port" in `game.json` counts them.

## Leftovers on the tape

Drawing every sprite on the tape for the Graphics tab, not only those a
table points at, found a street sign that reads "GREAT R" with a D or
an O after it (the sign font draws the two the same) and a door plate
that reads 68. No street in the city is called great, no word list has
the word, and the door numbers run from 1 to 86 with 28 missing, 68 among
them. They went on Discoveries as leftovers. Sprite 101 is all zero and
no thing uses it; the statue is drawn with the rat's sitting picture.

## Sources for the Overview

The Sinclair User 44 interview (November 1985) and Personal Computer
World (21 February 1985) were read in archive.org's OCR text, Hardcore
Gaming 101 (Joshua Jankiewicz, 2015) on its own site, and each quote on
the page was checked against its source. Sinclair User says the city was cut
to 55 streets; the code has 49 street segments, so the page says "the 55
streets Sinclair User counted". HG101's "a hundred streets and forty
shops" is given as HG101's.

## The reader review

A separate agent on claude-opus-5-5, briefed cold with
`kit/skills/core/75-review/reader.md`, read every tab
(`work/reports/reader-review.md`). Fixed from it: the bribes quote from
the booklet; the money lede (the booklet says money is earned by
working, and no routine pays a wage); the people section (refusals,
bren's two maps in turn, skar unseen, ryde the yeoman, the telestone);
the puzzle rooms (the letter wheels with room 77 worked through, shelf
rooms and galleries in the Map's room viewer); room 57's door, which
needs the spell; the map's district labels, which were clipped; four
walkers drawn side by side; several figures (lengths, twelve kinds of
place, sprite 101); hard sentences (DE and HL, the bank, place storage,
55 and 49, argot and the calls); the dice stake and bar colours; the
dice' aria labels.

Left as they are, with the reason:

- "The Play tab has no keys to tap on a phone." It has: the key list
  carries `data-key` and `PlayControls.keys`. The reader tried a 390 px
  window with no touch, where the tappable caps are not shown.
- "The Map cannot be zoomed on a phone." The page lets the browser
  pinch it (the viewport does not forbid zoom); a zoom control of its
  own is left in `TODO.md`.
- "The dice charts are small on a phone." They fit the width and their
  numbers are in the text beside them.
- "Build a street column by column on the Graphics tab." The Map and
  Play tabs draw streets with the game's own routine already.
- "The bank widget moves when its number grows." The shift is a few
  pixels and the figure stays readable.

## 30 December 2026: the Sound tab

The sound section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.
