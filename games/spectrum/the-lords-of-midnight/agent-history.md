# The Lords of Midnight — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 12 December 2026, one run to Platinum (claude-opus-5-5)

- The tape loaded on ZEsarUX 13.0 with the ROM's own loader: a BASIC
  line, the 7,000-byte picture and loader, and one 41,807-byte block.
  The game waits for a key between commands, so the hand-over snapshot
  and three sessions of random keys gave the executed-code map; four
  games of 25 nights each fed `codemap.json`.
- The landscape images and the inline messages were annotated from
  templates; the rest by hand, routine by routine. The sample found 9
  of 70 comments wrong (all hand-written), each corrected with every
  comment that said the same.
- The port was written routine by routine, each checked alone against
  the game's code on the kit's Z80 before the whole program ran in
  lockstep. The pace was fitted from measured T-states per routine; the
  fit first left `think_show` and the cassette routines without a cost,
  because the rows had been measured with the tape trapped and the
  think page's cost was folded into `think`. Separating them in
  `fit-cost.js` brought the per-view median under 5 %.
- Directed play on the game's own code was the slow part. A key
  pressed while the game sat in the view's wait (`turn_key`) is consumed
  there and returns to `main_loop`, so a script that presses keys as
  fast as the game polls loses them. Keys held four frames with 150 idle
  frames either side were reliable. The Moon Ring play needed three
  tries: Luxor dies at night, the Ring drops only at the next
  `end_check`, so Morkin has to reach the square and wait a night.
- The unused-words claim was first a static one (no table holds the
  numbers). Hooking `find_word` over random play and every end of the
  war confirmed it on the running game.
- Early drafts of Discoveries carried the whole port (190 KB) to decode
  a few words; the page now embeds the 965-byte dictionary alone.
- The port showed one comment wrong: the armies' table said every army
  starts at Ushgarak (46 do; 57 more stand in five other northern
  citadels and 25 in keeps and nearby squares). Fixed in the listing;
  the `play` row in `game.json` counts it.

### The reader review (75-review, claude-opus-5-5)

A reader briefed cold with `kit/skills/core/75-review/reader.md` read
every tab at desktop and phone widths and wrote
`work/reports/reader-review.md`: 12 weaknesses, six smaller points and six
findings missing from the leads list. Settled:

- Moon Ring: a row for the strength of Doomdark's men (61 and 76 against
  36 and 46) and a sentence on what that means in battle.
- Hunters: the "watch them on the Play tab" line went (they cannot be told
  apart there); the page gives the distance and the arrival, measured on
  the page's machine (first army at the Tower on day 9 to 12, six wars),
  and links to the hiding section.
- A failed load ends the war: in `facts.md`, `features.md`, Discoveries
  and Play's differences (checked on the page's machine).
- How it works: a switch shows the view as the Spectrum drew it; the
  diagonal view explained (checked on the port: the diagonal square in
  the middle, due north at the left, due east at the right); the fear
  on Morkin's square and its battle strengths; "life" defined; how a
  lord joins and leaves a battle; the Ice Crown's three lords need not
  have joined the Free (`end_check` tests only life); the Xajorkith
  message quoted whole; "units" explained; energy in the day planner's
  log; the starting square named in the select.
- A new How it works section, "Choosing", on the choose page, with the
  game's figure for each creature and the count of every find.
- Graphics: the copied figures and shields outlined on the loading
  picture, Morkin's two different cells marked.
- Map: the key under the map; domain names no longer overlap; the two
  "Moon" domains explained.
- The test report at the end of the unused words cut; the Play tab's
  port text now says 44 routines alone and matches `facts.md`, which
  records the three long lockstep runs (to days 49, 41 and 25).

Left: the tables on How it works scroll sideways inside their frame on a
phone, as the site's wide tables do. The day planner's bar keeps one
colour for every step: the log line names each step's cost.

### The tape load moved to How it works (13 December 2026)

The tape load was first built on the Overview, after "The game", where
the project's notes of 12 December put it. `kit/skills/spectrum/steps`
puts it on How it works: the first section there when "The game" is on
the Overview. Aaron asked for How it works, so it moved there, and the
Overview sends a link to its old address (`index.html#tape-load`) on to
`how-it-works.html#tape-load`.

### The view's map made sharp and given a key (13 December 2026)

Aaron asked what the blurry numbers on the map beside the view were.
The map was a 240-pixel canvas scaled up with `image-rendering:
pixelated`, so its 9-pixel numbers blurred, and only the caption said
what they meant. It is now drawn at four times the grid (960 pixels)
with smooth scaling, a key under it names the numbers, the red square,
the arrow, the letters and the colours, and a numbered square no longer
shows its place letter through the number. While the view is stepped
through, it now takes the day's colours from the screen before the
figures are drawn, so the figures' colour blocks no longer show in the
empty ground.
