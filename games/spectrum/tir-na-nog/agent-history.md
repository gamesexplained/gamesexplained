# Tir Na Nog — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 15 December 2026, one run (claude-opus-5-5)

- The tape is in the ROM's own format: the BASIC line and three code
  blocks were read straight off it. The hand-over at $5E24 was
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
- The pictures in `reference/` other than the loading picture were made
  from the kit machine's memory, or from a snapshot's, by a small script
  that reads the screen bytes (`work/` scratch), not with ZEsarUX's own
  screenshot: the loading picture is block T's bytes, the rest are moments
  of the lockstep sessions and of the live tests below.
- Hidden doors: world dumps first labelled seven doors "locked" from bit 7
  of +4. Reading `column_buildings` showed the bit only hides the door,
  and `exits` never reads it; a live test (daisy, no crystal, the Slige
  Warrens) walked straight through. The booklet's "invisible doors" are
  these.
- The daisy: the solution in the games database says it protects from the
  serpent. Live tests in Ceardach Calum showed the serpent kills with the
  daisy carried or chosen; only the whole torc, chosen, keeps it asleep.
  The daisy is the key of the hidden door into Ceardach Calum.
- The first daisy and torc runs pressed CAPS SHIFT (the kit machine's key
  names are upper case: 'X', not 'x'), so the hero thrust rather than
  walked; they were run again.
- The scorpion: its record has no name; walking a room to its end (path
  100 to 196) and pressing the take key from all four sides left it at
  204. Every other room object lies at 192 or less.
- The torc: first written up as a "black shadow". Drawn by the port, the
  hero shows as a hole the colour of the ground, because only the mask is
  cut; the copy was corrected on every page.
- The widgets' helpers began inside How it works and moved to
  `port/page/pics.js` (TNPics), put into every page with the port by
  `port/scripts/build-pages.js`; `test_pages.js` holds the copies equal.
- Left off the minisite: the ROM font's copy under the play buffer (true,
  but a reader learns nothing from it), and the scroll in a cipher (not
  read). The shared maps are on How it works, not Discoveries, because
  the scene widget explains them.
- Reader review (75-review), one reader on claude-opus-5-5, report in
  `work/reports/review.md`. What it found and what was done:
  - The serpent section called the solution's daisy wrong. A live run of
    the solution's own route (daisy door, cauldron, out again) showed it
    works: the daisy's door comes out past the serpent, whose coils
    strike only near their line. Section rewritten around that.
  - The room guardian was on no page. Run live in the red room: only the
    ruby turns its blow into a stun. New Discoveries section, a row on
    How it works, and the unused cyan and yellow gem shapes.
  - The chosen object plays no part in a fight: features.md row now
    "differs", How it works says so.
  - The digging rule (last object picked up, camera along X) and the
    seal's ending added to How it works.
  - Map tab: passages name where they lead, rooms their creature, doors
    are numbered to the table, creatures and buried treasures drawn, the
    standfirst's shared-map count corrected, tables scroll on a phone.
  - Graphics: the loading picture appears when its colours load, not
    line by line.
  - Smaller: the death beep is the highest, not low; the wraith strikes
    only while it shows; the shifter's time in minutes; "pass" defined;
    the lands widget opens on the set that shows one spot; two closing
    "not known" lines cut; Play says 518 states and "thrust"; the
    listing's $DFCE comment says hidden doors.
  - Left as they are: captions that say a picture comes from the game or
    the port (that is the evidence beside the claim); the keys section
    (the reviewer's point that 4, 5 and 6 also choose objects was not
    checked, so nothing was added); the door signs, which the doors
    table draws.

## 30 December 2026: the Sound tab

The sound section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.
