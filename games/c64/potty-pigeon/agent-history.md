# Potty Pigeon — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 15 December 2026: the whole run, Bronze to Platinum (claude-opus-5-5)

**The image.** The only C64 image to be had was Cosmi's American disk of
1986, a G64 of a protected original, which needs VICE's true drive
emulation. The boot types its own `LOAD` and `SYS` lines, so no menu and
no trainer. A crack of Gremlin's 1984 release (archive.org, "cr ABC") was
fetched only to compare memory with: `10-orient` says to compare the code
in play with another release's, and the comparison is where the run's
biggest find came from.

**The Cosmi changes.** Set side by side at the title screen, the two
releases differ in a handful of places (`orientation.md`). Cosmi added a
pause in free space at `$9C40-$9CB0` and hooked it into the interrupt and
into the main loop's first instruction, `JSR $9C75`, where Gremlin's code
calls `$CF29`. Cosmi left `JSR $CF29` at `$9C72`, three bytes before the
pause check, so the hook almost certainly meant `$9C72`. As shipped,
`$CF29` never runs, and with it go the in-game tune, the twig pickup, the
nest and the only path to the next level. I first took this from the
code, then ran it live: the pigeon held over a twig for 40 passes never
picks it up; with `$C001` changed to `$72` it picks one up by the fourth
pass; the Gremlin crack picks it up unchanged. The older copy of TOP at
`$9600` came out of `40-sweep`'s twin-copy check: it matches the code at
`$C000` except in three places, one of them the original `JSR $CF29`.

**Coverage.** 100 % with the exclusions in `game.json`: a disassembler
left in memory at `$7800-$84FF`, the older copy of TOP, runs of spaces
and fill, and bytes after two tunes that no tune pointer reaches. The
sample of 60 comments (seed 41215) found 9 wrong, all fixed; that is
15 %, so `TODO.md` recommends an audit.

**The port.** The whole game is ported to JavaScript in `port/src/` and
held to the game's code in lockstep over 15 sessions (cold start, title,
attract, each level from its key, the nest with the main loop's call
repaired, RESTORE). Two listing comments the port showed wrong were
corrected (`$5A2B`, which way the first sky pair's planes fly on odd and
even levels; `$1485`, which keys move the pigeon up and down). Three
things cost time:

- The kit machine, restored from a save taken inside the raster handler,
  ran past the handler's end into a KERNAL with no ROM. Fixed in
  `kit/c64/machine.js` (`kernalExits` on restore) with a test.
- RESTORE's handler empties the stack with `LDX #$00`, `TXS` at `$6308`
  and never returns, and the machine takes an interrupt as left only when
  the stack pointer rises above its frame. A hook in
  `port/test/lockstep.js` (`RING`) puts the pointer at `$FF` instead;
  asked of the kit in #1156.
- Pacing. The page first ran off the C64's pace. Three causes, all fixed
  in `port/scripts/time-stretches.js` and `fit-cost.js`: the lockstep
  counts an interrupt that comes through the KERNAL's entry from after
  the entry (asked in #1155); the video chip's holds were credited by the
  cycle they were applied, not the one they began on; and one title band
  does heavy work every few frames, so its median cost was half its mean.

**A stale disassembler session.** After hand corrections to
`symbols.json` (the `$1485` and `$5A2B` comments among them), an export
from the regenerator2000 session, which was seeded before them, wrote the
old words back. The counts the export prints stayed the same, so nothing
said so; a diff caught it. `symbols.json` was restored from git and from
then on edited directly, and `symbols_export.py` now lists every comment
an export rewords.

**No Levels tab.** The ten levels share one landscape of 404 columns; a
table per level changes what flies and walks over it. How it works has a
levels section with that table, drawn from the game's own pictures, and a
Levels tab would repeat it.

**Leads.** 21 from the notes, each with its outcome in
`work/minisite-plan.md`, plus five the reader review added (below).

## The reader review (`75-review`)

Reader: claude-opus-5-5, a fresh agent briefed with
`kit/skills/core/75-review/reader.md`; its report is
`work/reports/reader-review.md`. It found 20 weaknesses and 5 findings
missing from the leads list.

What changed:

- W1: the banner said 0 % of the program was explained, because
  `game.json` still had no tier or coverage; both are set now.
- W5 and M2: the cause given for D and X was wrong. Run on the kit's C64,
  the keys showed that `move_pigeon_up_down` writes `$04` to the keyboard
  port, which selects every row but row 2, so the keys there (D, X) do
  nothing as up or down, X still moves right, and six keys move and drop
  at once. The controls table was rebuilt from that run.
- W3: the band buttons on How it works now outline the sprites each band
  sets, with labels, and the band texts say what this frame shows.
- W4: the wrap paragraph rewritten, with a view of column 402 in place of
  column 0.
- W6 to W9, W11, W13, W15, W17, W19, W20: copy fixed where the reader
  stumbled; the nest readout says what changes; the time bar's refill
  after a lost life checked live and stated.
- W12 and W18: the stack figures agree between Discoveries, the Play
  tab's differences and `facts.md`. The RESTORE question was left out as
  unsettled.
- W14 and W16: the unused frames now animate on Graphics and Discoveries,
  and the guess about what they were drawn for is gone ("not known").
- M1: the bytes past both tunes' ends. `$8878-$88FF` repeats
  `$8C78-$8CFF` exactly; `$90B3-$90DF` are twelve notes and two rests in
  the tunes' own format that no instruction points a voice at. The music
  player on How it works plays them through the game's driver on voice 3,
  and `test_music.js` checks the notes.
- M3: the fifth difference from the crack (`$0DF2`) is in
  `orientation.md`.
- M4: the older copy of TOP and its three differences are in `facts.md`
  and on Discoveries.
- M5: the crack's twig pickup is in `facts.md`.

Left: W10 (the title tune's pace changing with the loop) has no
demonstration, because a 6 % change in pace is hard to hear between two
buttons; the sentence states it.

## 30 December 2026: the Sound tab

The music section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.
