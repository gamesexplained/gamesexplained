# Jetpac — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## The run, 12 December 2026

One session on claude-opus-5-5, kit 0.0.369, aiming for Platinum, with
web lookup allowed. The tape is the TOSEC copy of the original 1983
Ultimate release (`orientation.md`).

**Orient and media.** ZEsarUX 13.0 passed 47 of the 50 emulator checks,
each failure with a known workaround. The tape is six ROM-loader blocks:
BASIC, the loading picture and four code blocks. Three of the code
blocks are tiny (the 15-byte relocator, a one-byte `JP (HL)` loaded
into NMIADD, and two bytes that set FRAMES). The code block loads four
bytes higher than it runs, so the hand-over was taken at `$61E5`, after
the relocator has moved it. Every tape block is answered in `media.json`; the
loading picture is drawn on the Graphics tab.

**Coverage.** The control file was written in pieces in `work/ctl/` and
joined before each export. The screen, printer buffer, system variables
and the game's variables and buffers are excluded with reasons. Ranges
in `coverage.exclude` include both ends.
Coverage reached 100 % of 8,192 bytes.

**Verify.** One sample of 60 comments (seed 1983) by a checker on the
same model that wrote none of them: 15 wrong, 14 in a detail and 1
outright. Most were about timing ("every 4 passes" counts the turn
counter, which the frame tick also moves) or about which of several
ways into a routine a comment described. All 15 were corrected, with
the comments that said the same. The sample is over the mark, so
`TODO.md` recommends an audit.

**Play.** The port is in `port/src`, one file per group of routines,
and runs in lockstep with the game from the hand-over: eight sessions
of 20,000 turns hold every byte at every checkpoint. Writing it showed
10 more comments wrong (whose lives the two lives routines draw, what
an explosion keeps of its object, which sound each alien makes, and how
Jetman walks off a ledge), all corrected. The page's pace was fitted
on six sessions and checked on two others; it runs 1.2 % faster than
the game.

**No Levels tab.** The sixteen planets are one screen. The planet's
number picks the alien (one of eight kinds, from `$6A64`) and every
fourth planet a new rocket (`$6740`); the ledges, the speeds and the
scoring never change. `70-minisite` leaves the Levels tab out for a
game whose levels are one screen, so the planets are a table on How it
works (`#planets`) and the Graphics tab draws every picture.

**Minisite.** Overview (the makers, the magazines of 1983, the inlay,
and where that history meets the code), How
it works with the live tape load first, Discoveries (five sections),
Graphics (eight sections, every moving shape drawn from the listing's
bytes as the page runs), and Play.

## The reader review

One reader on claude-opus-5-5 that wrote none of the pages, briefed with
`kit/skills/core/75-review/reader.md`, about 20 minutes. Its report is in
`work/reports/reader-review.md`.

It found, and these were changed:

- Overview: a link to a Planets tab that no longer existed; a quote of
  the copyright text that did not match the bytes; the program's size
  (5,503 bytes counted the relocator and the `JP (HL)`; the block holds
  5,488). Checking the quote showed the third copy at `$7FD2` ends with
  the byte `$8F`, which the listing had called a full stop.
- How it works: the speed widget started at one alien instead of
  three; the rule for topping up the aliens was missing; the table of
  kinds named and drew one wave where two fly alike; the records widget
  read a laser's record as if laid out like the others and drew no box
  for it, and its frame showed a fuel pod
  drawn as a rocket part, because the recording set the records by hand
  without calling the routine that builds the falling item's pictures
  (`$6EF9`), now called.
- Discoveries: a caption that narrated a test; the menu's escape from
  the 128's black screen was missing; the dive timer was promised and
  not explained; a section's effect on a player was missing; the ledge
  recording was cropped and did not say Jetman walks three steps on air
  past the tiles; the unused shift code claimed more than `facts.md`
  showed, and its demonstration did not show the claim.
- Graphics: the flames' unseen sixteenth rows (the first empty, the
  second 11 pixels) were described wrongly in `facts.md` and the
  listing; the item table drew no pictures; a timing figure; a laser
  example; "pass" where the other tabs say "turn".
- Leads missing from the list, each checked and placed: the inlay's
  keys (Overview), the longer wait in a two-player game (How it works),
  the sixteen places items fall from (Graphics), and where a laser's hit
  is judged (Graphics).

Left as it is:

- Discoveries 02 keeps a table of how each alien ends rather than a new
  recording of a wave 4 game scoring with no shot: the table and the
  routine's addresses prove the point, and `TODO.md` keeps the idea.
- Discoveries 04 records only the walk off the edge; the walk in, the
  other case, is a sentence, since nothing about it surprises a player.

## 30 December 2026: the Sound tab

The sound section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.
