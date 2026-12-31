# Switchblade — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 12 December 2026, the whole run (claude-opus-5-5, in a hosted cloud session)

- **Image.** TOSEC files four Spectrum Switchblades; the run took
  Gremlin's own 1991 128K tape, not the GBH re-release or the cracked
  dumps. The loaders carry their own copy of the ROM's tape routine, so
  ZEsarUX's traps miss them; a second emulator at `--emulatorspeed 2000`
  loaded it in under a minute.
- **Listing from the hand-over.** The listing is the 128's hand-over at
  `$5C4D`, where every routine is at the address it runs at. The 48K
  story's bytes lie in the object pages, which play overwrites, so they
  were typed from the hand-over and not from a moment of play.
- **Port first.** The port was written routine by routine, each held in
  lockstep with the game's code on the kit's 128, and most comments on
  code were written from it (`parts/main/work/ann/04-port.ann`). The
  sample still found 19 of 65 wrong in a detail, mostly the meaning of a
  byte taken from one use of it.
- **The loading screen.** Block 6 loads over the screen, so no snapshot
  after the hand-over holds the loading screen, and at first the run took
  the game to have none. SkoolKit's `tap2sna.py`, stopped before block 6,
  showed the loader's logo and LOADING; their bytes are in block 4, and
  the Graphics tab draws the screen from them. The Graphics tab then said
  the screen stayed black until block 5 was in. The live tape load added
  with the Overview (13 December 2026) ended on the logo and the copyright
  line instead, after block 4; screens dumped from the builder's
  whole-ROM run through blocks 5 and 6, and the second loader's code,
  showed the true order, and the tab and `facts.md` were corrected.
- **Havok.** The booklet says only the Fireblade defeats him. Reading
  `hit_one` suggested otherwise, and fights run on the game's code from
  the saved moment in his room (`port/test/havok.js`) settled it. A test
  for CI that started a fresh game in room 123 instead did not work:
  Hiro stood on the floor line and no blow reached Havok, so the table
  on Discoveries comes from the script and `facts.md`, not from CI.
- **Room 122** turned up drawing the map: it shares room 123's record.
  The game's own screen of it needed the room set by hand.
- **Tests on the tabs.** `work/states` is gitignored, so every test
  beside a page starts from `lib.boot()` and the listings. The first
  frame test set BC through a property the CPU model does not have, and
  drew the wrong room until it used `setRegs`.
- **Corrections from the tabs.** Drawing every creature showed
  `animate`'s comment wrong (a creature with no list holds frame `$0A`),
  and the screen of room 122 showed `rubble` draws the surface's sky, not
  a cave's roof; the map page's first draft also called the things in a
  room boxes and pots, where the bytes say ladders, ropes and blocks.

## The reader review (claude-opus-5-5, a fresh agent)

The reader (`work/reports/reader-review.md`) read the five tabs at 1100
and 390 pixels wide. It found Discoveries 01 told as a test log, with a
headline its own table contradicted; two findings in the notes on no
page (the boss-fight rules at `$9A59`, and type `$2D`'s double cost and
mid-blow touch); doors told three ways; the rewards table without
pictures; and the Graphics tab's figures without their part in play.

Changed: Discoveries 01 states the rule, draws each weapon from its
template and adds the boss-fight rules and the win without the Fireblade
(both checked in code, the second live); How it works 04 gives each
blow's power, 06 draws the four guardians' rooms and names the six
doors, 07 draws every reward's tile; the Map marks guardians and Havok,
labels the creatures and opens on room 58; Graphics 01 adds `$2D`, what
each touch does and the booklet's names by points, 02 plays the three
blows; facts.md's "unless a bonus is out" and "once the final fight has
begun" corrected to the `$9A59` rule, and room 112 and room 8 added.

Left, each for a reason: the first frame stays room 4 (the section is
the game's first frame, held byte for byte by `test_frame.js`; layering
is on the Map); the 48K story is not drawn (its code is not ported); the
octave switch, SLOPPY's skipped guardians and the copyright strip stay
leads in TODO.md; the effects player's "Choose a tune" and the story's
arrow links are the site's shared parts; the loader's save code stays
off the pages, as the kit keeps loaders' workings.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
